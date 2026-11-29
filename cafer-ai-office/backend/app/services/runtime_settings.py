"""Gizli olmayan çalışma ayarları (DB'de saklanır, ortam değişkeni varsayılanlarını ezer)."""
from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from ..config import settings
from ..models import AppSetting

ALLOWED_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-fable-5-2"]
ALLOWED_EFFORTS = ["low", "medium", "high", "xhigh", "max"]
KEYS = {"ai_provider", "anthropic_model", "anthropic_effort", "demo_step_delay"}


def defaults() -> dict[str, Any]:
    return {
        "ai_provider": settings.ai_provider if settings.ai_provider in {"mock", "anthropic"} else "mock",
        "anthropic_model": settings.anthropic_model,
        "anthropic_effort": settings.anthropic_effort,
        "demo_step_delay": settings.demo_step_delay,
    }


def get_runtime(db: Session) -> dict[str, Any]:
    out = defaults()
    for row in db.query(AppSetting).filter(AppSetting.key.in_(KEYS)).all():
        out[row.key] = float(row.value) if row.key == "demo_step_delay" else row.value
    return out


def set_runtime(db: Session, values: dict[str, Any]) -> dict[str, Any]:
    for key, value in values.items():
        if key not in KEYS or value is None:
            continue
        row = db.get(AppSetting, key)
        if row is None:
            db.add(AppSetting(key=key, value=str(value)))
        else:
            row.value = str(value)
    db.flush()
    return get_runtime(db)
