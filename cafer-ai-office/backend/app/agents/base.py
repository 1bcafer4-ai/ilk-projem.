"""Uzman ajan temel sınıfı.

Her ajan veri tabanındaki kendi yapılandırmasıyla (uzmanlık, sistem talimatı, izinli araçlar,
yetkiler) çalışır. Ajan döngüsü:

    sağlayıcı turu → araç çağrıları (izin listesi kontrolü) → sonuçlar → ... → nihai metin

Onay gerektiren bir araç çağrısında döngü durur, konuşma durumu veri tabanına yazılır ve görev
AWAITING_APPROVAL olur. Kullanıcı kararı verdiğinde döngü kaldığı yerden devam eder.
"""
from __future__ import annotations

import threading
import time
from collections import defaultdict
from typing import Any

from sqlalchemy.orm import Session

from ..config import settings
from ..models import Agent, AgentStatus, Approval, ApprovalStatus, Task, TaskStatus, ToolCall
from ..providers.base import AgentInfo, LLMProvider, ProviderError
from ..services.memory import add_memory, search_memories
from ..services.tasklog import log, refresh_agent_status, set_status
from ..tools.registry import TOOLS, ToolContext, ToolError, tools_for_agent

_agent_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)


class BudgetExceeded(Exception):
    pass


def agent_info(agent: Agent) -> AgentInfo:
    return AgentInfo(id=agent.id, name=agent.name, role=agent.role, department_id=agent.department_id,
                     department_name=agent.department.name, keywords=list(agent.keywords or []),
                     specialty=agent.specialty)


ACTION_LABELS = {
    "write_workspace_file": "Dosya yazma",
    "delete_workspace_file": "Dosya silme",
    "send_email": "E-posta gönderme",
}


