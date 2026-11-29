"""Ofis, panel, departman ve ajan uç noktaları."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import (Agent, Approval, ApprovalStatus, Department, Task, TaskLog, TaskStatus, ToolCall)
from ..schemas import (AgentDetail, AgentOut, AgentUpdate, DepartmentOut, TaskLogOut, TaskOut, ToolCallOut, ToolInfo)
from ..services.tasklog import refresh_agent_status
from ..services.usage import period_starts, spent_since
from ..tools.registry import TOOLS
from .helpers import agent_out, stats_for, task_out

router = APIRouter(prefix="/api", tags=["ofis"])


def _department_out(db: Session, d: Department, with_stats: bool = True) -> DepartmentOut:
    out = DepartmentOut.model_validate(d, from_attributes=True)
    out.agents = [agent_out(a) for a in d.agents]
    if with_stats:
        out.stats = stats_for(db, department_id=d.id)
    return out


@router.get("/office")
def office_state(db: Session = Depends(get_db)) -> dict:
    """3D sahne için hafif durum özeti (yoklama ile çağrılır)."""
    depts = db.scalars(select(Department).order_by(Department.order)).all()
    pending = db.scalar(select(func.count(Approval.id)).where(Approval.status == ApprovalStatus.PENDING.value)) or 0
    running = db.scalar(select(func.count(Task.id)).where(
        Task.parent_id.is_(None),
        Task.status.in_([TaskStatus.PENDING.value, TaskStatus.ASSIGNED.value, TaskStatus.RUNNING.value,
                         TaskStatus.REVIEW.value]))) or 0
    return {
        "departments": [_department_out(db, d, with_stats=False).model_dump(mode="json") for d in depts],
        "pending_approvals": pending,
        "active_tasks": running,
        "server_time": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)) -> dict:
    agents = db.scalars(select(Agent)).all()
    roots = select(Task).where(Task.parent_id.is_(None))
    count = lambda *conds: db.scalar(select(func.count(Task.id)).where(Task.parent_id.is_(None), *conds)) or 0  # noqa: E731
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    recent_logs = db.execute(
        select(TaskLog, Task.title).join(Task, Task.id == TaskLog.task_id)
        .where(TaskLog.created_at >= since).order_by(TaskLog.id.desc()).limit(30)
    ).all()
    status_counts = dict(db.execute(select(Task.status, func.count(Task.id)).where(Task.parent_id.is_(None))
                                    .group_by(Task.status)).all())
    depts = db.scalars(select(Department).order_by(Department.order)).all()
    names = {a.id: a.name for a in agents}
    day_start, month_start = period_starts()
    return {
        "cost_today_usd": round(spent_since(db, day_start), 4),
        "cost_month_usd": round(spent_since(db, month_start), 4),
        "total_agents": len(agents),
        "active_agents": sum(1 for a in agents if a.is_active),
        "working_agents": sum(1 for a in agents if a.status == "WORKING"),
        "completed_tasks": count(Task.status == TaskStatus.COMPLETED.value),
        "in_progress_tasks": count(Task.status.in_([TaskStatus.PENDING.value, TaskStatus.ASSIGNED.value,
                                                    TaskStatus.RUNNING.value, TaskStatus.REVIEW.value])),
        "failed_tasks": count(Task.status == TaskStatus.FAILED.value),
        "awaiting_approval_tasks": count(Task.status == TaskStatus.AWAITING_APPROVAL.value),
        "pending_approvals": db.scalar(select(func.count(Approval.id)).where(
            Approval.status == ApprovalStatus.PENDING.value)) or 0,
        "tasks_today": count(Task.created_at >= since),
        "tool_calls_today": db.scalar(select(func.count(ToolCall.id)).where(ToolCall.created_at >= since)) or 0,
        "status_counts": status_counts,
        "recent_tasks": [task_out(db, t).model_dump(mode="json")
                         for t in db.scalars(roots.order_by(Task.id.desc()).limit(8)).all()],
        "activity": [
            {**TaskLogOut.model_validate(log).model_dump(mode="json"), "task_title": title,
             "actor_name": names.get(log.actor)}
            for log, title in recent_logs
        ],
        "departments": [
            {"id": d.id, "name": d.name, "color": d.color, **stats_for(db, department_id=d.id).model_dump()}
            for d in depts
        ],
    }


@router.get("/departments", response_model=list[DepartmentOut])
def list_departments(db: Session = Depends(get_db)):
    return [_department_out(db, d) for d in db.scalars(select(Department).order_by(Department.order)).all()]


@router.get("/departments/{dept_id}")
def get_department(dept_id: str, db: Session = Depends(get_db)) -> dict:
    d = db.get(Department, dept_id)
    if d is None:
        raise HTTPException(404, "Departman bulunamadı")
    tasks = db.scalars(select(Task).where(Task.department_id == dept_id).order_by(Task.id.desc()).limit(50)).all()
    return {
        **_department_out(db, d).model_dump(mode="json"),
        "daily": _daily_series(db, dept_id, 14),
        "keywords": d.keywords,
        "tasks": [task_out(db, t).model_dump(mode="json") for t in tasks],
    }


def _daily_series(db: Session, dept_id: str, days: int) -> list[dict]:
    """Departman ajanlarının son N günde bitirdiği alt görevler (İstanbul günlerine göre)."""
    from zoneinfo import ZoneInfo

    tz = ZoneInfo("Europe/Istanbul")
    today = datetime.now(timezone.utc).astimezone(tz).date()
    start = today - timedelta(days=days - 1)
    out = {(start + timedelta(days=i)).isoformat(): {"completed": 0, "failed": 0} for i in range(days)}
    rows = db.execute(select(Task.completed_at, Task.status).where(
        Task.department_id == dept_id, Task.parent_id.is_not(None), Task.completed_at.is_not(None))).all()
    for done, status in rows:
        k = done.astimezone(tz).date().isoformat()
        if k in out:
            out[k]["completed" if status == TaskStatus.COMPLETED.value else "failed"] += 1
    return [{"date": k, **v} for k, v in out.items()]


@router.get("/agents", response_model=list[AgentOut])
def list_agents(db: Session = Depends(get_db)):
    return [agent_out(a) for a in db.scalars(select(Agent).order_by(Agent.department_id, Agent.desk_index)).all()]


def _agent_detail(db: Session, a: Agent) -> AgentDetail:
    base = agent_out(a).model_dump()
    tasks = db.scalars(select(Task).where(Task.agent_id == a.id, Task.parent_id.is_not(None))
                       .order_by(Task.id.desc()).limit(30)).all()
    calls = db.scalars(select(ToolCall).where(ToolCall.agent_id == a.id).order_by(ToolCall.id.desc()).limit(30)).all()
    return AgentDetail(
        **base,
        system_prompt=a.system_prompt,
        allowed_tools=a.allowed_tools or [],
        tools=[ToolInfo(**TOOLS[n].public()) for n in (a.allowed_tools or []) if n in TOOLS],
        permissions=a.permissions or {},
        keywords=a.keywords or [],
        department_name=a.department.name,
        department_color=a.department.color,
        recent_tasks=[task_out(db, t) for t in tasks],
        recent_tool_calls=[ToolCallOut.model_validate(c) for c in calls],
        stats=stats_for(db, agent_id=a.id),
    )


@router.get("/agents/{agent_id}", response_model=AgentDetail)
def get_agent(agent_id: str, db: Session = Depends(get_db)):
    a = db.get(Agent, agent_id)
    if a is None:
        raise HTTPException(404, "Ajan bulunamadı")
    return _agent_detail(db, a)


@router.patch("/agents/{agent_id}", response_model=AgentDetail)
def update_agent(agent_id: str, body: AgentUpdate, db: Session = Depends(get_db)):
    a = db.get(Agent, agent_id)
    if a is None:
        raise HTTPException(404, "Ajan bulunamadı")
    if body.allowed_tools is not None:
        unknown = [t for t in body.allowed_tools if t not in TOOLS]
        if unknown:
            raise HTTPException(400, f"Bilinmeyen araç: {', '.join(unknown)}")
        a.allowed_tools = list(dict.fromkeys(body.allowed_tools))
        perms = dict(a.permissions or {})
        perms["read_only"] = not any(TOOLS[t].requires_approval for t in a.allowed_tools)
        perms["can_request_approval"] = not perms["read_only"]
        a.permissions = perms
    if body.system_prompt is not None:
        a.system_prompt = body.system_prompt
    if body.is_active is not None:
        if not body.is_active and a.status in ("WORKING", "AWAITING_APPROVAL"):
            raise HTTPException(409, "Çalışan veya onay bekleyen ajan devre dışı bırakılamaz.")
        a.is_active = body.is_active
    db.flush()
    refresh_agent_status(db, a)
    db.commit()
    return _agent_detail(db, a)


@router.post("/agents/{agent_id}/reset", response_model=AgentOut)
def reset_agent(agent_id: str, db: Session = Depends(get_db)):
    """HATA durumundaki ajanı görevlerine göre yeniden hesaplanan duruma döndürür."""
    a = db.get(Agent, agent_id)
    if a is None:
        raise HTTPException(404, "Ajan bulunamadı")
    refresh_agent_status(db, a)
    db.commit()
    return agent_out(a)
