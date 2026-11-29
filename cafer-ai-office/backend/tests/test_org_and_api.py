from app.models import Agent, Department


def test_seed_creates_organization(db):
    depts = db.query(Department).all()
    agents = db.query(Agent).all()
    assert len(depts) == 6
    assert len(agents) == 20
    active = [a for a in agents if a.is_active]
    assert len(active) == 6
    assert {a.department_id for a in active} == {d.id for d in depts}  # her departmandan bir aktif ajan
    assert all(a.status == "OFFLINE" for a in agents if not a.is_active)
    assert all(a.status == "IDLE" for a in active)


def test_office_and_department_endpoints(client):
    office = client.get("/api/office").json()
    assert len(office["departments"]) == 6
    assert sum(len(d["agents"]) for d in office["departments"]) == 20
    d = client.get("/api/departments/finans").json()
    assert d["name"] == "Finans" and len(d["agents"]) == 3
    assert len(client.get("/api/departments/yasam").json()["agents"]) == 4
    assert client.get("/api/departments/yok").status_code == 404


def test_agent_profile_contains_config(client):
    a = client.get("/api/agents/yazilim-gelistirici").json()
    assert a["status_label"] == "BOŞTA"
    assert "write_workspace_file" in a["allowed_tools"]
    assert any(t["name"] == "write_workspace_file" and t["requires_approval"] for t in a["tools"])
    assert a["permissions"]["can_delegate"] is False
    assert "Yazılım Geliştirici" in a["system_prompt"]


def test_activate_agent_and_validate_tools(client):
    r = client.patch("/api/agents/fikir-uretici", json={"is_active": True})
    assert r.status_code == 200 and r.json()["status"] == "IDLE"
    r = client.patch("/api/agents/fikir-uretici", json={"allowed_tools": ["rm_rf"]})
    assert r.status_code == 400


def test_inactive_agent_cannot_receive_task(client):
    r = client.post("/api/tasks", json={"title": "Fikir üret lütfen", "agent_id": "fikir-uretici"})
    assert r.status_code == 400


def test_dashboard_counts(client):
    client.post("/api/tasks", json={"title": "Haftalık çalışma planı hazırla", "description": "ders"})
    d = client.get("/api/dashboard").json()
    assert d["total_agents"] == 20 and d["active_agents"] == 6
    assert d["completed_tasks"] == 1
    assert len(d["activity"]) > 0


def test_settings_never_expose_secret(client, monkeypatch):
    r = client.put("/api/settings", json={"ai_provider": "anthropic"})
    assert r.status_code == 400  # anahtar yokken geçiş yapılamaz
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-gizli-deger-123")
    s = client.get("/api/settings")
    assert s.json()["api_key_configured"] is True
    assert "sk-ant-gizli-deger-123" not in s.text
    r = client.put("/api/settings", json={"anthropic_model": "gpt-4"})
    assert r.status_code == 400
    r = client.put("/api/settings", json={"anthropic_effort": "high", "demo_step_delay": 0})
    assert r.json()["anthropic_effort"] == "high"


def test_automation_run_now_and_history(client):
    autos = client.get("/api/automations").json()
    assert len(autos) == 3
    assert autos[0]["next_run_at"] is not None
    run = client.post(f"/api/automations/{autos[0]['id']}/run").json()
    assert run["triggered_by"] == "manual" and run["task_status"] == "COMPLETED"
    task = client.get(f"/api/tasks/{run['task_id']}").json()
    assert task["source"] == "automation"
    assert task["subtasks"][0]["agent_id"] == "gunluk-asistan"  # otomasyonun departmanı
    hist = client.get("/api/automations-history").json()
    assert hist[0]["automation_name"] == autos[0]["name"]


def test_create_weekly_automation(client):
    r = client.post("/api/automations", json={"name": "Test", "schedule_type": "weekly", "hour": 7, "minute": 15,
                                              "task_title": "Haftalık özet", "department_id": "arastirma"})
    assert r.status_code == 201 and r.json()["day_of_week"] == 0
    aid = r.json()["id"]
    assert client.patch(f"/api/automations/{aid}", json={"enabled": False}).json()["next_run_at"] is None
    assert client.delete(f"/api/automations/{aid}").status_code == 204


def test_export_task_markdown(client):
    tid = client.post("/api/tasks", json={"title": "Bütçe planı hazırla", "description": "100-40 kalan?"}).json()["id"]
    r = client.get(f"/api/tasks/{tid}/export.md")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/markdown")
    assert f'gorev-{tid}.md' in r.headers["content-disposition"]
    body = r.text
    assert f"# Görev #{tid}: Bütçe planı hazırla" in body
    assert "## Sonuç" in body and "Koordinatör Raporu" in body
    assert "`calculator`" in body and "100-40 = 60" in body
    assert client.get("/api/tasks/99999/export.md").status_code == 404


def test_costs_endpoint_in_demo_mode(client):
    c = client.get("/api/costs").json()
    assert c["total_usd"] == 0 and c["provider"] == "mock"
    assert len(c["daily"]) == 30 and c["budget"]["daily_exceeded"] is False


def test_department_daily_series(client):
    client.post("/api/tasks", json={"title": "Bütçe planı", "department_id": "finans"})
    d = client.get("/api/departments/finans").json()
    assert len(d["daily"]) == 14
    assert d["daily"][-1]["completed"] == 1 and d["daily"][-1]["failed"] == 0
