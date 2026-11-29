"""İlk açılış verisi ve yeniden başlatma kurtarması."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from .agents.org import AGENTS, DEFAULT_AUTOMATIONS, DEPARTMENTS
from .models import Agent, AgentStatus, Automation, Department, Task, TaskStatus, utcnow
from .services.tasklog import log, refresh_agent_status


def seed(db: Session) -> None:
    for i, d in enumerate(DEPARTMENTS):
        if db.get(Department, d["id"]) is None:
            db.add(Department(order=i, **d))
    db.flush()
    for a in AGENTS:
        if db.get(Agent, a["id"]) is None:
            db.add(Agent(status=AgentStatus.IDLE.value if a["is_active"] else AgentStatus.OFFLINE.value, **a))
    if db.scalar(select(Automation.id).limit(1)) is None:
        for au in DEFAULT_AUTOMATIONS:
            db.add(Automation(**au))
    db.commit()


def recover(db: Session) -> None:
    """Sunucu kapanırken yarıda kalan görevleri dürüstçe BAŞARISIZ olarak işaretler.

    Onay bekleyen görevler korunur (durumları veri tabanında olduğu için güvenle devam edebilir).
    """
    interrupted = db.scalars(select(Task).where(Task.status.in_([
        TaskStatus.PENDING.value, TaskStatus.ASSIGNED.value, TaskStatus.RUNNING.value, TaskStatus.REVIEW.value,
    ]))).all()
    for t in interrupted:
        t.status = TaskStatus.FAILED.value
        t.error = "Sunucu yeniden başlatıldığı için görev yarıda kaldı. Görevi yeniden oluşturabilirsiniz."
        t.completed_at = utcnow()
        log(db, t, "system", "failed", t.error, "error")
    db.flush()
    for agent in db.scalars(select(Agent)).all():
        refresh_agent_status(db, agent)
    db.commit()
