"""Demo (mock) sağlayıcı.

API anahtarı olmadan uçtan uca görev akışını test etmek için kural tabanlı, deterministik bir
sağlayıcıdır. Gerçek bir dil modeli DEĞİLDİR: internet araştırması yapmaz, ürettiği metinler
şablondur ve her çıktıda bu durum açıkça belirtilir. Araç çağrıları (hesap makinesi, dosya
listeleme vb.) ise GERÇEKTEN çalıştırılır ve sonuçları rapora olduğu gibi yansıtılır.
"""
from __future__ import annotations

import re
from typing import Any

from ..text import normalize
from ..tools.registry import ToolSpec
from .base import (AgentInfo, Assignment, DepartmentInfo, LLMProvider, ProviderReply, RoutingDecision,
                   SubResult)

DEMO_NOTE = ("> ⚠️ **DEMO MODU:** Bu metin gerçek bir yapay zekâ modeli tarafından değil, kural tabanlı demo "
             "sağlayıcı tarafından şablonla üretilmiştir. İnternet araştırması yapılmamıştır. "
             "Gerçek sonuçlar için Ayarlar'dan Claude sağlayıcısını etkinleştirin.")

_EXPR = re.compile(r"(?<![\w.])(\d+(?:[.,]\d+)?(?:\s*[-+*/x×]\s*\d+(?:[.,]\d+)?)+)")
_WRITE_HINTS = ["dosyaya yaz", "dosyaya kaydet", "kaydet", "dosya olustur", "dosya olarak", "md dosyasi",
                "taslagi yaz", "diske yaz"]
_LIST_HINTS = ["dosya", "klasor", "calisma alani", "workspace", "dosyalari"]
_TIME_HINTS = ["bugun", "yarin", "gunluk", "hafta", "takvim", "saat", "tarih", "plan"]
_MEMORY_HINTS = ["onceki", "gecen", "hatirla", "daha once", "ilerleme"]


def _score(text: str, keywords: list[str]) -> tuple[int, list[str]]:
    hits = [k for k in keywords if normalize(k) in text]
    return len(hits), hits


