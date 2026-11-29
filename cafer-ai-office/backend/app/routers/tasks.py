"""Görev Merkezi ve Onay uç noktaları."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Agent, Approval, ApprovalStatus, Department, Task, TaskLog, TaskStatus, ToolCall
from ..schemas import (ApprovalOut, DecisionIn, TaskCreate, TaskDetail, TaskDetailSub, TaskLogOut, TaskOut,
                       ToolCallOut)
from ..services import runner
from ..services.approvals import ApprovalError, decide
from ..services.tasklog import log, refresh_agent_status, set_status
from ..services.usage import task_cost
from .helpers import task_out

router = APIRouter(prefix="/api", tags=["görevler"])


@router.post("/tasks", response_model=TaskOut, status_code=201)
def create_task(body: TaskCreate, db: Session = Depends(get_db)):
    if body.department_id and db.get(Department, body.department_id) is None:
        raise HTTPException(400, "Departman bulunamadı")
    if body.agent_id:
        agent = db.get(Agent, body.agent_id)
        if agent is None:
            raise HTTPException(400, "Ajan bulunamadı")
        if not agent.is_active:
            raise HTTPException(400, f"{agent.name} şu an aktif değil.")
    t = Task(title=body.title.strip(), description=body.description.strip(), priority=body.priority,
             requested_department_id=body.department_id, requested_agent_id=body.agent_id,
             status=TaskStatus.PENDING.value, source="user")
    db.add(t)
    db.flush()
    log(db, t, "user", "created", "Kullanıcı yeni görev oluşturdu.")
    db.commit()
    runner.submit(t.id)
    db.refresh(t)
    return task_out(db, t)


@router.get("/tasks", response_model=list[TaskOut])
def list_tasks(
    db: Session = Depends(get_db),
    status: Optional[str] = None,
    department_id: Optional[str] = None,
    q: Optional[str] = None,
    include_subtasks: bool = False,
    limit: int = Query(100, le=500),
):
    stmt = select(Task)
    if not include_subtasks:
        stmt = stmt.where(Task.parent_id.is_(None))
    if status:
        stmt = stmt.where(Task.status == status)
    if department_id:
        stmt = stmt.where(Task.department_id == department_id)
    if q:
        stmt = stmt.where(or_(Task.title.ilike(f"%{q}%"), Task.description.ilike(f"%{q}%")))
    return [task_out(db, t) for t in db.scalars(stmt.order_by(Task.id.desc()).limit(limit)).all()]


def _approval_out(db: Session, ap: Approval) -> ApprovalOut:
    out = ApprovalOut.model_validate(ap)
    t = db.get(Task, ap.task_id)
    out.root_task_id = t.parent_id or t.id
    a = db.get(Agent, ap.agent_id)
    out.agent_name = a.name if a else ap.agent_id
    return out


@router.get("/tasks/{task_id}", response_model=TaskDetail)
def get_task(task_id: int, db: Session = Depends(get_db)):
    t = db.get(Task, task_id)
    if t is None:
        raise HTTPException(404, "Görev bulunamadı")
    subs = db.scalars(select(Task).where(Task.parent_id == t.id).order_by(Task.id)).all()
    ids = [t.id, *[s.id for s in subs]]
    detail = TaskDetail(**task_out(db, t).model_dump(), output=t.output, input=t.input or {}, routing=t.routing or {})
    detail.subtasks = [TaskDetailSub(**task_out(db, s).model_dump(), output=s.output, input=s.input or {}) for s in subs]
    detail.logs = [TaskLogOut.model_validate(x) for x in
                   db.scalars(select(TaskLog).where(TaskLog.task_id.in_(ids)).order_by(TaskLog.id)).all()]
    detail.tool_calls = [ToolCallOut.model_validate(x) for x in
                         db.scalars(select(ToolCall).where(ToolCall.task_id.in_(ids)).order_by(ToolCall.id)).all()]
    detail.approvals = [_approval_out(db, x) for x in
                        db.scalars(select(Approval).where(Approval.task_id.in_(ids)).order_by(Approval.id)).all()]
    detail.cost = task_cost(db, t.parent_id or t.id)
    return detail


STATUS_TR = {"PENDING": "Bekliyor", "ASSIGNED": "Atandı", "RUNNING": "Çalışıyor", "REVIEW": "İnceleniyor",
             "COMPLETED": "Tamamlandı", "FAILED": "Başarısız", "AWAITING_APPROVAL": "Onay bekliyor"}


def _fmt(dt) -> str:
    from zoneinfo import ZoneInfo

    return dt.astimezone(ZoneInfo("Europe/Istanbul")).strftime("%d.%m.%Y %H:%M") if dt else "—"


@router.get("/tasks/{task_id}/export.md")
def export_task(task_id: int, db: Session = Depends(get_db)):
    """Görevi (rapor, alt görevler, araç çağrıları, kayıtlar) Markdown dosyası olarak indirir."""
    t = db.get(Task, task_id)
    if t is None:
        raise HTTPException(404, "Görev bulunamadı")
    subs = db.scalars(select(Task).where(Task.parent_id == t.id).order_by(Task.id)).all()
    ids = [t.id, *[x.id for x in subs]]
    names = {a.id: f"{a.name} ({a.role})" for a in db.scalars(select(Agent)).all()}
    cost = task_cost(db, t.parent_id or t.id)
    L = [f"# Görev #{t.id}: {t.title}", "",
         f"- **Durum:** {STATUS_TR.get(t.status, t.status)}",
         f"- **Oluşturuldu:** {_fmt(t.created_at)} · **Bitti:** {_fmt(t.completed_at)}",
         f"- **Sağlayıcı:** {'demo (sahte ajanlar)' if t.provider == 'mock' else t.provider}",
         f"- **Model çağrısı:** {t.llm_calls}" + (f" · **Tahmini maliyet:** ${cost['cost_usd']:.4f}" if cost["calls"] else ""),
         ""]
    if t.description:
        L += ["## İstek", "", t.description, ""]
    if (t.routing or {}).get("reasoning"):
        L += ["## Koordinatör ataması", "", t.routing["reasoning"], ""]
    if t.error:
        L += ["## Hata", "", t.error, ""]
    L += ["## Sonuç", "", t.output or "_Sonuç üretilmedi._", ""]
    for x in subs:
        L += [f"## Alt görev #{x.id} — {names.get(x.agent_id, x.agent_id)}", "",
              f"Durum: {STATUS_TR.get(x.status, x.status)}", "", x.output or x.error or "_Çıktı yok._", ""]
    calls = db.scalars(select(ToolCall).where(ToolCall.task_id.in_(ids)).order_by(ToolCall.id)).all()
    if calls:
        L += ["## Araç çağrıları", "", "| Araç | Ajan | Durum | Sonuç |", "|---|---|---|---|"]
        for c in calls:
            res = (c.result or "").replace("|", "\\|").replace("\n", " ")[:160]
            L.append(f"| `{c.tool_name}` | {names.get(c.agent_id, c.agent_id)} | {c.status} | {res} |")
        L.append("")
    logs = db.scalars(select(TaskLog).where(TaskLog.task_id.in_(ids)).order_by(TaskLog.id)).all()
    L += ["## İşlem kayıtları", ""] + [f"- {_fmt(g.created_at)} · {names.get(g.actor, g.actor)}: {g.message}" for g in logs]
    L += ["", "---", "_CAFER AI OFFICE tarafından oluşturuldu._", ""]
    return Response("\n".join(L), media_type="text/markdown; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="gorev-{t.id}.md"'})


@router.post("/tasks/{task_id}/cancel", response_model=TaskOut)
def cancel_task(task_id: int, db: Session = Depends(get_db)):
    """Yalnızca onay bekleyen veya henüz başlamamış görevler iptal edilebilir (çalışan adım yarıda kesilmez)."""
    t = db.get(Task, task_id)
    if t is None or t.parent_id is not None:
        raise HTTPException(404, "Kök görev bulunamadı")
    if t.status not in (TaskStatus.AWAITING_APPROVAL.value, TaskStatus.PENDING.value):
        raise HTTPException(409, "Bu durumdaki görev iptal edilemez.")
    subs = db.scalars(select(Task).where(Task.parent_id == t.id)).all()
    for x in [t, *subs]:
        for ap in db.scalars(select(Approval).where(Approval.task_id == x.id,
                                                    Approval.status == ApprovalStatus.PENDING.value)).all():
            ap.status = ApprovalStatus.REJECTED.value
            ap.decision_note = "Görev iptal edildi"
        if x.status not in (TaskStatus.COMPLETED.value, TaskStatus.FAILED.value):
            x.error = "Kullanıcı görevi iptal etti."
            set_status(db, x, TaskStatus.FAILED)
            log(db, x, "user", "cancelled", "Kullanıcı görevi iptal etti.", "warn")
    db.flush()
    for s in subs:
        a = db.get(Agent, s.agent_id)
        if a:
            refresh_agent_status(db, a)
    db.commit()
    return task_out(db, t)


@router.get("/approvals", response_model=list[ApprovalOut])
def list_approvals(status: Optional[str] = "PENDING", db: Session = Depends(get_db)):
    stmt = select(Approval)
    if status and status != "ALL":
        stmt = stmt.where(Approval.status == status)
    return [_approval_out(db, a) for a in db.scalars(stmt.order_by(Approval.id.desc()).limit(200)).all()]


def _decide(approval_id: int, approve: bool, body: DecisionIn | None, db: Session) -> ApprovalOut:
    try:
        ap, root_id = decide(db, approval_id, approve, body.note if body else None)
    except ApprovalError as e:
        raise HTTPException(409, str(e))
    if root_id is not None:
        runner.resume(root_id)
    db.expire_all()
    return _approval_out(db, db.get(Approval, ap.id))


@router.post("/approvals/{approval_id}/approve", response_model=ApprovalOut)
def approve(approval_id: int, body: DecisionIn | None = None, db: Session = Depends(get_db)):
    return _decide(approval_id, True, body, db)


@router.post("/approvals/{approval_id}/reject", response_model=ApprovalOut)
def reject(approval_id: int, body: DecisionIn | None = None, db: Session = Depends(get_db)):
    return _decide(approval_id, False, body, db)
