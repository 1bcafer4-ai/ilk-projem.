"""Otomasyon Merkezi ve Ayarlar uç noktaları."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import scheduler
from ..config import settings
from ..db import get_db
from ..models import Automation, AutomationRun, Task
from ..schemas import (AutomationBase, AutomationOut, AutomationRunOut, AutomationUpdate, SettingsOut,
                       SettingsUpdate, ToolInfo)
from ..providers.base import ProviderError
from ..services.runtime_settings import ALLOWED_EFFORTS, ALLOWED_MODELS, get_runtime, set_runtime
from ..services.usage import UsageHooks, budget_state, summary
from ..tools.registry import TOOLS

router = APIRouter(prefix="/api", tags=["sistem"])


def _auto_out(a: Automation) -> AutomationOut:
    out = AutomationOut.model_validate(a)
    out.next_run_at = scheduler.next_run(a)
    return out


@router.get("/automations", response_model=list[AutomationOut])
def list_automations(db: Session = Depends(get_db)):
    return [_auto_out(a) for a in db.scalars(select(Automation).order_by(Automation.id)).all()]


@router.post("/automations", response_model=AutomationOut, status_code=201)
def create_automation(body: AutomationBase, db: Session = Depends(get_db)):
    if body.schedule_type == "weekly" and body.day_of_week is None:
        body.day_of_week = 0
    if body.schedule_type == "monthly" and body.day_of_month is None:
        body.day_of_month = 1
    a = Automation(**body.model_dump())
    db.add(a)
    db.commit()
    scheduler.sync_jobs()
    return _auto_out(a)


@router.patch("/automations/{automation_id}", response_model=AutomationOut)
def update_automation(automation_id: int, body: AutomationUpdate, db: Session = Depends(get_db)):
    a = db.get(Automation, automation_id)
    if a is None:
        raise HTTPException(404, "Otomasyon bulunamadı")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(a, k, v)
    db.commit()
    scheduler.sync_jobs()
    return _auto_out(a)


@router.delete("/automations/{automation_id}", status_code=204)
def delete_automation(automation_id: int, db: Session = Depends(get_db)):
    a = db.get(Automation, automation_id)
    if a is None:
        raise HTTPException(404, "Otomasyon bulunamadı")
    for r in db.scalars(select(AutomationRun).where(AutomationRun.automation_id == a.id)).all():
        db.delete(r)
    db.delete(a)
    db.commit()
    scheduler.sync_jobs()


@router.post("/automations/{automation_id}/run", response_model=AutomationRunOut)
def run_now(automation_id: int, db: Session = Depends(get_db)):
    try:
        run = scheduler.run_automation(db, automation_id, "manual")
    except ValueError as e:
        raise HTTPException(404, str(e))
    return _run_out(db, run)


def _run_out(db: Session, r: AutomationRun) -> AutomationRunOut:
    out = AutomationRunOut.model_validate(r)
    if r.task_id:
        t = db.get(Task, r.task_id)
        out.task_status = t.status if t else None
    a = db.get(Automation, r.automation_id)
    out.automation_name = a.name if a else None
    return out


@router.get("/automations-history", response_model=list[AutomationRunOut])
def automation_history(db: Session = Depends(get_db)):
    return [_run_out(db, r) for r in
            db.scalars(select(AutomationRun).order_by(AutomationRun.id.desc()).limit(100)).all()]


def _settings_out(db: Session) -> SettingsOut:
    rt = get_runtime(db)
    return SettingsOut(
        **rt,
        api_key_configured=settings.anthropic_key_present,  # anahtarın kendisi ASLA döndürülmez
        available_models=ALLOWED_MODELS,
        available_efforts=ALLOWED_EFFORTS,
        fallback_enabled=settings.anthropic_enable_fallback,
        scheduler_running=scheduler.is_running(),
        security={
            "workspace_dirs": [str(p) for p in settings.workspace_dirs],
            "max_task_depth": settings.max_task_depth,
            "max_subtasks": settings.max_subtasks,
            "max_llm_calls_per_task": settings.max_llm_calls_per_task,
            "max_tool_steps_per_agent": settings.max_tool_steps_per_agent,
            "shell_commands": "Devre dışı — ajanlar terminal komutu çalıştıramaz.",
            "approval_required_tools": [t.name for t in TOOLS.values() if t.requires_approval],
        },
        tools=[ToolInfo(**t.public()) for t in TOOLS.values()],
    )


@router.get("/settings", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)):
    return _settings_out(db)


@router.put("/settings", response_model=SettingsOut)
def update_settings(body: SettingsUpdate, db: Session = Depends(get_db)):
    if body.ai_provider == "anthropic" and not settings.anthropic_key_present:
        raise HTTPException(400, "Claude sağlayıcısı için backend'de ANTHROPIC_API_KEY ortam değişkeni tanımlanmalı "
                                 "(backend/.env dosyası). Anahtar arayüzden girilmez.")
    if body.anthropic_model is not None and body.anthropic_model not in ALLOWED_MODELS:
        raise HTTPException(400, "Desteklenmeyen model")
    if body.anthropic_effort is not None and body.anthropic_effort not in ALLOWED_EFFORTS:
        raise HTTPException(400, "Geçersiz efor seviyesi")
    set_runtime(db, body.model_dump(exclude_none=True))
    db.commit()
    return _settings_out(db)


@router.post("/settings/test-connection")
def test_connection(db: Session = Depends(get_db)) -> dict:
    """Claude'a çok küçük bir istek gönderir (maliyeti tipik olarak 1 sentin çok altında)."""
    if not settings.anthropic_key_present:
        raise HTTPException(400, "ANTHROPIC_API_KEY tanımlı değil. backend/.env dosyasına ekleyip backend'i yeniden başlatın.")
    import time

    from ..providers.anthropic_provider import AnthropicProvider

    rt = get_runtime(db)
    provider = AnthropicProvider(model=rt["anthropic_model"], effort="low",
                                 enable_fallback=settings.anthropic_enable_fallback)
    provider.hooks = UsageHooks("anthropic", rt["anthropic_model"], float(rt["daily_budget_usd"]),
                                float(rt["monthly_budget_usd"]))
    started = time.perf_counter()
    try:
        result = provider.test_connection()
    except ProviderError as e:
        return {"ok": False, "message": str(e)}
    return {
        "ok": True,
        "message": f"Bağlantı başarılı. Model yanıt verdi: {result['reply'] or '(boş yanıt)'}",
        "model": result["model"],
        "latency_ms": round((time.perf_counter() - started) * 1000),
    }


@router.get("/costs")
def costs(db: Session = Depends(get_db)) -> dict:
    rt = get_runtime(db)
    return {
        **summary(db),
        "budget": budget_state(db, float(rt["daily_budget_usd"]), float(rt["monthly_budget_usd"])),
        "provider": rt["ai_provider"],
        "model": rt["anthropic_model"],
        "note": "Tutarlar liste fiyatlarına göre hesaplanmış tahminlerdir; kesin fatura Anthropic Console'dadır.",
    }


@router.get("/health")
def health(db: Session = Depends(get_db)) -> dict:
    rt = get_runtime(db)
    return {"status": "ok", "provider": rt["ai_provider"], "demo": rt["ai_provider"] == "mock"}
