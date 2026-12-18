"""Automated tests for Priority 5 LangGraph 6-agent pipeline and Priority 6 human-approved plans."""

import pytest
from app import create_app
from app.extensions import db
from config.settings import Config


class Priority5TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"


@pytest.fixture
def client():
    app = create_app(Priority5TestConfig)
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def _login_admin(client):
    res = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert res.status_code == 200
    return res.get_json()["token"]


def test_agent_run_requires_admin(client):
    denied = client.post("/api/agents/run", json={"airport": "HYD"})
    assert denied.status_code == 401


def test_six_agent_langgraph_workflow_and_human_approval(client):
    token = _login_admin(client)
    res = client.post(
        "/api/agents/run",
        headers={"Authorization": f"Bearer {token}"},
        json={"airport": ""},
    )
    assert res.status_code == 201
    data = res.get_json()

    run = data["run"]
    assert run["status"] == "completed"
    assert run["llm_mode"] == "VALIDATED_RULE_ENGINE"
    assert run["errors"] == []

    expected_agents = {
        "flight_delay_agent",
        "passenger_agent",
        "gate_agent",
        "baggage_agent",
        "crew_agent",
        "resolution_agent",
    }
    assert set(run["agent_statuses"].keys()) == expected_agents
    for agent_key in expected_agents:
        assert run["agent_statuses"][agent_key]["status"] == "completed"
        assert agent_key in run["agent_outputs"]

    # Verify Resolution Agent generated pending plans requiring human review
    plans = data["plans"]
    assert len(plans) >= 3
    assert all(p["approval_status"] == "pending" for p in plans)
    assert all(p["data_sources"] and p["assumptions"] and p["limitations"] for p in plans)

    # Approve the highest-priority plan
    first_plan_id = plans[0]["id"]
    dec = client.patch(
        f"/api/recovery-plans/{first_plan_id}/decision",
        headers={"Authorization": f"Bearer {token}"},
        json={"decision": "approved"},
    )
    assert dec.status_code == 200
    assert dec.get_json()["plan"]["approval_status"] == "approved"
    assert dec.get_json()["plan"]["reviewed_by"] == "admin"

    # Confirm run history endpoint returns our persisted run
    runs_res = client.get("/api/agents/runs")
    assert runs_res.status_code == 200
    assert runs_res.get_json()["count"] >= 1