class MockProvider(LLMProvider):
    name = "mock"
    is_demo = True

    def __init__(self, step_delay: float = 1.2):
        self.step_delay = step_delay

    # ---------- yönlendirme ----------
    def route(self, request: str, departments: list[DepartmentInfo], max_assignments: int) -> RoutingDecision:
        text = normalize(request)
        scored = []
        for d in departments:
            if not d.active_agents:
                continue
            s, hits = _score(text, d.keywords)
            agent_bonus = []
            for a in d.active_agents:
                s2, h2 = _score(text, a.keywords)
                s += s2
                agent_bonus += h2
            scored.append((s, d, sorted(set(hits + agent_bonus))))
        scored.sort(key=lambda x: -x[0])
        if not scored:
            return RoutingDecision([], "Aktif ajan bulunamadı.")
        top = scored[0][0]
        if top == 0:
            d = next((x[1] for x in scored if x[1].id == "beyin"), scored[0][1])
            return RoutingDecision(
                [Assignment(d.id, d.active_agents[0].id, request)],
                f"Belirgin bir anahtar kelime bulunamadı; genel değerlendirme için {d.name} departmanına yönlendirildi.",
            )
        chosen = [x for x in scored if x[0] > 0 and x[0] >= max(2, top * 0.6)] or [scored[0]]
        chosen = chosen[:max_assignments]
        assignments, reasons = [], []
        for s, d, hits in chosen:
            agent = max(d.active_agents, key=lambda a: _score(text, a.keywords)[0])
            assignments.append(Assignment(d.id, agent.id, f"{agent.role} bakış açısıyla ele al: {request}"))
            reasons.append(f"{d.name} (eşleşen: {', '.join(hits[:5])}; puan {s}) → {agent.name}, {agent.role}")
        mode = "Çoklu departman görevi" if len(assignments) > 1 else "Tek departman görevi"
        return RoutingDecision(assignments, f"{mode}. " + " | ".join(reasons))

    # ---------- ajan turu ----------
    def run_agent_turn(self, system: str, messages: list[dict[str, Any]], tools: list[ToolSpec], agent: AgentInfo,
                       task_id: int) -> ProviderReply:
        request = _first_user_text(messages)
        text = normalize(request)
        available = {t.name for t in tools if not t.provider_side}
        tool_results = _collect_tool_results(messages)
        assistant_turns = sum(1 for m in messages if m["role"] == "assistant")

        if assistant_turns == 0:
            calls: list[dict[str, Any]] = []

            def call(name: str, args: dict[str, Any]) -> None:
                if name in available:
                    calls.append({"type": "tool_use", "id": f"mock_{task_id}_{len(calls) + 1}", "name": name,
                                  "input": args})

            m = _EXPR.search(request)
            if m:
                call("calculator", {"expression": m.group(1).replace("×", "*").replace("x", "*")})
            if any(h in text for h in _TIME_HINTS):
                call("get_current_datetime", {"timezone": "Europe/Istanbul"})
            if any(h in text for h in _MEMORY_HINTS):
                call("search_memory", {"query": request[:120]})
            if any(h in text for h in _LIST_HINTS):
                call("list_workspace_files", {"path": "."})
            if any(h in text for h in _WRITE_HINTS) and "write_workspace_file" in available:
                call("write_workspace_file", {
                    "path": f"cafer-ciktilar/gorev-{task_id}-{agent.id}.md",
                    "content": _draft(agent, request, {}) + "\n",
                })
            if calls:
                intro = {"type": "text", "text": f"{agent.name}: Görevi inceliyorum, önce gerekli araçları kullanacağım."}
                return ProviderReply([intro, *calls], "tool_use", {"mock": True})

        body = _draft(agent, request, tool_results)
        return ProviderReply([{"type": "text", "text": body}], "end_turn", {"mock": True})

    # ---------- birleştirme ----------
    def synthesize(self, request: str, results: list[SubResult]) -> str:
        ok = [r for r in results if r.status == "COMPLETED"]
        lines = ["# Koordinatör Raporu", "", f"**İstek:** {request}", "",
                 f"**Katılan ajanlar:** {', '.join(f'{r.agent_name} ({r.agent_role}, {r.department_name})' for r in results)}",
                 "", "## Kontrol", f"- {len(ok)}/{len(results)} alt görev başarıyla tamamlandı."]
        for r in results:
            if r.status != "COMPLETED":
                lines.append(f"- ❗ {r.agent_name}: {r.status} — {r.output[:200]}")
        lines += ["- Araç çağrılarının sonuçları her ajan bölümünde ham hâliyle gösterilmiştir.", ""]
        for r in results:
            lines += [f"## {r.department_name} — {r.agent_name}", "", _strip_note(r.output), ""]
        lines += ["## Sonraki adımlar",
                  "- Raporu gözden geçirip gerekli gördüğünüz maddeyi yeni bir görev olarak verin.",
                  "", DEMO_NOTE]
        return "\n".join(lines)


# ---------- yardımcılar ----------

def _first_user_text(messages: list[dict[str, Any]]) -> str:
    for m in messages:
        if m["role"] == "user":
            c = m["content"]
            if isinstance(c, str):
                return c
            return " ".join(b.get("text", "") for b in c if b.get("type") == "text")
    return ""


def _collect_tool_results(messages: list[dict[str, Any]]) -> dict[str, tuple[str, str, bool]]:
    """tool_use_id → (araç adı, sonuç, hata mı)"""
    names: dict[str, str] = {}
    out: dict[str, tuple[str, str, bool]] = {}
    for m in messages:
        if isinstance(m["content"], list):
            for b in m["content"]:
                if b.get("type") == "tool_use":
                    names[b["id"]] = b["name"]
                elif b.get("type") == "tool_result":
                    content = b.get("content", "")
                    if isinstance(content, list):
                        content = " ".join(x.get("text", "") for x in content)
                    out[b["tool_use_id"]] = (names.get(b["tool_use_id"], "?"), str(content), bool(b.get("is_error")))
    return out


def _strip_note(text: str) -> str:
    return text.replace(DEMO_NOTE, "").strip()


def _title(request: str) -> str:
    m = re.search(r"Görev başlığı:\s*(.+)", request)
    first = m.group(1) if m else request.strip().split("\n")[0]
    return first[:90] + ("…" if len(first) > 90 else "")


