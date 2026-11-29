import json
from types import SimpleNamespace

import pytest

from app.providers.anthropic_provider import FALLBACK_BETA, AnthropicProvider
from app.providers.base import AgentInfo, DepartmentInfo, ProviderError
from app.services.memory import add_memory, search_memories
from app.tools.registry import TOOLS, ToolError, resolve_in_workspace, safe_eval, tools_for_agent


def test_workspace_escape_is_blocked(workspace):
    assert resolve_in_workspace("alt/dosya.txt").is_relative_to(workspace.resolve())
    for bad in ["../disari.txt", "../../etc/passwd", "/etc/passwd", "alt/../../x"]:
        with pytest.raises(ToolError):
            resolve_in_workspace(bad)


def test_symlink_escape_is_blocked(workspace, tmp_path):
    outside = tmp_path / "gizli"
    outside.mkdir()
    (workspace / "link").symlink_to(outside)
    with pytest.raises(ToolError):
        resolve_in_workspace("link/a.txt")


def test_calculator_is_safe():
    assert safe_eval("12500*0.2 + 300") == 2800
    for bad in ["__import__('os').system('ls')", "open('x')", "a+b", "9**9999"]:
        with pytest.raises((ToolError, SyntaxError)):
            safe_eval(bad)


def test_write_requires_approval_flag():
    assert TOOLS["write_workspace_file"].requires_approval
    assert TOOLS["delete_workspace_file"].requires_approval
    assert TOOLS["send_email"].requires_approval
    assert not any(n in TOOLS for n in ["bash", "shell", "run_command"])


def test_memory_scopes_are_isolated(db):
    add_memory(db, "shared", None, "ortak bilgi kahve")
    add_memory(db, "department", "teknoloji", "teknoloji gizli kahve")
    add_memory(db, "agent", "veri-analisti", "irem notu kahve")
    add_memory(db, "department", "finans", "finans notu kahve")
    seen = {m.content for m in search_memories(db, "butce-yoneticisi", "finans", "kahve")}
    assert seen == {"ortak bilgi kahve", "finans notu kahve"}


# ---------- Anthropic sağlayıcısı (sahte istemci, ağ yok) ----------

class _Block(SimpleNamespace):
    def model_dump(self, **_):
        return {k: v for k, v in self.__dict__.items()}


class FakeClient:
    def __init__(self, responses):
        self.calls = []
        self._responses = list(responses)
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        return self._responses.pop(0)


def _resp(blocks, stop="end_turn"):
    return SimpleNamespace(content=blocks, stop_reason=stop, usage=SimpleNamespace(input_tokens=10, output_tokens=5),
                           model="claude-opus-5-5", stop_details=None)


AGENT = AgentInfo("internet-arastirmacisi", "Mert", "İnternet Araştırmacısı", "arastirma", "Araştırma", [])


def test_anthropic_agent_turn_request_shape():
    client = FakeClient([_resp([_Block(type="text", text="merhaba")])])
    p = AnthropicProvider("claude-opus-5-5", effort="medium", enable_fallback=True, client=client)
    tools = tools_for_agent(["calculator", "web_search"])
    reply = p.run_agent_turn("sys", [{"role": "user", "content": "x"}], tools, AGENT, 1)
    call = client.calls[0]
    assert reply.text == "merhaba"
    assert call["model"] == "claude-opus-5-5"
    assert call["output_config"] == {"effort": "medium"}
    assert call["betas"] == [FALLBACK_BETA] and call["fallbacks"] == "default"
    names = [t.get("name") for t in call["tools"]]
    assert "calculator" in names
    assert {"type": "web_search_20260209", "name": "web_search", "max_uses": 5} in call["tools"]
    assert "thinking" not in call  # Opus 5.5'te uyarlanabilir düşünme varsayılan


def test_anthropic_route_filters_unknown_agents():
    data = {"reasoning": "finans işi", "assignments": [
        {"department_id": "finans", "agent_id": "butce-yoneticisi", "instruction": "bütçe yap"},
        {"department_id": "finans", "agent_id": "uydurma-ajan", "instruction": "x"}]}
    client = FakeClient([_resp([_Block(type="text", text=json.dumps(data))])])
    p = AnthropicProvider("claude-opus-5-5", client=client, enable_fallback=False)
    depts = [DepartmentInfo("finans", "Finans", "", [], [AgentInfo("butce-yoneticisi", "Zeynep", "Bütçe", "finans",
                                                                    "Finans", [])])]
    dec = p.route("bütçe", depts, 3)
    assert [a.agent_id for a in dec.assignments] == ["butce-yoneticisi"]
    schema = client.calls[0]["output_config"]["format"]["schema"]
    assert schema["properties"]["assignments"]["items"]["properties"]["agent_id"]["enum"] == ["butce-yoneticisi"]
    assert "betas" not in client.calls[0]


def test_anthropic_refusal_raises():
    r = _resp([], stop="refusal")
    r.stop_details = SimpleNamespace(category="cyber")
    p = AnthropicProvider("claude-opus-5-5", client=FakeClient([r]))
    with pytest.raises(ProviderError, match="cyber"):
        p.synthesize("x", [])
