"""Ajan araçları.

Güvenlik ilkeleri:
- Her ajan yalnızca kendi `allowed_tools` listesindeki araçları kullanabilir.
- Dosya erişimi `settings.workspace_dirs` ile sınırlıdır (yol kaçışı engellenir).
- `requires_approval=True` olan araçlar kullanıcı onayı gelmeden ÇALIŞTIRILMAZ.
- Terminal/komut çalıştıran bir araç bilinçli olarak YOKTUR.
- E-posta gönderimi gerçek bir sağlayıcıya bağlı değildir; onaylansa bile yalnızca taslak kaydedilir
  ve bu durum sonuçta açıkça belirtilir.
"""
from __future__ import annotations

import ast
import operator
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from ..config import settings


class ToolError(Exception):
    pass


@dataclass
class ToolContext:
    db: Session
    agent_id: str
    department_id: str
    task_id: int


@dataclass
class ToolSpec:
    name: str
    description: str
    input_schema: dict[str, Any]
    risk: str  # read | internal | write | destructive | external
    requires_approval: bool
    handler: Callable[[dict[str, Any], ToolContext], str]
    provider_side: bool = False  # sağlayıcı tarafında çalışan araç (ör. Claude web_search)

    def to_anthropic(self) -> dict[str, Any]:
        return {"name": self.name, "description": self.description, "input_schema": self.input_schema}

    def public(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "risk": self.risk,
            "requires_approval": self.requires_approval,
            "provider_side": self.provider_side,
        }


# ---------- çalışma klasörü ----------

def workspace_roots() -> list[Path]:
    roots = []
    for p in settings.workspace_dirs:
        p.mkdir(parents=True, exist_ok=True)
        roots.append(p.resolve())
    return roots


def resolve_in_workspace(rel: str) -> Path:
    """Göreli yolu çalışma klasörlerinden birinde çözer; dışarı kaçışı engeller."""
    if not isinstance(rel, str) or not rel.strip():
        rel = "."
    roots = workspace_roots()
    candidate_rel = Path(rel)
    if candidate_rel.is_absolute():
        target = candidate_rel.resolve()
        for root in roots:
            if target == root or root in target.parents:
                return target
        raise ToolError("Erişim reddedildi: yol izinli çalışma klasörlerinin dışında.")
    root = roots[0]
    target = (root / candidate_rel).resolve()
    if target != root and root not in target.parents:
        raise ToolError("Erişim reddedildi: yol izinli çalışma klasörünün dışına çıkıyor.")
    return target


def _list_files(args: dict[str, Any], ctx: ToolContext) -> str:
    target = resolve_in_workspace(args.get("path", "."))
    if not target.exists():
        raise ToolError(f"Bulunamadı: {args.get('path', '.')}")
    if target.is_file():
        return f"{target.name} ({target.stat().st_size} bayt)"
    root = workspace_roots()[0]
    lines = []
    for item in sorted(target.iterdir())[:200]:
        rel = item.relative_to(root) if root in item.parents or item == root else item
        lines.append(f"{'[klasör] ' if item.is_dir() else ''}{rel.as_posix()}" + ("" if item.is_dir() else f" ({item.stat().st_size} bayt)"))
    return "\n".join(lines) if lines else "(klasör boş)"


MAX_READ = 100_000


def _read_file(args: dict[str, Any], ctx: ToolContext) -> str:
    target = resolve_in_workspace(args.get("path", ""))
    if not target.is_file():
        raise ToolError(f"Dosya bulunamadı: {args.get('path')}")
    data = target.read_bytes()[:MAX_READ]
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        raise ToolError("Dosya metin (UTF-8) değil; ikili dosyalar okunmaz.")
    suffix = "\n…(kesildi)" if target.stat().st_size > MAX_READ else ""
    return text + suffix


def _write_file(args: dict[str, Any], ctx: ToolContext) -> str:
    path = args.get("path", "")
    content = args.get("content", "")
    target = resolve_in_workspace(path)
    if target.exists() and not args.get("overwrite", False):
        raise ToolError("Dosya zaten var; üzerine yazmak için 'overwrite: true' gerekir.")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return f"Dosya yazıldı: {path} ({len(content.encode('utf-8'))} bayt)"


def _delete_file(args: dict[str, Any], ctx: ToolContext) -> str:
    target = resolve_in_workspace(args.get("path", ""))
    if not target.is_file():
        raise ToolError("Yalnızca var olan tekil dosyalar silinebilir.")
    target.unlink()
    return f"Dosya silindi: {args.get('path')}"


def _send_email(args: dict[str, Any], ctx: ToolContext) -> str:
    # Gerçek e-posta entegrasyonu yok: taslak olarak kaydedilir. Gönderilmiş gibi gösterilmez.
    outbox = workspace_roots()[0] / "outbox"
    outbox.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    f = outbox / f"eposta-{stamp}-gorev{ctx.task_id}.txt"
    f.write_text(f"Kime: {args.get('to')}\nKonu: {args.get('subject')}\n\n{args.get('body', '')}", encoding="utf-8")
    return (f"E-POSTA GÖNDERİLMEDİ: Bu sürümde e-posta sağlayıcısı yapılandırılmamıştır. "
            f"Taslak kaydedildi: outbox/{f.name}")


def _now(args: dict[str, Any], ctx: ToolContext) -> str:
    tz = args.get("timezone") or "Europe/Istanbul"
    try:
        now = datetime.now(ZoneInfo(tz))
    except Exception:
        now = datetime.now(ZoneInfo("Europe/Istanbul"))
    return now.strftime("%Y-%m-%d %H:%M (%A) %Z")


