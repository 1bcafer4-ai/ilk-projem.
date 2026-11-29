"""Model kullanımının kaydı, harcama özetleri ve bütçe sınırı.

Kullanım satırları görevin kendi veri tabanı oturumundan BAĞIMSIZ bir oturumla hemen yazılır;
böylece görev başarısız olup geri alınsa (rollback) bile yapılmış harcama kaybolmaz.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import SessionLocal
from ..models import LlmUsage
from ..providers.base import ProviderError
from .pricing import cost_usd, price_for

TZ = ZoneInfo("Europe/Istanbul")


def period_starts(now: datetime | None = None) -> tuple[datetime, datetime]:
    """(bugünün başı, bu ayın başı) — İstanbul saatine göre, UTC olarak."""
    local = (now or datetime.now(timezone.utc)).astimezone(TZ)
    day = local.replace(hour=0, minute=0, second=0, microsecond=0)
    month = day.replace(day=1)
    return day.astimezone(timezone.utc), month.astimezone(timezone.utc)


def spent_since(db: Session, since: datetime) -> float:
    return float(db.scalar(select(func.coalesce(func.sum(LlmUsage.cost_usd), 0.0))
                           .where(LlmUsage.created_at >= since)) or 0.0)


def budget_state(db: Session, daily_limit: float, monthly_limit: float) -> dict[str, Any]:
    day, month = period_starts()
    today, this_month = spent_since(db, day), spent_since(db, month)
    return {
        "today_usd": round(today, 4),
        "month_usd": round(this_month, 4),
        "daily_limit_usd": daily_limit,
        "monthly_limit_usd": monthly_limit,
        "daily_exceeded": daily_limit > 0 and today >= daily_limit,
        "monthly_exceeded": monthly_limit > 0 and this_month >= monthly_limit,
    }


def check_budget(db: Session, daily_limit: float, monthly_limit: float) -> None:
    st = budget_state(db, daily_limit, monthly_limit)
    if st["daily_exceeded"]:
        raise ProviderError(f"Günlük harcama limiti doldu (${st['today_usd']:.2f} / ${daily_limit:.2f}). "
                            "Ayarlar'dan limiti artırabilir veya yarın tekrar deneyebilirsiniz.")
    if st["monthly_exceeded"]:
        raise ProviderError(f"Aylık harcama limiti doldu (${st['month_usd']:.2f} / ${monthly_limit:.2f}). "
                            "Ayarlar'dan limiti artırabilirsiniz.")


class UsageHooks:
    """Sağlayıcıya takılan kancalar: çağrı öncesi bütçe kontrolü, çağrı sonrası kayıt."""

    def __init__(self, provider_name: str, default_model: str, daily_limit: float = 0.0, monthly_limit: float = 0.0,
                 root_task_id: int | None = None):
        self.provider_name = provider_name
        self.default_model = default_model
        self.daily_limit = daily_limit
        self.monthly_limit = monthly_limit
        self.root_task_id = root_task_id
        self.context: dict[str, Any] = {}

    def set_context(self, *, task_id: int | None = None, agent_id: str | None = None,
                    department_id: str | None = None) -> None:
        self.context = {"task_id": task_id, "agent_id": agent_id, "department_id": department_id}

    def before_call(self, purpose: str) -> None:
        with SessionLocal() as s:
            check_budget(s, self.daily_limit, self.monthly_limit)

    def after_call(self, purpose: str, usage: dict[str, Any]) -> float:
        model = usage.get("model") or self.default_model
        kw = {
            "input_tokens": int(usage.get("input_tokens") or 0),
            "output_tokens": int(usage.get("output_tokens") or 0),
            "cache_read_tokens": int(usage.get("cache_read_input_tokens") or 0),
            "cache_write_tokens": int(usage.get("cache_creation_input_tokens") or 0),
            "web_search_requests": int(usage.get("web_search_requests") or 0),
        }
        cost = cost_usd(model, self.default_model, **kw)
        _, exact = price_for(model, self.default_model)
        with SessionLocal() as s:
            s.add(LlmUsage(root_task_id=self.root_task_id, purpose=purpose, provider=self.provider_name, model=model,
                           cost_usd=cost, price_exact=exact, **self.context, **kw))
            s.commit()
        return cost


def summary(db: Session, days: int = 30) -> dict[str, Any]:
    """Maliyet ekranı için özet: toplamlar, model/departman/ajan dağılımı ve günlük seri."""
    day, month = period_starts()
    total = float(db.scalar(select(func.coalesce(func.sum(LlmUsage.cost_usd), 0.0))) or 0.0)
    calls = int(db.scalar(select(func.count(LlmUsage.id))) or 0)

    def grouped(col):
        rows = db.execute(select(col, func.sum(LlmUsage.cost_usd), func.count(LlmUsage.id),
                                 func.sum(LlmUsage.input_tokens), func.sum(LlmUsage.output_tokens))
                          .group_by(col).order_by(func.sum(LlmUsage.cost_usd).desc())).all()
        return [{"key": k, "cost_usd": round(float(c or 0), 4), "calls": int(n), "input_tokens": int(i or 0),
                 "output_tokens": int(o or 0)} for k, c, n, i, o in rows]

    # günlük seri (İstanbul günleri)
    start_local = (datetime.now(timezone.utc).astimezone(TZ).replace(hour=0, minute=0, second=0, microsecond=0)
                   - timedelta(days=days - 1))
    rows = db.execute(select(LlmUsage.created_at, LlmUsage.cost_usd)
                      .where(LlmUsage.created_at >= start_local.astimezone(timezone.utc))).all()
    buckets: dict[str, float] = {}
    for i in range(days):
        buckets[(start_local + timedelta(days=i)).date().isoformat()] = 0.0
    for created, cost in rows:
        k = created.astimezone(TZ).date().isoformat()
        if k in buckets:
            buckets[k] += float(cost or 0)
    return {
        "today_usd": round(spent_since(db, day), 4),
        "month_usd": round(spent_since(db, month), 4),
        "total_usd": round(total, 4),
        "calls": calls,
        "by_model": grouped(LlmUsage.model),
        "by_department": grouped(LlmUsage.department_id),
        "by_agent": grouped(LlmUsage.agent_id),
        "by_purpose": grouped(LlmUsage.purpose),
        "daily": [{"date": k, "cost_usd": round(v, 4)} for k, v in buckets.items()],
    }


def task_cost(db: Session, root_task_id: int) -> dict[str, Any]:
    rows = db.scalars(select(LlmUsage).where(LlmUsage.root_task_id == root_task_id).order_by(LlmUsage.id)).all()
    return {
        "cost_usd": round(sum(r.cost_usd for r in rows), 6),
        "input_tokens": sum(r.input_tokens for r in rows),
        "output_tokens": sum(r.output_tokens for r in rows),
        "calls": len(rows),
        "estimated": any(not r.price_exact for r in rows),
        "rows": [{"purpose": r.purpose, "agent_id": r.agent_id, "model": r.model, "input_tokens": r.input_tokens,
                  "output_tokens": r.output_tokens, "cache_read_tokens": r.cache_read_tokens,
                  "web_search_requests": r.web_search_requests, "cost_usd": r.cost_usd,
                  "created_at": r.created_at.isoformat()} for r in rows],
    }
