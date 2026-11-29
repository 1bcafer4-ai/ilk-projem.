"""Arka plan görev yürütücüsü.

Görevler bir iş parçacığı havuzunda çalışır; her iş kendi veri tabanı oturumunu açar.
`CAFER_SYNC_TASKS=1` olduğunda (testler) görevler çağıran iş parçacığında hemen çalışır.
"""
from __future__ import annotations

import logging
import os
from concurrent.futures import ThreadPoolExecutor

from ..db import SessionLocal
from ..models import Task, TaskStatus
from ..providers.base import ProviderError
from ..providers.factory import get_provider
from .tasklog import log, set_status

logger = logging.getLogger("cafer.runner")
_executor = ThreadPoolExecutor(max_workers=3, thread_name_prefix="cafer-task")


def _sync() -> bool:
    return os.getenv("CAFER_SYNC_TASKS", "0") == "1"


def _job(root_id: int, mode: str) -> None:
    from ..agents.coordinator import Coordinator

    db = SessionLocal()
    try:
        try:
            provider = get_provider(db)
        except ProviderError as e:
            task = db.get(Task, root_id)
            if task and task.status not in (TaskStatus.COMPLETED.value, TaskStatus.FAILED.value):
                task.error = str(e)
                set_status(db, task, TaskStatus.FAILED)
                log(db, task, "system", "failed", str(e), "error")
                db.commit()
            return
        coord = Coordinator(db, provider)
        coord.process(root_id) if mode == "process" else coord.resume(root_id)
    except Exception:  # pragma: no cover - son savunma hattı
        logger.exception("Görev #%s yürütülürken beklenmeyen hata", root_id)
        db.rollback()
        task = db.get(Task, root_id)
        if task and task.status not in (TaskStatus.COMPLETED.value, TaskStatus.FAILED.value):
            task.error = "Beklenmeyen sistem hatası; ayrıntılar sunucu günlüğünde."
            set_status(db, task, TaskStatus.FAILED)
            db.commit()
    finally:
        db.close()


def submit(root_id: int) -> None:
    _job(root_id, "process") if _sync() else _executor.submit(_job, root_id, "process")


def resume(root_id: int) -> None:
    _job(root_id, "resume") if _sync() else _executor.submit(_job, root_id, "resume")
