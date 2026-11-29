"""Hafıza katmanları: ortak (shared), departman (department), bireysel (agent).

Bir ajan yalnızca: ortak hafızayı, kendi departmanının hafızasını ve kendi bireysel hafızasını görebilir.
"""
from __future__ import annotations

from sqlalchemy import or_, and_, select
from sqlalchemy.orm import Session

from ..models import Memory, MemoryScope
from ..text import normalize


def add_memory(db: Session, scope: str, scope_id: str | None, content: str, task_id: int | None = None) -> Memory:
    if scope not in {s.value for s in MemoryScope}:
        raise ValueError("Geçersiz hafıza kapsamı")
    m = Memory(scope=scope, scope_id=None if scope == MemoryScope.SHARED.value else scope_id,
               content=content, source_task_id=task_id)
    db.add(m)
    db.flush()
    return m


def visible_memories_query(agent_id: str, department_id: str):
    return select(Memory).where(
        or_(
            Memory.scope == MemoryScope.SHARED.value,
            and_(Memory.scope == MemoryScope.DEPARTMENT.value, Memory.scope_id == department_id),
            and_(Memory.scope == MemoryScope.AGENT.value, Memory.scope_id == agent_id),
        )
    )


def search_memories(db: Session, agent_id: str, department_id: str, query: str, limit: int = 8) -> list[Memory]:
    rows = db.scalars(visible_memories_query(agent_id, department_id).order_by(Memory.id.desc()).limit(200)).all()
    terms = [t for t in normalize(query).split() if len(t) > 2]
    if not terms:
        return list(rows[:limit])
    scored = []
    for m in rows:
        text = normalize(m.content)
        score = sum(1 for t in terms if t in text)
        if score:
            scored.append((score, m))
    scored.sort(key=lambda x: (-x[0], -x[1].id))
    return [m for _, m in scored[:limit]]
