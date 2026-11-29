from app.agents.coordinator import Coordinator
from app.models import Agent, Memory, Task, TaskStatus
from app.providers.base import LLMProvider, ProviderReply, RoutingDecision, Assignment
from app.providers.mock import MockProvider


def test_end_to_end_demo_task(client, db):
    r = client.post("/api/tasks", json={"title": "Aylık bütçe planı hazırla",
                                        "description": "Maaş 40000, kira 12000. 40000-12000 kalan nedir?"})
    assert r.status_code == 201
    t = client.get(f"/api/tasks/{r.json()['id']}").json()
    assert t["status"] == "COMPLETED"
    assert t["department_id"] == "finans" and t["agent_id"] == "butce-yoneticisi"
    assert t["routing"]["reasoning"]
    assert "Koordinatör Raporu" in t["output"]
    assert "DEMO MODU" in t["output"]  # sahte çıktı açıkça etiketlenir
    calc = [c for c in t["tool_calls"] if c["tool_name"] == "calculator"]
    assert calc and calc[0]["status"] == "executed" and "28000" in calc[0]["result"]
    events = [log["event"] for log in t["logs"]]
    for e in ["created", "received", "routed", "assigned", "started", "review", "completed"]:
        assert e in events
    assert t["subtasks"][0]["status"] == "COMPLETED"
    assert t["llm_calls"] >= 2
    agent = client.get("/api/agents/butce-yoneticisi").json()
    assert agent["status"] == "IDLE"
    assert agent["stats"]["completed"] == 1
    scopes = {m.scope for m in db.query(Memory).all()}
    assert scopes == {"shared", "department", "agent"}


def test_multi_department_routing():
    from app.providers.base import AgentInfo, DepartmentInfo
    from app.agents.org import AGENTS, DEPARTMENTS

    infos = []
    for d in DEPARTMENTS:
        act = [AgentInfo(a["id"], a["name"], a["role"], d["id"], d["name"], a["keywords"])
               for a in AGENTS if a["department_id"] == d["id"] and a["is_active"]]
        infos.append(DepartmentInfo(d["id"], d["name"], d["description"], d["keywords"], act))
    p = MockProvider(0)
    dec = p.route("Yatırım bütçesi ve strateji planı hazırla, harcama hedefleri belirle", infos, 3)
    ids = [a.department_id for a in dec.assignments]
    assert {"finans", "beyin"} <= set(ids)
    assert p.route("Merhaba", infos, 3).assignments[0].department_id == "beyin"
    assert len(p.route("seyahat tatil otel bütçe para kod yazılım strateji plan", infos, 2).assignments) <= 2


def test_explicit_department_selection(client):
    r = client.post("/api/tasks", json={"title": "Bir şey yap", "department_id": "teknoloji"})
    t = client.get(f"/api/tasks/{r.json()['id']}").json()
    assert t["subtasks"][0]["agent_id"] == "yazilim-gelistirici"


def test_approval_approve_writes_file(client, workspace):
    r = client.post("/api/tasks", json={"title": "Kısa bir README taslağı yaz ve dosyaya kaydet",
                                        "agent_id": "yazilim-gelistirici"})
    tid = r.json()["id"]
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "AWAITING_APPROVAL"
    assert client.get("/api/agents/yazilim-gelistirici").json()["status"] == "AWAITING_APPROVAL"
    assert not list(workspace.rglob("*.md"))  # onay öncesi dosya YOK
    ap = client.get("/api/approvals").json()[0]
    assert ap["root_task_id"] == tid and ap["action_type"] == "write_workspace_file"
    assert client.post(f"/api/approvals/{ap['id']}/approve").json()["status"] == "APPROVED"
    t = client.get(f"/api/tasks/{tid}").json()
    assert t["status"] == "COMPLETED"
    files = list(workspace.rglob("*.md"))
    assert len(files) == 1 and "DEMO MODU" in files[0].read_text(encoding="utf-8")
    assert client.post(f"/api/approvals/{ap['id']}/approve").status_code == 409  # iki kez karar verilemez
    assert client.get("/api/agents/yazilim-gelistirici").json()["status"] == "IDLE"


def test_approval_reject_does_not_write(client, workspace):
    r = client.post("/api/tasks", json={"title": "Not dosyası oluştur ve kaydet", "agent_id": "yazilim-gelistirici"})
    ap = client.get("/api/approvals").json()[0]
    client.post(f"/api/approvals/{ap['id']}/reject", json={"note": "gerek yok"})
    t = client.get(f"/api/tasks/{r.json()['id']}").json()
    assert t["status"] == "COMPLETED"
    write = [c for c in t["tool_calls"] if c["tool_name"] == "write_workspace_file"][0]
    assert write["status"] == "rejected"
    assert not list(workspace.rglob("*.md"))


