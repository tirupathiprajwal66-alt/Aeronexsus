"""Database models for AI Agent Runs and Human-Approved Recovery Plans."""

import json
from app.extensions import db
from app.models.airport import utc_now


class AgentRun(db.Model):
    """Stores execution status, structured outputs, timings, and errors of a LangGraph run."""

    __tablename__ = "agent_runs"

    id = db.Column(db.Integer, primary_key=True)
    run_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    airport_filter = db.Column(db.String(10), default="ALL", nullable=False)
    triggered_by = db.Column(db.String(60), nullable=False)
    llm_mode = db.Column(
        db.String(40), default="VALIDATED_RULE_ENGINE", nullable=False
    )  # GROQ_LLAMA_3_3 or VALIDATED_RULE_ENGINE
    status = db.Column(
        db.String(20), default="running", nullable=False
    )  # running, completed, failed
    current_agent = db.Column(db.String(40), nullable=True)
    agent_statuses_json = db.Column(db.Text, default="{}", nullable=False)
    agent_outputs_json = db.Column(db.Text, default="{}", nullable=False)
    errors_json = db.Column(db.Text, default="[]", nullable=False)
    started_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    recovery_plans = db.relationship("RecoveryPlan", back_populates="agent_run", lazy="dynamic")

    def to_dict(self):
        return {
            "id": self.id,
            "run_code": self.run_code,
            "airport_filter": self.airport_filter,
            "triggered_by": self.triggered_by,
            "llm_mode": self.llm_mode,
            "status": self.status,
            "current_agent": self.current_agent,
            "agent_statuses": json.loads(self.agent_statuses_json or "{}"),
            "agent_outputs": json.loads(self.agent_outputs_json or "{}"),
            "errors": json.loads(self.errors_json or "[]"),
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }


class RecoveryPlan(db.Model):
    """Stores prioritized recovery recommendations requiring human approval."""

    __tablename__ = "recovery_plans"

    id = db.Column(db.Integer, primary_key=True)
    plan_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    agent_run_id = db.Column(db.Integer, db.ForeignKey("agent_runs.id"), nullable=True)
    flight_number = db.Column(db.String(16), nullable=False, index=True)
    route = db.Column(db.String(32), nullable=False)
    priority = db.Column(
        db.String(20), default="medium", nullable=False
    )  # critical, high, medium, low
    title = db.Column(db.String(220), nullable=False)
    rationale = db.Column(db.Text, nullable=False)
    operational_conflicts = db.Column(db.Text, nullable=True)
    unresolved_issues = db.Column(db.Text, nullable=True)
    recommended_actions_json = db.Column(db.Text, default="[]", nullable=False)
    data_sources = db.Column(db.String(255), nullable=False)
    assumptions = db.Column(db.Text, nullable=False)
    limitations = db.Column(db.Text, nullable=False)
    approval_status = db.Column(
        db.String(20), default="pending", nullable=False
    )  # pending, approved, rejected
    reviewed_by = db.Column(db.String(60), nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utc_now, nullable=False)

    agent_run = db.relationship("AgentRun", back_populates="recovery_plans")

    def to_dict(self):
        return {
            "id": self.id,
            "plan_code": self.plan_code,
            "agent_run_id": self.agent_run_id,
            "flight_number": self.flight_number,
            "route": self.route,
            "priority": self.priority,
            "title": self.title,
            "rationale": self.rationale,
            "operational_conflicts": self.operational_conflicts,
            "unresolved_issues": self.unresolved_issues,
            "recommended_actions": json.loads(self.recommended_actions_json or "[]"),
            "data_sources": self.data_sources,
            "assumptions": self.assumptions,
            "limitations": self.limitations,
            "approval_status": self.approval_status,
            "reviewed_by": self.reviewed_by,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
