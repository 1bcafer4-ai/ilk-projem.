"""CAFER AI OFFICE — FastAPI uygulaması."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import scheduler
from .config import settings
from .db import SessionLocal, init_db
from .routers import office, system, tasks
from .seed import recover, seed
from .tools.registry import workspace_roots

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    workspace_roots()  # çalışma klasörlerini oluştur
    with SessionLocal() as db:
        seed(db)
        recover(db)
    if settings.enable_scheduler:
        scheduler.start()
    yield
    scheduler.shutdown()


app = FastAPI(title="CAFER AI OFFICE API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"])
app.include_router(office.router)
app.include_router(tasks.router)
app.include_router(system.router)
