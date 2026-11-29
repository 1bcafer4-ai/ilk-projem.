"""Görev kayıtları ve durum geçişleri için yardımcılar."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Agent, AgentStatus, Task, TaskLog, TaskStatus, utcnow


def log(db: Session, task: Task, actor: str, event: str, message: str, level: str = "info") -> None:
    db.add(TaskLog(task_id=task.id, actor=actor, event=event, message=message, level=level))


def set_status(db: Session, task: Task, status: TaskStatus) -> None:
    task.status = status.value
    if status == TaskStatus.RUNNING and task.started_at is None:
        task.started_at = utcnow()
    if status in (TaskStatus.COMPLETED, TaskStatus.FAILED):
        task.completed_at = utcnow()


def refresh_agent_status(db: Session, agent: Agent, error: bool = False) -> None:
    """Ajanın görsel durumunu görevlerine göre yeniden hesaplar."""
    if not agent.is_active:
        agent.status = AgentStatus.OFFLINE.value
        agent.current_task_id = None
        return
    if error:
        agent.status = AgentStatus.ERROR.value
        return
    waiting = db.scalars(select(Task.id).where(Task.agent_id == agent.id, Task.parent_id.is_not(None),
                                               Task.status == TaskStatus.AWAITING_APPROVAL.value)).first()
    running = db.scalars(select(Task.id).where(Task.agent_id == agent.id, Task.parent_id.is_not(None),
                                               Task.status == TaskStatus.RUNNING.value)).first()
    if running:
        agent.status, agent.current_task_id = AgentStatus.WORKING.value, running
    elif waiting:
        agent.status, agent.current_task_id = AgentStatus.AWAITING_APPROVAL.value, waiting
    else:
        agent.status, agent.current_task_id = AgentStatus.IDLE.value, None