class BaseAgent:
    def __init__(self, record: Agent, provider: LLMProvider, db: Session):
        self.record = record
        self.provider = provider
        self.db = db
        self.info = agent_info(record)
        self.tools = tools_for_agent(record.allowed_tools or [])

    # ---------- istem hazırlama ----------
    def system_prompt(self, task: Task) -> str:
        mems = search_memories(self.db, self.record.id, self.record.department_id, task.title, limit=5)
        mem_text = "\n".join(f"- [{m.scope}] {m.content[:300]}" for m in mems) or "- (kayıt yok)"
        tool_names = ", ".join(t.name for t in self.tools) or "yok"
        return (f"{self.record.system_prompt}\n\nİzinli araçların: {tool_names}\n"
                f"Erişebildiğin hafıza kayıtları:\n{mem_text}\n\nŞu anki görev numarası: #{task.id}")

    def initial_message(self, task: Task, root: Task) -> str:
        instruction = (task.input or {}).get("instruction") or root.description or root.title
        return (f"Görev başlığı: {root.title}\n\nAyrıntılar: {root.description or '-'}\n\n"
                f"Koordinatör talimatı: {instruction}")

    # ---------- çalıştırma ----------
    def execute(self, task: Task, root: Task) -> TaskStatus:
        db = self.db
        conv: dict[str, Any] = dict(task.conversation or {})
        messages: list[dict[str, Any]] = list(conv.get("messages") or [])
        if not messages:
            messages = [{"role": "user", "content": self.initial_message(task, root)}]

        try:
            pending = conv.get("pending")
            if pending:
                resumed = self._resume_after_approval(task, pending)
                if resumed is None:
                    return TaskStatus.AWAITING_APPROVAL
                messages.append({"role": "user", "content": resumed})
                conv["pending"] = None

            set_status(db, task, TaskStatus.RUNNING)
            refresh_agent_status(db, self.record)
            log(db, task, self.record.id, "started", f"{self.record.name} görev üzerinde çalışmaya başladı.")
            db.commit()

            final_text: str | None = None
            for _step in range(settings.max_tool_steps_per_agent):
                if root.llm_calls >= settings.max_llm_calls_per_task:
                    raise BudgetExceeded(
                        f"İşlem bütçesi aşıldı (en fazla {settings.max_llm_calls_per_task} model çağrısı).")
                if self.provider.step_delay:
                    time.sleep(self.provider.step_delay)
                system = self.system_prompt(task)
                # Model çağrısı sürerken açık yazma işlemi kalmasın (kullanım kaydı ayrı oturumla yazılır;
                # SQLite tek yazıcıya izin verir). Ayrıca arayüz ilerlemeyi anında görür.
                db.commit()
                self.provider.set_call_context(task_id=task.id, agent_id=self.record.id,
                                               department_id=self.record.department_id)
                reply = self.provider.run_agent_turn(system, messages, self.tools, self.info, task.id)
                root.llm_calls += 1
                if task.id != root.id:
                    task.llm_calls += 1
                messages.append({"role": "assistant", "content": reply.content})
                if reply.stop_reason == "pause_turn":
                    continue
                tool_uses = reply.tool_uses
                if not tool_uses:
                    final_text = reply.text or "(Ajan boş yanıt döndürdü.)"
                    if reply.stop_reason == "max_tokens":
                        final_text += "\n\n_(Yanıt uzunluk sınırına takıldı ve kesilmiş olabilir.)_"
                    break
                if reply.text:
                    log(db, task, self.record.id, "thinking", reply.text[:500])
                results, approval_ids = self._handle_tools(task, tool_uses)
                if approval_ids:
                    task.conversation = {"messages": messages,
                                         "pending": {"results": results, "approval_ids": approval_ids}}
                    set_status(db, task, TaskStatus.AWAITING_APPROVAL)
                    refresh_agent_status(db, self.record)
                    log(db, task, self.record.id, "awaiting_approval",
                        f"{len(approval_ids)} işlem için kullanıcı onayı bekleniyor.", "warn")
                    db.commit()
                    return TaskStatus.AWAITING_APPROVAL
                messages.append({"role": "user", "content": results})
                task.conversation = {"messages": messages}
                db.commit()

            if final_text is None:
                raise BudgetExceeded(f"Ajan {settings.max_tool_steps_per_agent} araç adımında sonuca ulaşamadı.")

            task.output = final_text
            task.conversation = {"messages": messages}
            set_status(db, task, TaskStatus.COMPLETED)
            refresh_agent_status(db, self.record)
            add_memory(db, "agent", self.record.id, f"Görev #{task.id} '{root.title[:80]}' tamamlandı.", task.id)
            log(db, task, self.record.id, "completed", f"{self.record.name} görevi tamamladı.")
            db.commit()
            return TaskStatus.COMPLETED
        except (ProviderError, BudgetExceeded) as e:
            return self._fail(task, str(e))
        except Exception as e:  # beklenmeyen hata — görünür şekilde kaydet
            return self._fail(task, f"Beklenmeyen hata: {type(e).__name__}: {e}")

    def _fail(self, task: Task, message: str) -> TaskStatus:
        db = self.db
        db.rollback()
        task = db.get(Task, task.id)
        task.error = message
        set_status(db, task, TaskStatus.FAILED)
        refresh_agent_status(db, self.record, error=True)
        log(db, task, self.record.id, "failed", message, "error")
        db.commit()
        return TaskStatus.FAILED

    # ---------- araçlar ----------
    def _ctx(self, task: Task) -> ToolContext:
        return ToolContext(db=self.db, agent_id=self.record.id, department_id=self.record.department_id, task_id=task.id)

    def _run_tool(self, task: Task, call: ToolCall) -> dict[str, Any]:
        spec = TOOLS[call.tool_name]
        try:
            result = spec.handler(dict(call.arguments or {}), self._ctx(task))
            call.status, call.result = "executed", result
            log(self.db, task, self.record.id, "tool", f"`{call.tool_name}` çalıştırıldı.")
            return {"type": "tool_result", "tool_use_id": call.tool_use_id, "content": result}
        except ToolError as e:
            call.status, call.result = "error", str(e)
        except Exception as e:  # pragma: no cover
            call.status, call.result = "error", f"{type(e).__name__}: {e}"
        log(self.db, task, self.record.id, "tool_error", f"`{call.tool_name}` hata: {call.result}", "warn")
        return {"type": "tool_result", "tool_use_id": call.tool_use_id, "content": call.result, "is_error": True}

    def _handle_tools(self, task: Task, tool_uses: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[int]]:
        db = self.db
        results: list[dict[str, Any]] = []
        approval_ids: list[int] = []
        allowed = set(self.record.allowed_tools or [])
        for tu in tool_uses:
            name, args = tu.get("name", ""), tu.get("input") or {}
            spec = TOOLS.get(name)
            call = ToolCall(task_id=task.id, agent_id=self.record.id, tool_name=name, tool_use_id=tu.get("id"),
                            arguments=args, requires_approval=bool(spec and spec.requires_approval), status="blocked")
            db.add(call)
            db.flush()
            if spec is None or name not in allowed or spec.provider_side:
                call.result = "Bu araç bu ajan için izinli değil."
                log(db, task, self.record.id, "tool_blocked", f"İzinsiz araç isteği engellendi: `{name}`", "warn")
                results.append({"type": "tool_result", "tool_use_id": tu.get("id"), "content": call.result,
                                "is_error": True})
            elif spec.requires_approval:
                call.status = "pending_approval"
                label = ACTION_LABELS.get(name, name)
                target = args.get("path") or args.get("to") or ""
                ap = Approval(task_id=task.id, agent_id=self.record.id, tool_call_id=call.id, action_type=name,
                              summary=f"{self.record.name}: {label} — {target}", details={"tool": name, "arguments": args})
                db.add(ap)
                db.flush()
                approval_ids.append(ap.id)
                results.append({"type": "tool_result", "tool_use_id": tu.get("id"), "_approval_id": ap.id})
            else:
                results.append(self._run_tool(task, call))
        return results, approval_ids

    def _resume_after_approval(self, task: Task, pending: dict[str, Any]) -> list[dict[str, Any]] | None:
        db = self.db
        approvals = [db.get(Approval, i) for i in pending.get("approval_ids", [])]
        if any(a.status == ApprovalStatus.PENDING.value for a in approvals):
            return None
        by_id = {a.id: a for a in approvals}
        out: list[dict[str, Any]] = []
        for r in pending.get("results", []):
            if "_approval_id" not in r:
                out.append(r)
                continue
            ap = by_id[r["_approval_id"]]
            call = db.get(ToolCall, ap.tool_call_id)
            if ap.status == ApprovalStatus.APPROVED.value:
                out.append(self._run_tool(task, call))
            else:
                call.status = "rejected"
                call.result = "Kullanıcı bu işlemi reddetti; işlem YAPILMADI."
                log(db, task, self.record.id, "tool_rejected", f"`{call.tool_name}` kullanıcı tarafından reddedildi.", "warn")
                out.append({"type": "tool_result", "tool_use_id": r["tool_use_id"], "content": call.result,
                            "is_error": True})
        return out


def agent_status_label(status: str) -> str:
    return {
        AgentStatus.IDLE.value: "BOŞTA",
        AgentStatus.WORKING.value: "ÇALIŞIYOR",
        AgentStatus.AWAITING_APPROVAL.value: "ONAY BEKLİYOR",
        AgentStatus.OFFLINE.value: "ÇEVRİMDIŞI",
        AgentStatus.ERROR.value: "HATA OLUŞTU",
    }.get(status, status)
