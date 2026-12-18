"""LangGraph sequential 6-agent orchestration workflow for AeroNexus."""

from datetime import datetime, timezone
import json
import uuid
from sqlalchemy import or_
from langgraph.graph import END, START, StateGraph

from app.agents.baggage_agent import baggage_agent_node
from app.agents.crew_agent import crew_agent_node
from app.agents.flight_delay_agent import flight_delay_agent_node
from app.agents.gate_agent import gate_agent_node
from app.agents.passenger_agent import passenger_agent_node
from app.agents.resolution_agent import resolution_agent_node
from app.agents.state import AeroNexusAgentState
from app.extensions import db
from app.models import AgentRun, Baggage, Booking, Crew, Flight, Gate, RecoveryPlan
from app.utils.auth_helpers import record_audit


def build_recovery_graph():
    """Construct and compile the 6-agent LangGraph StateGraph."""
    builder = StateGraph(AeroNexusAgentState)

    builder.add_node("flight_delay_agent", flight_delay_agent_node)
    builder.add_node("passenger_agent", passenger_agent_node)
    builder.add_node("gate_agent", gate_agent_node)
    builder.add_node("baggage_agent", baggage_agent_node)
    builder.add_node("crew_agent", crew_agent_node)
    builder.add_node("resolution_agent", resolution_agent_node)

    builder.add_edge(START, "flight_delay_agent")
    builder.add_edge("flight_delay_agent", "passenger_agent")
    builder.add_edge("passenger_agent", "gate_agent")
    builder.add_edge("gate_agent", "baggage_agent")
    builder.add_edge("baggage_agent", "crew_agent")
    builder.add_edge("crew_agent", "resolution_agent")
    builder.add_edge("resolution_agent", END)

    return builder.compile()


def _load_validated_snapshot(airport_filter: str = "") -> dict:
    """Gather validated facts from SQLite so AI agents never invent operational data."""
    ap = airport_filter.strip().upper()
    flight_q = Flight.query
    gate_q = Gate.query
    crew_q = Crew.query

    if ap:
        flight_q = flight_q.filter(
            or_(
                Flight.origin_code == ap,
                Flight.destination_code == ap,
                Flight.diverted_to == ap,
            )
        )
        gate_q = gate_q.filter(Gate.airport_code == ap)
        crew_q = crew_q.filter(Crew.base_airport == ap)

    flights = flight_q.order_by(Flight.scheduled_departure.asc()).all()
    flight_ids = [f.id for f in flights]

    bookings = (
        Booking.query.filter(Booking.flight_id.in_(flight_ids)).all()
        if flight_ids
        else []
    )
    baggage = (
        Baggage.query.filter(Baggage.flight_id.in_(flight_ids)).all()
        if flight_ids
        else []
    )
    gates = gate_q.all()
    crew = crew_q.all()

    return {
        "flights": [f.to_dict() for f in flights],
        "bookings": [b.to_dict(include_contact=False) for b in bookings],
        "gates": [g.to_dict() for g in gates],
        "baggage": [bag.to_dict() for bag in baggage],
        "crew": [c.to_dict() for c in crew],
    }


def run_recovery_workflow(airport_filter: str = "", triggered_by: str = "admin") -> dict:
    """Execute the full 6-agent LangGraph pipeline and persist outputs + recovery plans."""
    ap = airport_filter.strip().upper() or "ALL"
    run_code = f"RUN-{uuid.uuid4().hex[:8].upper()}"

    agent_run = AgentRun(
        run_code=run_code,
        airport_filter=ap,
        triggered_by=triggered_by,
        status="running",
        current_agent="flight_delay_agent",
    )
    db.session.add(agent_run)
    db.session.flush()

    initial_state: AeroNexusAgentState = {
        "run_code": run_code,
        "airport_filter": ap,
        "validated_snapshot": _load_validated_snapshot("" if ap == "ALL" else ap),
        "flight_delay_report": {},
        "passenger_report": {},
        "gate_report": {},
        "baggage_report": {},
        "crew_report": {},
        "resolution_report": {},
        "agent_statuses": {},
        "errors": [],
    }

    graph = build_recovery_graph()
    final_state = graph.invoke(initial_state)

    outputs = {
        "flight_delay_agent": final_state.get("flight_delay_report", {}),
        "passenger_agent": final_state.get("passenger_report", {}),
        "gate_agent": final_state.get("gate_report", {}),
        "baggage_agent": final_state.get("baggage_report", {}),
        "crew_agent": final_state.get("crew_report", {}),
        "resolution_agent": final_state.get("resolution_report", {}),
    }
    statuses = final_state.get("agent_statuses", {})
    errors = final_state.get("errors", [])

    used_groq = any(
        s.get("mode") == "GROQ_LLAMA_3_3" for s in statuses.values()
    )
    agent_run.llm_mode = "GROQ_LLAMA_3_3" if used_groq else "VALIDATED_RULE_ENGINE"
    agent_run.status = "failed" if errors else "completed"
    agent_run.current_agent = "completed"
    agent_run.agent_statuses_json = json.dumps(statuses)
    agent_run.agent_outputs_json = json.dumps(outputs)
    agent_run.errors_json = json.dumps(errors)
    agent_run.completed_at = datetime.now(timezone.utc)

    # Persist generated recovery plans for Priority 6 human-approval workflow
    created_plans = []
    for idx, rec in enumerate(
        (outputs.get("resolution_agent") or {}).get("recommendations", []), start=1
    ):
        plan = RecoveryPlan(
            plan_code=f"PLAN-{run_code[-4:]}-{idx}",
            agent_run_id=agent_run.id,
            flight_number=rec["flight_number"],
            route=rec["route"],
            priority=rec["priority"],
            title=rec["title"],
            rationale=rec["rationale"],
            operational_conflicts=rec.get("operational_conflicts"),
            unresolved_issues=rec.get("unresolved_issues"),
            recommended_actions_json=json.dumps(rec.get("recommended_actions", [])),
            data_sources=rec["data_sources"],
            assumptions=rec["assumptions"],
            limitations=rec["limitations"],
            approval_status="pending",
        )
        db.session.add(plan)
        created_plans.append(plan)

    record_audit(
        actor=triggered_by,
        action="RUN_AI_RECOVERY_GRAPH",
        resource_type="AgentRun",
        resource_id=run_code,
        details=(
            f"Executed 6-agent LangGraph pipeline for {ap} "
            f"({agent_run.llm_mode}); generated {len(created_plans)} recovery plan(s)."
        ),
    )
    db.session.commit()

    return {
        "run": agent_run.to_dict(),
        "plans": [p.to_dict() for p in created_plans],
    }
