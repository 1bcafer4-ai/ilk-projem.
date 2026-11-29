"""Anthropic Claude sağlayıcısı (resmî `anthropic` Python SDK'sı).

- API anahtarı yalnızca backend ortam değişkeninden (`ANTHROPIC_API_KEY`) okunur.
- Model ve efor seviyesi yapılandırılabilir (varsayılan: claude-opus-5-5, effort=medium).
- Varsayılan olarak sunucu tarafı reddetme yedeği (server-side fallback, beta) açıktır;
  `CAFER_ANTHROPIC_FALLBACK=false` ile kapatılabilir.
- Not: Claude Code aboneliği API kullanımını KARŞILAMAZ; API kullanımı ayrıca faturalandırılır.
"""
from __future__ import annotations

import json
from typing import Any

from ..tools.registry import ToolSpec
from .base import (AgentInfo, Assignment, DepartmentInfo, LLMProvider, ProviderError, ProviderReply,
                   RoutingDecision, SubResult)

FALLBACK_BETA = "server-side-fallback-2026-07-01"


class AnthropicProvider(LLMProvider):
    name = "anthropic"
    is_demo = False

    def __init__(self, model: str, effort: str = "medium", enable_fallback: bool = True, client: Any = None):
        self.model = model
        self.effort = effort
        self.enable_fallback = enable_fallback
        if client is None:
            try:
                import anthropic
            except ImportError as e:  # pragma: no cover
                raise ProviderError("anthropic paketi kurulu değil: pip install anthropic") from e
            client = anthropic.Anthropic()
        self.client = client

    # ---------- ortak çağrı ----------
    def _create(self, purpose: str = "agent", **kwargs: Any) -> Any:
        import anthropic

        if self.hooks is not None:
            self.hooks.before_call(purpose)  # bütçe doluysa ProviderError fırlatır, istek gönderilmez
        kwargs.setdefault("model", self.model)
        kwargs.setdefault("max_tokens", 16000)
        output_config = dict(kwargs.pop("output_config", {}) or {})
        output_config.setdefault("effort", self.effort)
        kwargs["output_config"] = output_config
        try:
            if self.enable_fallback:
                resp = self.client.beta.messages.create(betas=[FALLBACK_BETA], fallbacks="default", **kwargs)
            else:
                resp = self.client.messages.create(**kwargs)
        except anthropic.AuthenticationError as e:
            raise ProviderError("Claude API kimlik doğrulaması başarısız: ANTHROPIC_API_KEY geçersiz.") from e
        except anthropic.PermissionDeniedError as e:
            raise ProviderError(f"Claude API izin hatası: {e.message}") from e
        except anthropic.NotFoundError as e:
            raise ProviderError(f"Model bulunamadı veya erişim yok: {self.model}") from e
        except anthropic.RateLimitError as e:
            raise ProviderError("Claude API hız sınırına takıldı; biraz sonra tekrar deneyin.") from e
        except anthropic.BadRequestError as e:
            raise ProviderError(f"Claude API isteği reddetti: {e.message}") from e
        except anthropic.APIStatusError as e:
            raise ProviderError(f"Claude API hatası ({e.status_code}): {e.message}") from e
        except anthropic.APIConnectionError as e:
            raise ProviderError("Claude API'ye bağlanılamadı (ağ hatası).") from e
        if self.hooks is not None:
            self.hooks.after_call(purpose, self._usage(resp))  # reddedilen yanıtlar da faturalanabilir
        if resp.stop_reason == "refusal":
            details = getattr(resp, "stop_details", None)
            cat = getattr(details, "category", None) if details else None
            raise ProviderError(f"Model isteği güvenlik nedeniyle reddetti (kategori: {cat or 'belirtilmedi'}).")
        return resp

    @staticmethod
    def _blocks(resp: Any) -> list[dict[str, Any]]:
        return [b.model_dump(mode="json", by_alias=True, exclude_none=True) for b in resp.content]

    @staticmethod
    def _usage(resp: Any) -> dict[str, Any]:
        u = getattr(resp, "usage", None)
        if u is None:
            return {}
        stu = getattr(u, "server_tool_use", None)
        return {
            "input_tokens": getattr(u, "input_tokens", None),
            "output_tokens": getattr(u, "output_tokens", None),
            "cache_read_input_tokens": getattr(u, "cache_read_input_tokens", None),
            "cache_creation_input_tokens": getattr(u, "cache_creation_input_tokens", None),
            "web_search_requests": getattr(stu, "web_search_requests", None) if stu is not None else None,
            "model": getattr(resp, "model", None),
        }

    # ---------- yönlendirme ----------
    def route(self, request: str, departments: list[DepartmentInfo], max_assignments: int) -> RoutingDecision:
        agent_ids = [a.id for d in departments for a in d.active_agents]
        dept_ids = [d.id for d in departments if d.active_agents]
        catalog = "\n".join(
            f"- {d.id} ({d.name}): {d.description}\n" + "\n".join(
                f"    * ajan {a.id}: {a.name}, {a.role} — {a.specialty}" for a in d.active_agents)
            for d in departments if d.active_agents
        )
        schema = {
            "type": "object",
            "properties": {
                "reasoning": {"type": "string"},
                "assignments": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "department_id": {"type": "string", "enum": dept_ids},
                            "agent_id": {"type": "string", "enum": agent_ids},
                            "instruction": {"type": "string"},
                        },
                        "required": ["department_id", "agent_id", "instruction"],
                        "additionalProperties": False,
                    },
                },
            },
            "required": ["reasoning", "assignments"],
            "additionalProperties": False,
        }
        resp = self._create(
            purpose="route",
            max_tokens=4000,
            system=("Sen CAFER AI OFFICE koordinatörüsün. Kullanıcı isteğini analiz et ve uygun aktif ajan(lar)ı seç. "
                    f"En fazla {max_assignments} atama yap; çoğu görev için tek ajan yeterlidir. Her ajana Türkçe, "
                    "net ve kendi uzmanlığına özel bir talimat yaz. Gerekçeyi kısa yaz."),
            messages=[{"role": "user", "content": f"Departmanlar ve aktif ajanlar:\n{catalog}\n\nKullanıcı isteği:\n{request}"}],
            output_config={"format": {"type": "json_schema", "schema": schema}},
        )
        text = next((b.text for b in resp.content if b.type == "text"), "{}")
        try:
            data = json.loads(text)
        except json.JSONDecodeError as e:
            raise ProviderError("Koordinatör yönlendirme çıktısı çözümlenemedi.") from e
        by_agent = {a.id: d.id for d in departments for a in d.active_agents}
        assignments = []
        for item in data.get("assignments", [])[:max_assignments]:
            aid = item.get("agent_id")
            if aid in by_agent:  # yalnızca aktif ve var olan ajanlar
                assignments.append(Assignment(by_agent[aid], aid, item.get("instruction") or request))
        return RoutingDecision(assignments, data.get("reasoning", ""))

    # ---------- ajan turu ----------
    def run_agent_turn(self, system: str, messages: list[dict[str, Any]], tools: list[ToolSpec], agent: AgentInfo,
                       task_id: int) -> ProviderReply:
        api_tools: list[dict[str, Any]] = []
        for t in tools:
            if t.provider_side:
                if t.name == "web_search":
                    api_tools.append({"type": "web_search_20260209", "name": "web_search", "max_uses": 5})
            else:
                api_tools.append(t.to_anthropic())
        kwargs: dict[str, Any] = {"purpose": "agent", "system": system, "messages": messages}
        if api_tools:
            kwargs["tools"] = api_tools
        resp = self._create(**kwargs)
        return ProviderReply(self._blocks(resp), resp.stop_reason or "end_turn", self._usage(resp))

    # ---------- birleştirme ----------
    def synthesize(self, request: str, results: list[SubResult]) -> str:
        parts = "\n\n".join(
            f"### {r.agent_name} ({r.agent_role}, {r.department_name}) — durum: {r.status}\n{r.output}" for r in results
        )
        resp = self._create(
            purpose="synthesis",
            system=("Sen CAFER AI OFFICE koordinatörüsün. Ajan çıktılarını kontrol et, çelişkileri ve eksikleri belirt, "
                    "tek bir anlaşılır Türkçe rapor hâlinde birleştir. Ajanların yapmadığı bir işlemi yapılmış gibi "
                    "gösterme; başarısız alt görevleri açıkça yaz. Başlık: '# Koordinatör Raporu'."),
            messages=[{"role": "user", "content": f"Kullanıcı isteği:\n{request}\n\nAjan çıktıları:\n{parts}"}],
        )
        return "\n".join(b.text for b in resp.content if b.type == "text").strip()

    # ---------- bağlantı testi ----------
    def test_connection(self) -> dict[str, Any]:
        """Çok küçük bir istekle anahtar, kredi ve model erişimini doğrular."""
        resp = self._create(
            purpose="test",
            max_tokens=256,
            output_config={"effort": "low"},
            messages=[{"role": "user", "content": "Bağlantı testi. Yalnızca 'Tamam' yaz."}],
        )
        text = "\n".join(b.text for b in resp.content if b.type == "text").strip()
        return {"model": getattr(resp, "model", self.model), "reply": text[:200], "usage": self._usage(resp)}
