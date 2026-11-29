"""Merkezî koordinatör.

20 uzman ajanın dışında, bütün organizasyonu yöneten sistem bileşenidir:
1. İsteği anlar ve departman/ajan seçer (sağlayıcının `route` yeteneğiyle veya kullanıcının açık seçimiyle).
2. Gerekirse işi birden fazla ajana böler (en fazla `max_subtasks`, en fazla `max_task_depth` derinlik).
3. Alt görevleri yürütür, onay bekleyenleri bekletir.
4. Sonuçları kontrol eder (REVIEW), birleştirir ve kullanıcıya rapor sunar.

Alt görevler yalnızca koordinatör tarafından oluşturulur; ajanlar birbirine görev aktaramaz.
"""
from __future__ import annotations

import time

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Agent, Department, Task, TaskStatus
from ..providers.base import (Assignment, DepartmentInfo, LLMProvider, ProviderError, RoutingDecision, SubResult)
from ..services.memory import add_memory
from ..services.tasklog import log, set_status
from .base import BaseAgent, BudgetExceeded, _agent_locks, agent_info

ACTOR = "coordinator"


class Coordinator:
    def __init__(self, db: Session, provider: LLMProvider):
        self.db = db
        self.provider = provider

    def _pause(self) -> None:
        if self.provider.step_delay:
            time.sleep(self.provider.step_delay)

    # ---------- giriş noktaları ----------
    def process(self, root_id: int) -> None:
        db = self.db
        root = db.get(Task, root_id)
        if root is None or root.status != TaskStatus.PENDING.value:
            return
        root.provider = self.provider.name
        self._bind_usage(root)
        log(db, root, ACTOR, "received", f"Koordinatör görevi aldı (sağlayıcı: {self.provider.name}).")
        db.commit()
        self._pause()

        if root.depth + 1 > settings.max_task_depth:
            return self._fail(root, f"Maksimum görev derinliği ({settings.max_task_depth}) aşılacağı için görev dağıtılmadı.")

        try:
            decision = self._route(root)
        except ProviderError as e:
            return self._fail(root, f"Yönlendirme başarısız: {e}")
        if not decision.assignments:
            return self._fail(root, "Uygun aktif ajan bulunamadı.")

        decision.assignments = decision.assignments[: settings.max_subtasks]
        first = decision.assignments[0]
        root.department_id, root.agent_id = first.department_id, first.agent_id
        root.routing = {
            "reasoning": decision.reasoning,
            "assignments": [a.__dict__ for a in decision.assignments],
        }
        log(db, root, ACTOR, "routed", decision.reasoning)
        for a in decision.assignments:
            agent = db.get(Agent, a.agent_id)
            sub = Task(title=f"{root.title} — {agent.role}", description=root.description,
                       department_id=a.department_id, agent_id=a.agent_id, parent_id=root.id, depth=root.depth + 1,
                       source="coordinator", input={"instruction": a.instruction}, provider=self.provider.name,
                       status=TaskStatus.ASSIGNED.value, priority=root.priority)
            db.add(sub)
            db.flush()
            log(db, sub, ACTOR, "assigned", f"Görev {agent.name} ({agent.role}) ajanına atandı.")
            log(db, root, ACTOR, "assigned", f"Alt görev #{sub.id} → {agent.name} ({agent.department.name})")
        set_status(db, root, TaskStatus.ASSIGNED)
        db.commit()
        self._pause()
        self._advance(root)

    def resume(self, root_id: int) -> None:
        root = self.db.get(Task, root_id)
        if root is None or root.status in (TaskStatus.COMPLETED.value, TaskStatus.FAILED.value):
            return
        self._bind_usage(root)
        log(self.db, root, ACTOR, "resumed", "Onay kararı sonrası görev devam ediyor.")
        self.db.commit()
        self._advance(root)

    def _bind_usage(self, root: Task) -> None:
        """Ücretli sağlayıcıda kullanım kayıtlarını bu kök göreve bağlar."""
        if self.provider.hooks is not None:
            self.provider.hooks.root_task_id = root.id

    # ---------- iç akış ----------
    def _route(self, root: Task) -> RoutingDecision:
        db = self.db
        request = f"{root.title}\n{root.description or ''}".strip()
        # Kullanıcının açık seçimi önceliklidir
        if root.requested_agent_id:
            agent = db.get(Agent, root.requested_agent_id)
            if agent is None:
                raise ProviderError("Seçilen ajan bulunamadı.")
            if not agent.is_active:
                raise ProviderError(f"{agent.name} ({agent.role}) şu an aktif değil; Ajanlar ekranından etkinleştirin.")
            return RoutingDecision([Assignment(agent.department_id, agent.id, request)],
                                   f"Kullanıcı görevi doğrudan {agent.name} ({agent.role}) ajanına atadı.")
        departments = self._department_infos()
        if root.requested_department_id:
            departments = [d for d in departments if d.id == root.requested_department_id]
            if not departments or not departments[0].active_agents:
                raise ProviderError("Seçilen departmanda aktif ajan yok.")
            if len(departments[0].active_agents) == 1:
                a = departments[0].active_agents[0]
                return RoutingDecision([Assignment(a.department_id, a.id, request)],
                                       f"Kullanıcı {departments[0].name} departmanını seçti; aktif ajan {a.name} atandı.")
        root.llm_calls += 1
        db.commit()  # çağrı sırasında açık yazma işlemi kalmasın
        self.provider.set_call_context(task_id=root.id)
        return self.provider.route(request, departments, settings.max_subtasks)

    def _department_infos(self) -> list[DepartmentInfo]:
        out = []
        for d in self.db.scalars(select(Department).order_by(Department.order)).all():
            active = [agent_info(a) for a in d.agents if a.is_active]
            out.append(DepartmentInfo(d.id, d.name, d.description, list(d.keywords or []), active))
        return out

    def _subtasks(self, root: Task) -> list[Task]:
        return list(self.db.scalars(select(Task).where(Task.parent_id == root.id).order_by(Task.id)).all())

    def _advance(self, root: Task) -> None:
        db = self.db
        if root.status != TaskStatus.RUNNING.value:
            set_status(db, root, TaskStatus.RUNNING)
            log(db, root, ACTOR, "running", "Ajanlar çalışıyor.")
            db.commit()
        runnable = {TaskStatus.ASSIGNED.value, TaskStatus.RUNNING.value, TaskStatus.AWAITING_APPROVAL.value}
        for sub in self._subtasks(root):
            if sub.status not in runnable:
                continue
            agent = db.get(Agent, sub.agent_id)
            with _agent_locks[agent.id]:
                status = BaseAgent(agent, self.provider, db).execute(sub, root)
            db.refresh(root)
            if status == TaskStatus.AWAITING_APPROVAL:
                set_status(db, root, TaskStatus.AWAITING_APPROVAL)
                log(db, root, ACTOR, "awaiting_approval", f"Alt görev #{sub.id} kullanıcı onayı bekliyor.", "warn")
                db.commit()
                return
        self._review(root)

    def _review(self, root: Task) -> None:
        db = self.db
        set_status(db, root, TaskStatus.REVIEW)
        log(db, root, ACTOR, "review", "Koordinatör ajan sonuçlarını kontrol ediyor.")
        db.commit()
        self._pause()

        subs = self._subtasks(root)
        results = []
        for s in subs:
            agent = db.get(Agent, s.agent_id)
            results.append(SubResult(agent.name, agent.role, agent.department.name, s.status,
                                     s.output or s.error or "(çıktı yok)"))
        ok = [r for r in results if r.status == TaskStatus.COMPLETED.value]
        if not ok:
            return self._fail(root, "Tüm alt görevler başarısız oldu: " + "; ".join(r.output[:200] for r in results))

        request = f"{root.title}\n{root.description or ''}".strip()
        try:
            if root.llm_calls >= settings.max_llm_calls_per_task:
                raise BudgetExceeded("İşlem bütçesi doldu; birleştirme yerel olarak yapıldı.")
            db.commit()  # çağrı sırasında açık yazma işlemi kalmasın
            self.provider.set_call_context(task_id=root.id)
            report = self.provider.synthesize(request, results)
            root.llm_calls += 1
        except (ProviderError, BudgetExceeded) as e:
            log(db, root, ACTOR, "synthesis_fallback", f"Birleştirme sağlayıcıda yapılamadı: {e}", "warn")
            report = "# Koordinatör Raporu\n\n" + "\n\n".join(f"## {r.agent_name}\n{r.output}" for r in results)

        root.output = report
        set_status(db, root, TaskStatus.COMPLETED)
        add_memory(db, "shared", None, f"Görev #{root.id} '{root.title[:80]}' tamamlandı "
                                       f"({', '.join(r.agent_name for r in ok)}).", root.id)
        for s in subs:
            if s.status == TaskStatus.COMPLETED.value:
                add_memory(db, "department", s.department_id, f"#{root.id} {root.title[:80]}: {(s.output or '')[:240]}", root.id)
        log(db, root, ACTOR, "completed",
            f"Görev tamamlandı. {len(ok)}/{len(results)} alt görev başarılı, toplam model çağrısı: {root.llm_calls}.")
        db.commit()

    def _fail(self, root: Task, message: str) -> None:
        db = self.db
        root.error = message
        set_status(db, root, TaskStatus.FAILED)
        log(db, root, ACTOR, "failed", message, "error")
        db.commit()
