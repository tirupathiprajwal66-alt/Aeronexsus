"""Agent 5: Crew Agent — checks duty-time limits, conflicts & standby crew candidates."""

from app.agents.llm_helper import run_agent_step


def _compute_crew_analysis(snapshot: dict, _state: dict) -> dict:
    crew = snapshot.get("crew") or []
    conflicts = []
    standby_pool = []

    for m in crew:
        remaining = float(m.get("duty_hours_remaining") or 0)
        if m.get("status") == "conflict" or remaining < 2.0:
            conflicts.append(
                {
                    "employee_id": m["employee_id"],
                    "full_name": m["full_name"],
                    "role": m["role"],
                    "base_airport": m["base_airport"],
                    "assigned_flight": m.get("assigned_flight_number"),
                    "duty_hours_remaining": remaining,
                    "note": m.get("conflict_note") or "Near duty-time ceiling; human review required.",
                }
            )
        elif m.get("status") == "standby":
            standby_pool.append(
                {
                    "employee_id": m["employee_id"],
                    "full_name": m["full_name"],
                    "role": m["role"],
                    "base_airport": m["base_airport"],
                    "duty_hours_remaining": remaining,
                }
            )

    reassignment_options = []
    for c in conflicts:
        matches = [
            s
            for s in standby_pool
            if s["base_airport"] == c["base_airport"] and s["role"] == c["role"]
        ]
        reassignment_options.append(
            {
                "conflicted_crew": c["employee_id"],
                "flight_number": c["assigned_flight"],
                "standby_candidates": matches,
                "compliance_review_required": True,
            }
        )

    summary = (
        f"Audited {len(crew)} crew records: {len(conflicts)} duty-time conflict(s) flagged "
        f"for human compliance review; {len(standby_pool)} standby crew available."
    )

    return {
        "total_crew_checked": len(crew),
        "conflict_count": len(conflicts),
        "conflicts": conflicts,
        "standby_pool": standby_pool,
        "reassignment_options": reassignment_options,
        "summary": summary,
    }


def crew_agent_node(state: dict) -> dict:
    """LangGraph node for Agent 5: Crew Agent."""
    report, meta = run_agent_step(
        state=state,
        agent_key="crew_agent",
        agent_label="Crew Agent",
        system_prompt="You are the AeroNexus Crew Agent. Summarize FDTL duty-time conflicts and feasible standby replacements for human review.",
        compute_fn=_compute_crew_analysis,
    )
    return {"crew_report": report, **meta}
