"""Agent 6: Resolution Agent — synthesizes all 5 agent reports into prioritized recovery plans."""

from app.agents.llm_helper import run_agent_step


def _compute_resolution_plan(_snapshot: dict, state: dict) -> dict:
    delay_rep = state.get("flight_delay_report") or {}
    pax_rep = state.get("passenger_report") or {}
    gate_rep = state.get("gate_report") or {}
    bag_rep = state.get("baggage_report") or {}
    crew_rep = state.get("crew_report") or {}

    disrupted_flights = delay_rep.get("disrupted_flights") or []
    pax_list = pax_rep.get("prioritized_passengers") or []
    gate_recs = gate_rep.get("recommendations") or []
    bag_list = bag_rep.get("flagged_baggage") or []
    crew_opts = crew_rep.get("reassignment_options") or []

    recommendations = []

    for df in disrupted_flights:
        flt = df["flight_number"]
        flt_pax = [p for p in pax_list if p["flight_number"] == flt]
        flt_bags = [b for b in bag_list if b["flight_number"] == flt]
        flt_gates = [g for g in gate_recs if g["flight_number"] == flt]
        flt_crew = [c for c in crew_opts if c["flight_number"] == flt]

        actions = []
        if flt_pax:
            alts = flt_pax[0].get("recommended_alternatives") or []
            actions.append(
                f"Prioritize {len(flt_pax)} impacted booking(s)"
                + (f" onto {', '.join(alts)}" if alts else " via airport rebooking desk")
            )
        if flt_gates:
            actions.append(flt_gates[0]["action"])
        if flt_bags:
            actions.append(
                f"Coordinate {len(flt_bags)} baggage item(s): {flt_bags[0]['recommended_action']}"
            )
        if flt_crew:
            cands = flt_crew[0].get("standby_candidates") or []
            actions.append(
                f"Crew FDTL compliance review: standby candidate {', '.join(c['employee_id'] for c in cands) or 'None at base'}"
            )

        conflicts_text = "; ".join(
            part
            for part in [
                f"{len(flt_gates)} gate conflict" if flt_gates else "",
                f"{len(flt_crew)} crew duty warning" if flt_crew else "",
                f"{len(flt_bags)} baggage hold/reroute" if flt_bags else "",
            ]
            if part
        ) or "No secondary resource conflict detected"

        unresolved = (
            "Awaiting Duty Manager approval; live airline GDS seat inventory not connected."
        )

        if df["status"] == "cancelled":
            title = f"Re-accommodate cancelled {flt} passengers & release gate"
        elif df["status"] == "diverted":
            title = f"Manage diverted {flt} ground handling & onward transfer"
        else:
            title = f"Mitigate {df['delay_minutes']}m delay on {flt} & protect connections"

        recommendations.append(
            {
                "flight_number": flt,
                "route": df["route"],
                "priority": df["severity"],
                "title": title,
                "rationale": (
                    f"{df['reason']}. Impacts {len(flt_pax)} booking(s) and {len(flt_bags)} bag(s)."
                ),
                "operational_conflicts": conflicts_text,
                "unresolved_issues": unresolved,
                "recommended_actions": actions,
                "data_sources": "SQLite Operations DB + OpenSky/Weather Adapter Snapshot",
                "assumptions": "Assumes standby crew readiness and inter-flight seat availability for demo simulation.",
                "limitations": "AI recommends only; real gate, crew, or rebooking actions require authorized human approval.",
                "approval_required": True,
            }
        )

    priority_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    recommendations.sort(key=lambda r: priority_order.get(r["priority"], 4))

    summary = (
        f"Synthesized {len(recommendations)} prioritized recovery plan(s) from all five "
        f"specialist agents. All operational actions are queued for human approval."
    )

    return {
        "recommendation_count": len(recommendations),
        "recommendations": recommendations,
        "summary": summary,
    }


def resolution_agent_node(state: dict) -> dict:
    """LangGraph node for Agent 6: Resolution Agent."""
    report, meta = run_agent_step(
        state=state,
        agent_key="resolution_agent",
        agent_label="Resolution Agent",
        system_prompt="You are the AeroNexus Resolution Agent. Produce a clear executive summary of the prioritized recovery recommendations and why human review is required.",
        compute_fn=_compute_resolution_plan,
    )
    return {"resolution_report": report, **meta}