_OPS = {
    ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv, ast.Mod: operator.mod, ast.Pow: operator.pow,
    ast.USub: operator.neg, ast.UAdd: operator.pos,
}


def safe_eval(expr: str) -> float:
    """Yalnızca aritmetik ifadeleri değerlendirir (eval kullanılmaz)."""
    node = ast.parse(expr.replace(",", ".").replace("x", "*").replace("×", "*"), mode="eval")

    def ev(n: ast.AST) -> float:
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        if isinstance(n, ast.BinOp) and type(n.op) in _OPS:
            if isinstance(n.op, ast.Pow) and abs(ev(n.right)) > 100:
                raise ToolError("Üs çok büyük.")
            return _OPS[type(n.op)](ev(n.left), ev(n.right))
        if isinstance(n, ast.UnaryOp) and type(n.op) in _OPS:
            return _OPS[type(n.op)](ev(n.operand))
        raise ToolError("Yalnızca sayılar ve + - * / // % ** ( ) kullanılabilir.")

    return ev(node)


def _calculator(args: dict[str, Any], ctx: ToolContext) -> str:
    expr = str(args.get("expression", ""))[:200]
    try:
        value = safe_eval(expr)
    except ZeroDivisionError:
        raise ToolError("Sıfıra bölme.")
    except SyntaxError:
        raise ToolError("Geçersiz ifade.")
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return f"{expr} = {round(value, 6) if isinstance(value, float) else value}"


def _search_memory(args: dict[str, Any], ctx: ToolContext) -> str:
    from ..services.memory import search_memories

    items = search_memories(ctx.db, ctx.agent_id, ctx.department_id, args.get("query", ""), limit=8)
    if not items:
        return "Hafızada ilgili kayıt bulunamadı."
    return "\n".join(f"[{m.scope}] {m.content}" for m in items)


def _save_memory(args: dict[str, Any], ctx: ToolContext) -> str:
    from ..services.memory import add_memory

    scope = args.get("scope", "agent")
    if scope not in {"agent", "department"}:
        scope = "agent"  # ortak hafızaya yalnızca koordinatör yazar
    scope_id = ctx.agent_id if scope == "agent" else ctx.department_id
    add_memory(ctx.db, scope, scope_id, str(args.get("content", ""))[:2000], ctx.task_id)
    return f"Hafızaya kaydedildi ({scope})."


def _provider_side(args: dict[str, Any], ctx: ToolContext) -> str:  # pragma: no cover
    raise ToolError("Bu araç yalnızca sağlayıcı tarafında çalışır.")


TOOLS: dict[str, ToolSpec] = {
    t.name: t
    for t in [
        ToolSpec("get_current_datetime", "Güncel tarih ve saati döndürür.",
                 {"type": "object", "properties": {"timezone": {"type": "string", "description": "IANA saat dilimi"}}},
                 "read", False, _now),
        ToolSpec("calculator", "Aritmetik bir ifadeyi güvenli şekilde hesaplar. Örn: '12500*0.2 + 300'.",
                 {"type": "object", "properties": {"expression": {"type": "string"}}, "required": ["expression"]},
                 "read", False, _calculator),
        ToolSpec("search_memory", "Ortak, departman ve bireysel hafızada arama yapar.",
                 {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]},
                 "read", False, _search_memory),
        ToolSpec("save_memory", "Kalıcı bir not kaydeder (bireysel veya departman hafızası).",
                 {"type": "object", "properties": {"content": {"type": "string"},
                                                   "scope": {"type": "string", "enum": ["agent", "department"]}},
                  "required": ["content"]},
                 "internal", False, _save_memory),
        ToolSpec("list_workspace_files", "İzinli çalışma klasöründeki dosyaları listeler (salt okunur).",
                 {"type": "object", "properties": {"path": {"type": "string", "description": "Göreli yol, varsayılan '.'"}}},
                 "read", False, _list_files),
        ToolSpec("read_workspace_file", "İzinli çalışma klasöründeki bir metin dosyasını okur (salt okunur).",
                 {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]},
                 "read", False, _read_file),
        ToolSpec("write_workspace_file",
                 "Çalışma klasörüne dosya yazar. KULLANICI ONAYI GEREKİR; onay gelene kadar çalıştırılmaz.",
                 {"type": "object", "properties": {"path": {"type": "string"}, "content": {"type": "string"},
                                                   "overwrite": {"type": "boolean"}},
                  "required": ["path", "content"]},
                 "write", True, _write_file),
        ToolSpec("delete_workspace_file", "Çalışma klasöründen dosya siler. KULLANICI ONAYI GEREKİR.",
                 {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]},
                 "destructive", True, _delete_file),
        ToolSpec("send_email", "E-posta taslağı hazırlar. KULLANICI ONAYI GEREKİR. Bu sürümde gerçek gönderim yoktur.",
                 {"type": "object", "properties": {"to": {"type": "string"}, "subject": {"type": "string"},
                                                   "body": {"type": "string"}},
                  "required": ["to", "subject", "body"]},
                 "external", True, _send_email),
        ToolSpec("web_search", "Claude API'nin sunucu tarafı web araması (yalnızca anthropic sağlayıcısında).",
                 {"type": "object", "properties": {}}, "read", False, _provider_side, provider_side=True),
    ]
}


def tools_for_agent(allowed: list[str]) -> list[ToolSpec]:
    return [TOOLS[n] for n in allowed if n in TOOLS]
