"""Claude modunun uçtan uca testleri — gerçek API yerine yanıt biçimini taklit eden sahte istemci.

Akış gerçek uygulamadaki gibidir: API'den görev oluşturulur → sağlayıcı fabrikası AnthropicProvider kurar →
koordinatör yönlendirir → ajan araç kullanır → onay → birleştirme. Ağ erişimi yoktur.
"""
import json
from types import SimpleNamespace

import anthropic
import httpx2
import pytest

from app.models import LlmUsage
from app.providers.anthropic_provider import FALLBACK_BETA


class Block(SimpleNamespace):
    def model_dump(self, **_):
        return {k: v for k, v in self.__dict__.items() if v is not None}


def text(t):
    return Block(type="text", text=t)


def tool(id_, name, inp):
    return Block(type="tool_use", id=id_, name=name, input=inp)


def thinking():
    return Block(type="thinking", thinking="", signature="imza-123")


def resp(blocks, stop="end_turn", inp=1000, out=200, model="claude-sonnet-5-5", cache_read=0, searches=0):
    usage = SimpleNamespace(input_tokens=inp, output_tokens=out, cache_read_input_tokens=cache_read,
                            cache_creation_input_tokens=0,
                            server_tool_use=SimpleNamespace(web_search_requests=searches) if searches else None)
    return SimpleNamespace(content=blocks, stop_reason=stop, usage=usage, model=model, stop_details=None)


def route_resp(agent_id, dept_id, instruction="Görevi yap"):
    data = {"reasoning": f"{dept_id} işi", "assignments": [
        {"department_id": dept_id, "agent_id": agent_id, "instruction": instruction}]}
    return resp([text(json.dumps(data))], inp=1500, out=150)


class FakeClient:
    def __init__(self, responses):
        self.calls = []
        self.responses = list(responses)
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        # isteğin o anki halini sakla (liste sonradan değişebilir)
        self.calls.append(json.loads(json.dumps(kwargs, default=str)))
        r = self.responses.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


@pytest.fixture()
def claude(client, monkeypatch):
    """Claude modunu sahte istemciyle etkinleştirir; kuyruğa yanıt eklemek için fonksiyon döndürür."""
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-test-sahte")
    fake = FakeClient([])
    monkeypatch.setattr(anthropic, "Anthropic", lambda *a, **k: fake)
    r = client.put("/api/settings", json={"ai_provider": "anthropic", "anthropic_model": "claude-sonnet-5-5"})
    assert r.status_code == 200
    return fake


def test_full_claude_flow_with_tool_use(client, claude, db):
    claude.responses += [
        route_resp("butce-yoneticisi", "finans", "Kalan parayı hesapla"),
        resp([thinking(), text("Hesaplıyorum."), tool("toolu_1", "calculator", {"expression": "45000-15000"})],
             stop="tool_use", inp=2000, out=300),
        resp([text("Kalan: 30.000 TL. Önerim: %20 birikim.")], inp=2500, out=400),
        resp([text("# Koordinatör Raporu\nKalan 30.000 TL.")], inp=3000, out=500),
    ]
    tid = client.post("/api/tasks", json={"title": "Bütçe planı", "description": "Maaş 45000, kira 15000"}).json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "COMPLETED", t["error"]
    assert t["provider"] == "anthropic"
    assert t["output"].startswith("# Koordinatör Raporu")
    assert t["routing"]["assignments"][0]["instruction"] == "Kalan parayı hesapla"
    calc = [c for c in t["tool_calls"] if c["tool_name"] == "calculator"][0]
    assert calc["status"] == "executed" and calc["result"] == "45000-15000 = 30000"

    # istek biçimi: beta + fallback, effort, yapılandırılmış yönlendirme
    route_call, turn1, turn2, synth = claude.calls
    assert route_call["betas"] == [FALLBACK_BETA] and route_call["fallbacks"] == "default"
    assert route_call["model"] == "claude-sonnet-5-5"
    assert route_call["output_config"]["format"]["type"] == "json_schema"
    assert turn1["output_config"] == {"effort": "medium"}
    assert any(x["name"] == "calculator" for x in turn1["tools"])
    assert "write_workspace_file" not in [x["name"] for x in turn1["tools"]]  # izin listesi dışı gönderilmez
    # ikinci turda: asistan içeriği (düşünme bloğu dahil) aynen geri gönderilir + eşleşen tool_result
    assistant = turn2["messages"][1]
    assert assistant["role"] == "assistant"
    assert assistant["content"][0] == {"type": "thinking", "thinking": "", "signature": "imza-123"}
    tool_result = turn2["messages"][2]["content"][0]
    assert tool_result == {"type": "tool_result", "tool_use_id": "toolu_1", "content": "45000-15000 = 30000"}

    # maliyet: sonnet 5.5 = $2 / $10 per MTok
    cost = t["cost"]
    assert cost["calls"] == 4
    expected = (1500 * 2 + 150 * 10 + 2000 * 2 + 300 * 10 + 2500 * 2 + 400 * 10 + 3000 * 2 + 500 * 10) / 1e6
    assert cost["cost_usd"] == pytest.approx(expected)
    purposes = [r["purpose"] for r in cost["rows"]]
    assert purposes == ["route", "agent", "agent", "synthesis"]
    agent_rows = db.query(LlmUsage).filter(LlmUsage.purpose == "agent").all()
    assert {r.agent_id for r in agent_rows} == {"butce-yoneticisi"}
    assert {r.department_id for r in agent_rows} == {"finans"}

    c = client.get("/api/costs").json()
    assert c["today_usd"] == pytest.approx(expected, abs=1e-4)
    assert c["by_agent"][0]["key"] in ("butce-yoneticisi", None)
    assert client.get("/api/dashboard").json()["cost_month_usd"] == pytest.approx(expected, abs=1e-4)


