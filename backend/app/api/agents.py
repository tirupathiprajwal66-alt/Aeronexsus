"""REST API endpoints for Priority 5 (AI Agents) and Priority 6 (Recovery Plans)."""

from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from app.extensions import db, limiter
from app.models import AgentRun, RecoveryPlan
from app.utils.auth_helpers import record_audit, require_auth
from app.workflows.recovery_graph import run_recovery_workflow

agents_bp = Blueprint("agents", __name__, url_prefix="/api")


@agents_bp.route("/agents/runs", methods=["GET"])
def list_agent_runs():
    """Return recent 6-agent LangGraph execution runs."""
    limit = min(int(request.args.get("limit", 15)), 50)
    runs = AgentRun.query.order_by(AgentRun.started_at.desc()).limit(limit).all()
    return jsonify({"count": len(runs), "runs": [r.to_dict() for r in runs]})


@agents_bp.route("/agents/run", methods=["POST"])
@limiter.limit("10 per minute")
@require_auth("admin")
def trigger_agent_run():
    """Execute the 6-agent LangGraph recovery workflow (Admin only)."""
    data = request.get_json(silent=True) or {}
    airport = (data.get("airport") or "").strip().upper()
    result = run_recovery_workflow(
        airport_filter=airport,
        triggered_by=g.current_user.username,
    )
    return jsonify(result), 201


@agents_bp.route("/recovery-plans", methods=["GET"])
def list_recovery_plans():
    """List AI-generated recovery plans with optional priority filter."""
    priority = request.args.get("priority", "").strip().lower()
    query = RecoveryPlan.query
    if priority and priority != "all":
        query = query.filter(RecoveryPlan.priority == priority)
    plans = query.order_by(RecoveryPlan.created_at.desc(), RecoveryPlan.id.desc()).all()
    return jsonify({"count": len(plans), "plans": [p.to_dict() for p in plans]})


@agents_bp.route("/recovery-plans/<int:plan_id>/decision", methods=["PATCH"])
@require_auth("admin")
def decide_recovery_plan(plan_id: int):
    """Approve or reject a recovery plan (Human-in-the-loop gate, Admin only)."""
    plan = db.session.get(RecoveryPlan, plan_id)
    if not plan:
        return jsonify({"error": "Recovery plan not found"}), 404

    data = request.get_json(silent=True) or {}
    decision = (data.get("decision") or "").strip().lower()
    if decision not in {"approved", "rejected"}:
        return jsonify({"error": "Decision must be 'approved' or 'rejected'."}), 400

    plan.approval_status = decision
    plan.reviewed_by = g.current_user.username
    plan.reviewed_at = datetime.now(timezone.utc)

    record_audit(
        actor=g.current_user.username,
        action=f"RECOVERY_PLAN_{decision.upper()}",
        resource_type="RecoveryPlan",
        resource_id=plan.plan_code,
        details=f"Human review for {plan.flight_number}: {plan.title}",
    )
    db.session.commit()
    return jsonify({"plan": plan.to_dict()})