_TEMPLATES: dict[str, list[str]] = {
    "beyin": [
        "## Durum özeti\n- Talep: **{t}**\n- Amaç netleştirilmeli: başarı ölçütü, süre ve kaynak sınırı belirlenmeli.",
        "## Stratejik seçenekler\n1. **Hızlı başlangıç:** Küçük bir pilot ile 2 haftada ilk sonucu almak.\n"
        "2. **Kademeli büyüme:** Önce altyapı, sonra ölçekleme.\n3. **Odaklı niş:** Tek bir hedef kitleye yoğunlaşmak.",
        "## Önerilen adımlar\n- [ ] Hedefi tek cümleyle yazın\n- [ ] 3 başarı ölçütü belirleyin\n"
        "- [ ] İlk haftanın görevlerini Görev Merkezi'ne ekleyin",
    ],
    "arastirma": [
        "## Araştırma planı\n- Konu: **{t}**\n- Bakılacak kaynak türleri: resmî siteler, sektör raporları, akademik yayınlar.",
        "## Bulgular\n- ⚠️ Demo modunda gerçek internet araması yapılamaz; bu bölümde doğrulanmış bulgu **yoktur**.",
        "## Doğrulama durumu\n- Tüm iddialar: **doğrulanmadı** (kaynak taranmadı).",
    ],
    "finans": [
        "## Finansal çerçeve\n- Konu: **{t}**\n- Önerilen dağılım (50/30/20 kuralı): ihtiyaçlar %50, istekler %30, birikim %20.",
        "## Kontrol listesi\n- [ ] Sabit giderleri listeleyin\n- [ ] Abonelikleri gözden geçirin\n"
        "- [ ] Acil durum fonu hedefi belirleyin (3-6 aylık gider)",
        "_Not: Bu içerik yatırım tavsiyesi değildir._",
    ],
    "ogrenme": [
        "## Öğrenme hedefi\n- Konu: **{t}**",
        "## 4 haftalık plan\n| Hafta | Odak | Çıktı |\n|---|---|---|\n| 1 | Temeller | Kısa özet notları |\n"
        "| 2 | Uygulama | 3 alıştırma |\n| 3 | Derinleşme | Mini proje |\n| 4 | Tekrar + sınav | Deneme testi |",
        "## Kontrol noktaları\n- Her hafta sonunda 10 soruluk öz değerlendirme.",
    ],
    "yasam": [
        "## Plan\n- Konu: **{t}**",
        "## Zaman blokları\n| Saat | Etkinlik |\n|---|---|\n| 08:00 | Güne hazırlık, öncelik belirleme |\n"
        "| 09:00-12:00 | Derin çalışma bloğu |\n| 12:00 | Öğle arası + kısa yürüyüş |\n"
        "| 13:00-17:00 | Toplantılar ve operasyon |\n| 19:00 | Kişisel zaman |",
        "## Hatırlatmalar\n- Su içmeyi ve kısa molaları unutmayın.",
    ],
    "teknoloji": [
        "## Teknik değerlendirme\n- Konu: **{t}**",
        "## Önerilen yaklaşım\n1. Gereksinimleri maddeleyin\n2. Küçük, test edilebilir parçalara bölün\n"
        "3. Her parça için kabul ölçütü yazın",
        "## Örnek iskelet\n```text\nproje/\n  src/\n  tests/\n  README.md\n```",
    ],
}


def _draft(agent: AgentInfo, request: str, tool_results: dict[str, tuple[str, str, bool]]) -> str:
    t = _title(request)
    parts = [f"### {agent.name} — {agent.role}"]
    parts += [p.format(t=t) for p in _TEMPLATES.get(agent.department_id, _TEMPLATES["beyin"])]
    if tool_results:
        parts.append("## Araç sonuçları (gerçek çalıştırma)")
        for _id, (name, result, is_err) in tool_results.items():
            flag = "❌" if is_err else "✅"
            short = result if len(result) < 600 else result[:600] + "…"
            parts.append(f"- {flag} `{name}`:\n\n```text\n{short}\n```")
    parts.append(DEMO_NOTE)
    return "\n\n".join(parts)