def test_claude_approval_flow_resumes_conversation(client, claude, workspace):
    claude.responses += [
        route_resp("yazilim-gelistirici", "teknoloji"),
        resp([tool("toolu_w", "write_workspace_file", {"path": "notlar/plan.md", "content": "# Plan"})], stop="tool_use"),
    ]
    tid = client.post("/api/tasks", json={"title": "Plan dosyası yaz"}).json()["id"]
    assert client.get(f"/api/tasks/{tid}").json()["status"] == "AWAITING_APPROVAL"
    assert not (workspace / "notlar" / "plan.md").exists()

    claude.responses += [resp([text("Dosya yazıldı.")]), resp([text("# Koordinatör Raporu\nTamam")])]
    ap = client.get("/api/approvals").json()[0]
    client.post(f"/api/approvals/{ap['id']}/approve")
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "COMPLETED", t["error"]
    assert (workspace / "notlar" / "plan.md").read_text() == "# Plan"
    resumed = claude.calls[2]["messages"]
    assert resumed[-1]["content"][0]["tool_use_id"] == "toolu_w"
    assert "Dosya yazıldı" in resumed[-1]["content"][0]["content"]


def test_claude_refusal_fails_gracefully_and_is_billed(client, claude, db):
    refusal = resp([], stop="refusal", inp=800, out=0)
    refusal.stop_details = SimpleNamespace(category="cyber")
    claude.responses += [route_resp("strateji-danismani", "beyin"), refusal]
    tid = client.post("/api/tasks", json={"title": "Bir şey yap"}).json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "FAILED"
    assert "cyber" in t["subtasks"][0]["error"]
    assert t["cost"]["calls"] == 2  # reddedilen çağrı da kayıtlı
    assert client.get("/api/agents/strateji-danismani").json()["status"] == "ERROR"


def test_pause_turn_is_continued(client, claude):
    claude.responses += [
        route_resp("internet-arastirmacisi", "arastirma"),
        resp([text("Aramaya devam...")], stop="pause_turn", searches=2),
        resp([text("Bulgular: ...")]),
        resp([text("# Koordinatör Raporu")]),
    ]
    tid = client.post("/api/tasks", json={"title": "Pazar araştırması"}).json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "COMPLETED", (t["error"], [s["error"] for s in t["subtasks"]])
    research = claude.calls[1]
    assert {"type": "web_search_20260209", "name": "web_search", "max_uses": 5} in research["tools"]
    # web araması ek ücreti maliyete eklenir
    search_row = [r for r in t["cost"]["rows"] if r["web_search_requests"]][0]
    assert search_row["web_search_requests"] == 2 and search_row["cost_usd"] > 0.02


def test_rate_limit_error_message(client, claude):
    req = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    err = anthropic.RateLimitError("rate limited", response=httpx2.Response(429, request=req), body=None)
    claude.responses += [err]
    tid = client.post("/api/tasks", json={"title": "Bir şey yap"}).json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "FAILED" and "hız sınırı" in t["error"]


def test_budget_limit_blocks_calls_before_sending(client, claude, db):
    db.add(LlmUsage(purpose="agent", provider="anthropic", model="claude-sonnet-5-5", cost_usd=0.50))
    db.commit()
    client.put("/api/settings", json={"daily_budget_usd": 0.40})
    tid = client.post("/api/tasks", json={"title": "Bir şey yap"}).json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "FAILED" and "Günlük harcama limiti" in t["error"]
    assert claude.calls == []  # hiçbir istek gönderilmedi
    b = client.get("/api/costs").json()["budget"]
    assert b["daily_exceeded"] is True and b["today_usd"] == pytest.approx(0.5)
    client.put("/api/settings", json={"daily_budget_usd": 0})  # sınır kaldırılınca çalışır
    claude.responses += [route_resp("strateji-danismani", "beyin"), resp([text("ok")]), resp([text("rapor")])]
    tid = client.post("/api/tasks", json={"title": "Bir şey yap"}).json()["id"]
    assert client.get(f"/api/tasks/{tid}").json()["status"] == "COMPLETED"


def test_connection_endpoint(client, claude):
    claude.responses += [resp([text("Tamam")], inp=20, out=5)]
    r = client.post("/api/settings/test-connection").json()
    assert r["ok"] is True and "Tamam" in r["message"]
    assert claude.calls[0]["output_config"] == {"effort": "low"} and claude.calls[0]["max_tokens"] == 256
    req = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    claude.responses += [anthropic.AuthenticationError("bad key", response=httpx2.Response(401, request=req), body=None)]
    r = client.post("/api/settings/test-connection").json()
    assert r["ok"] is False and "ANTHROPIC_API_KEY geçersiz" in r["message"]


def test_connection_endpoint_without_key(client):
    assert client.post("/api/settings/test-connection").status_code == 400


def test_demo_mode_records_no_cost(client, db):
    tid = client.post("/api/tasks", json={"title": "Haftalık plan hazırla"}).json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "COMPLETED" and t["cost"]["calls"] == 0
    assert db.query(LlmUsage).count() == 0
