"""APScheduler tabanlı otomasyon zamanlayıcısı."""
from __future__ import annotations

import logging
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import SessionLocal
from .models import Automation, AutomationRun, Task, TaskStatus, utcnow
from .services import runner
from .services.tasklog import log

logger = logging.getLogger("cafer.scheduler")
TZ = "Europe/Istanbul"
_scheduler: BackgroundScheduler | None = None
_DOW = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


def trigger_for(a: Automation) -> CronTrigger:
    if a.schedule_type == "daily":
        return CronTrigger(hour=a.hour, minute=a.minute, timezone=TZ)
    if a.schedule_type == "weekly":
        return CronTrigger(day_of_week=_DOW[(a.day_of_week or 0) % 7], hour=a.hour, minute=a.minute, timezone=TZ)
    if a.schedule_type == "monthly":
        return CronTrigger(day=a.day_of_month or 1, hour=a.hour, minute=a.minute, timezone=TZ)
    raise ValueError("Geçersiz zamanlama türü")


def next_run(a: Automation) -> datetime | None:
    if not a.enabled:
        return None
    return trigger_for(a).get_next_fire_time(None, datetime.now(trigger_for(a).timezone))


def run_automation(db: Session, automation_id: int, triggered_by: str) -> AutomationRun:
    a = db.get(Automation, automation_id)
    if a is None:
        raise ValueError("Otomasyon bulunamadı")
    task = Task(title=a.task_title, description=a.task_description, source="automation", automation_id=a.id,
                requested_department_id=a.department_id, requested_agent_id=a.agent_id,
                status=TaskStatus.PENDING.value)
    db.add(task)
    db.flush()
    log(db, task, "system", "created", f"Otomasyon '{a.name}' tarafından oluşturuldu ({triggered_by}).")
    run = AutomationRun(automation_id=a.id, task_id=task.id, triggered_by=triggered_by, status="started",
                        message=f"Görev #{task.id} oluşturuldu.")
    a.last_run_at = utcnow()
    db.add(run)
    db.commit()
    runner.submit(task.id)
    return run


def _fire(automation_id: int) -> None:
    db = SessionLocal()
    try:
        run_automation(db, automation_id, "scheduler")
    except Exception as e:  # pragma: no cover
        logger.exception("Otomasyon çalıştırılamadı")
        db.rollback()
        db.add(AutomationRun(automation_id=automation_id, triggered_by="scheduler", status="failed", message=str(e)))
        db.commit()
    finally:
        db.close()


def sync_jobs() -> None:
    """DB'deki otomasyonları zamanlayıcıya yansıtır."""
    if _scheduler is None:
        return
    db = SessionLocal()
    try:
        wanted = {}
        for a in db.scalars(select(Automation)).all():
            if a.enabled:
                wanted[f"auto-{a.id}"] = a
        for job in _scheduler.get_jobs():
            if job.id not in wanted:
                job.remove()
        for jid, a in wanted.items():
            _scheduler.add_job(_fire, trigger_for(a), args=[a.id], id=jid, replace_existing=True,
                               misfire_grace_time=3600, coalesce=True)
    finally:
        db.close()


def start() -> None:
    global _scheduler
    if _scheduler is None:
        _scheduler = BackgroundScheduler(timezone=TZ)
        _scheduler.start()
    sync_jobs()


def shutdown() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None


def is_running() -> bool:
    return _scheduler is not None and _scheduler.running
