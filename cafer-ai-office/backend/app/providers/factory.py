from __future__ import annotations

from sqlalchemy.orm import Session

from ..config import settings
from ..services.runtime_settings import get_runtime
from .base import LLMProvider, ProviderError
from .mock import MockProvider


def get_provider(db: Session) -> LLMProvider:
    rt = get_runtime(db)
    if rt["ai_provider"] == "anthropic":
        if not settings.anthropic_key_present:
            raise ProviderError("Claude sağlayıcısı seçili ama ANTHROPIC_API_KEY ortam değişkeni tanımlı değil.")
        from .anthropic_provider import AnthropicProvider

        from ..services.usage import UsageHooks

        provider = AnthropicProvider(model=rt["anthropic_model"], effort=rt["anthropic_effort"],
                                     enable_fallback=settings.anthropic_enable_fallback)
        provider.hooks = UsageHooks("anthropic", rt["anthropic_model"], float(rt["daily_budget_usd"]),
                                    float(rt["monthly_budget_usd"]))
        return provider
    return MockProvider(step_delay=float(rt["demo_step_delay"]))
