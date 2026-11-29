import os
import shutil
import tempfile
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="cafer-test-"))
os.environ.update({
    "CAFER_DATABASE_URL": f"sqlite:///{_TMP / 'boot.db'}",
    "CAFER_SYNC_TASKS": "1",
    "CAFER_DEMO_STEP_DELAY": "0",
    "CAFER_ENABLE_SCHEDULER": "0",
    "CAFER_WORKSPACE_DIRS": str(_TMP / "workspace"),
    "CAFER_AI_PROVIDER": "mock",
})
os.environ.pop("ANTHROPIC_API_KEY", None)
os.environ.pop("ANTHROPIC_AUTH_TOKEN", None)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import db as dbmod  # noqa: E402
from app.config import settings  # noqa: E402


@pytest.fixture()
def workspace() -> Path:
    ws = _TMP / "workspace"
    shutil.rmtree(ws, ignore_errors=True)
    ws.mkdir(parents=True)
    return ws


@pytest.fixture()
def client(tmp_path, workspace):
    dbmod.configure(f"sqlite:///{tmp_path / 'test.db'}")
    from app.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture()
def db(client):
    s = dbmod.SessionLocal()
    yield s
    s.close()


@pytest.fixture()
def limits():
    """Testlerde güvenlik sınırlarını geçici olarak değiştirmek için."""
    saved = (settings.max_tool_steps_per_agent, settings.max_llm_calls_per_task, settings.max_task_depth)
    yield settings
    settings.max_tool_steps_per_agent, settings.max_llm_calls_per_task, settings.max_task_depth = saved
