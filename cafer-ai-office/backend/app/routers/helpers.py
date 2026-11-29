from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..agents.base import agent_status_label
from ..models import Agent, Task, TaskStatus
from ..schemas import AgentOut, DepartmentStats, TaskOut


def agent_out(a: Agent) -> AgentOut:
    out = AgentOut.model_validate(a)
    out.status_label = agent_status_label(a.status)
    return out


def task_out(db: Session, t: Task) -> TaskOut:
    out = TaskOut.model_validate(t)
    if t.output:
        out.output_preview = t.output[:240]
    out.subtask_count = db.scalar(select(func.count(Task.id)).where(Task.parent_id == t.id)) or 0
    return out


def stats_for(db: Session, *, department_id: str | None = None, agent_id: str | None = None) -> DepartmentStats:
    """Departman veya ajan performansı — kök görevler değil, ajanların yürüttüğü alt görevler sayılır."""
    q = select(Task).where(Task.parent_id.is_not(None))
    if department_id:
        q = q.where(Task.department_id == department_id)
    if agent_id:
        q = q.where(Task.agent_id == agent_id)
    tasks = db.scalars(q).all()
    s = DepartmentStats(total_tasks=len(tasks))
    durations = []
    for t in tasks:
        if t.status == TaskStatus.COMPLETED.value:
            s.completed += 1
            if t.started_at and t.completed_at:
                durations.append((t.completed_at - t.started_at).total_seconds())
        elif t.status == TaskStatus.FAILED.value:
            s.failed += 1
        elif t.status == TaskStatus.AWAITING_APPROVAL.value:
            s.awaiting_approval += 1
        else:
            s.in_progress += 1
    finished = s.completed + s.failed
    s.success_rate = round(100 * s.completed / finished, 1) if finished else None
    s.avg_duration_sec = round(sum(durations) / len(durations), 1) if durations else None
    return s
