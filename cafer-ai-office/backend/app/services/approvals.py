from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Approval, ApprovalStatus, Task, utcnow
from .tasklog import log


class ApprovalError(Exception):
    pass


def decide(db: Session, approval_id: int, approve: bool, note: str | None = None) -> tuple[Approval, int | None]:
    """Onay kararını kaydeder. Alt görevin tüm onayları verildiyse devam ettirilecek kök görev id'sini döndürür."""
    ap = db.get(Approval, approval_id)
    if ap is None:
        raise ApprovalError("Onay kaydı bulunamadı.")
    if ap.status != ApprovalStatus.PENDING.value:
        raise ApprovalError("Bu onay zaten karara bağlanmış.")
    ap.status = (ApprovalStatus.APPROVED if approve else ApprovalStatus.REJECTED).value
    ap.decided_at = utcnow()
    ap.decision_note = note
    task = db.get(Task, ap.task_id)
    log(db, task, "user", "approval", f"Kullanıcı '{ap.summary}' işlemini {'ONAYLADI' if approve else 'REDDETTİ'}.",
        "info" if approve else "warn")
    db.flush()
    still_pending = db.scalars(select(Approval.id).where(Approval.task_id == ap.task_id,
                                                        Approval.status == ApprovalStatus.PENDING.value)).first()
    db.commit()
    if still_pending:
        return ap, None
    return ap, task.parent_id or task.id