def test_cancel_awaiting_task(client):
    r = client.post("/api/tasks", json={"title": "Kod yaz ve dosyaya kaydet", "agent_id": "yazilim-gelistirici"})
    tid = r.json()["id"]
    assert client.post(f"/api/tasks/{tid}/cancel").json()["status"] == "FAILED"
    assert client.get("/api/approvals").json() == []
    assert client.get("/api/agents/yazilim-gelistirici").json()["status"] == "IDLE"


# ---------- güvenlik sınırları (sahte sağlayıcılarla) ----------

class ScriptedProvider(LLMProvider):
    name = "scripted"
    is_demo = True

    def __init__(self, agent_id, tool_name="calculator", tool_input=None, loop=False):
        self.agent_id, self.tool_name, self.tool_input, self.loop = agent_id, tool_name, tool_input or {}, loop

    def route(self, request, departments, max_assignments):
        dept = next(d.id for d in departments for a in d.active_agents if a.id == self.agent_id)
        return RoutingDecision([Assignment(dept, self.agent_id, request)], "test")

    def run_agent_turn(self, system, messages, tools, agent, task_id):
        turns = sum(1 for m in messages if m["role"] == "assistant")
        if self.loop or turns == 0:
            return ProviderReply([{"type": "tool_use", "id": f"tu{turns}", "name": self.tool_name,
                                   "input": self.tool_input}], "tool_use")
        return ProviderReply([{"type": "text", "text": "bitti"}], "end_turn")

    def synthesize(self, request, results):
        return "rapor"


def _new_root(db, title="test", depth=0):
    t = Task(title=title, status=TaskStatus.PENDING.value, depth=depth)
    db.add(t)
    db.commit()
    return t


def test_tool_not_in_allowlist_is_blocked(db, workspace):
    (workspace / "onemli.txt").write_text("veri")
    root = _new_root(db)
    Coordinator(db, ScriptedProvider("strateji-danismani", "delete_workspace_file", {"path": "onemli.txt"})).process(root.id)
    db.expire_all()
    sub = db.query(Task).filter(Task.parent_id == root.id).one()
    assert sub.status == "COMPLETED"
    from app.models import ToolCall
    call = db.query(ToolCall).filter(ToolCall.task_id == sub.id).one()
    assert call.status == "blocked"
    assert (workspace / "onemli.txt").exists()


def test_unknown_tool_is_blocked(db):
    root = _new_root(db)
    Coordinator(db, ScriptedProvider("strateji-danismani", "run_shell", {"cmd": "rm -rf /"})).process(root.id)
    from app.models import ToolCall
    assert db.query(ToolCall).one().status == "blocked"


def test_tool_step_limit_fails_task(db, limits):
    limits.max_tool_steps_per_agent = 3
    root = _new_root(db)
    Coordinator(db, ScriptedProvider("butce-yoneticisi", "calculator", {"expression": "1+1"}, loop=True)).process(root.id)
    db.expire_all()
    root = db.get(Task, root.id)
    sub = db.query(Task).filter(Task.parent_id == root.id).one()
    assert sub.status == "FAILED" and "3 araç adımında" in sub.error
    assert root.status == "FAILED"
    assert db.get(Agent, "butce-yoneticisi").status == "ERROR"


def test_llm_budget_limit(db, limits):
    limits.max_llm_calls_per_task = 2
    limits.max_tool_steps_per_agent = 10
    root = _new_root(db)
    Coordinator(db, ScriptedProvider("butce-yoneticisi", "calculator", {"expression": "2*2"}, loop=True)).process(root.id)
    db.expire_all()
    sub = db.query(Task).filter(Task.parent_id == root.id).one()
    assert sub.status == "FAILED" and "bütçesi" in sub.error
    assert db.get(Task, root.id).llm_calls <= 2


def test_max_depth_prevents_delegation(db, limits):
    limits.max_task_depth = 2
    root = _new_root(db, depth=2)
    Coordinator(db, MockProvider(0)).process(root.id)
    db.expire_all()
    root = db.get(Task, root.id)
    assert root.status == "FAILED" and "derinliği" in root.error
    assert db.query(Task).filter(Task.parent_id == root.id).count() == 0
