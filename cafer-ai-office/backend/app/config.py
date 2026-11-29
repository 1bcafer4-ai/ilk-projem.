"""Uygulama yapılandırması.

Gizli bilgiler (API anahtarları) YALNIZCA ortam değişkenlerinden okunur;
veri tabanına yazılmaz ve frontend'e gönderilmez.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv(path: Path) -> None:
    """Basit .env okuyucu (ek bağımlılık olmadan). Var olan ortam değişkenlerini ezmez."""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(BACKEND_DIR / ".env")


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on", "evet"}


def _paths(name: str, default: str) -> list[Path]:
    raw = os.getenv(name, default)
    out: list[Path] = []
    for part in raw.split(os.pathsep if os.pathsep in raw else ","):
        part = part.strip()
        if part:
            p = Path(part)
            if not p.is_absolute():
                p = (BACKEND_DIR / p).resolve()
            out.append(p)
    return out


@dataclass
class Settings:
    database_url: str = field(
        default_factory=lambda: os.getenv("CAFER_DATABASE_URL", f"sqlite:///{BACKEND_DIR / 'data' / 'cafer_office.db'}")
    )
    # "mock" (demo) veya "anthropic"
    ai_provider: str = field(default_factory=lambda: os.getenv("CAFER_AI_PROVIDER", "mock"))
    anthropic_model: str = field(default_factory=lambda: os.getenv("CAFER_ANTHROPIC_MODEL", "claude-opus-5-5"))
    anthropic_effort: str = field(default_factory=lambda: os.getenv("CAFER_ANTHROPIC_EFFORT", "medium"))
    anthropic_enable_fallback: bool = field(default_factory=lambda: _bool("CAFER_ANTHROPIC_FALLBACK", True))
    # Demo modunda adımlar arası bekleme (sn) — 3D ofiste çalışmayı izleyebilmek için
    demo_step_delay: float = field(default_factory=lambda: float(os.getenv("CAFER_DEMO_STEP_DELAY", "1.2")))
    # Harcama limitleri (USD, 0 = sınır yok) — Ayarlar ekranından da değiştirilebilir
    daily_budget_usd: float = field(default_factory=lambda: float(os.getenv("CAFER_DAILY_BUDGET_USD", "0")))
    monthly_budget_usd: float = field(default_factory=lambda: float(os.getenv("CAFER_MONTHLY_BUDGET_USD", "0")))
    # Ajanların erişebileceği klasörler (virgülle ayrılmış)
    workspace_dirs: list[Path] = field(default_factory=lambda: _paths("CAFER_WORKSPACE_DIRS", "workspace"))
    # Güvenlik sınırları
    max_task_depth: int = field(default_factory=lambda: int(os.getenv("CAFER_MAX_TASK_DEPTH", "2")))
    max_subtasks: int = field(default_factory=lambda: int(os.getenv("CAFER_MAX_SUBTASKS", "3")))
    max_llm_calls_per_task: int = field(default_factory=lambda: int(os.getenv("CAFER_MAX_LLM_CALLS", "24")))
    max_tool_steps_per_agent: int = field(default_factory=lambda: int(os.getenv("CAFER_MAX_TOOL_STEPS", "6")))
    enable_scheduler: bool = field(default_factory=lambda: _bool("CAFER_ENABLE_SCHEDULER", True))
    cors_origins: list[str] = field(
        default_factory=lambda: os.getenv("CAFER_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    )

    @property
    def anthropic_key_present(self) -> bool:
        return bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN"))


settings = Settings()
