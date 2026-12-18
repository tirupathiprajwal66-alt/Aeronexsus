"""Agent 3: Gate Agent — monitors gate availability, conflicts & alternative gates."""

from app.agents.llm_helper import run_agent_step


def _compute_gate_analysis(snapshot: dict, state: dict) -> dict:
    gates = snapshot.get("gates") or []
    disrupted_nums = {
        d["flight_number"]: d
        for d in (state.get("flight_delay_report") or {}).get("disrupted_flights", [])
    }

    conflicts = []
    available_by_airport = {}

    for g in gates:
        ap = g["airport_code"]
        if g["status"] == "available":
            available_by_airport.setdefault(ap, []).append(g["gate_number"])
        if g["status"] == "conflict" or (
            g.get("assigned_flight_number") in disrupted_nums and g["status"] == "occupied"
        ):
            conflicts.append(
                {
                    "airport_code": ap,
                    "gate_number": g["gate_number"],
                    "status": g["status"],
                    "assigned_flight": g.get("assigned_flight_number"),
                }
            )

    recommendations = []
    for c in conflicts:
        ap = c["airport_code"]
        free_gates = available_by_airport.get(ap, [])
        recommendations.append(
            {
                "airport_code": ap,
                "current_gate": c["gate_number"],
                "flight_number": c["assigned_flight"],
                "recommended_gates": free_gates,
                "action": (
                    f"Release/reassign {c['gate_number']} at {ap}; backup gate(s) available: {', '.join(free_gates)}."
                    if free_gates
                    else f"No free gate currently listed at {ap}; stagger turnaround schedule."
                ),
            }
        )

    total_available = sum(len(v) for v in available_by_airport.values())
    summary = (
        f"Evaluated {len(gates)} gates across monitored hubs: {total_available} available, "
        f"{len(conflicts)} gate conflict/disruption holds identified."
    )

    return {
        "total_gates": len(gates),
        "available_by_airport": available_by_airport,
        "conflicts": conflicts,
        "recommendations": recommendations,
        "summary": summary,
    }


def gate_agent_node(state: dict) -> dict:
    """LangGraph node for Agent 3: Gate Agent."""
    report, meta = run_agent_step(
        state=state,
        agent_key="gate_agent",
        agent_label="Gate Agent",
        system_prompt="You are the AeroNexus Gate Agent. Summarize gate conflicts and available gate reallocations.",
        compute_fn=_compute_gate_analysis,
    )
    return {"gate_report": report, **meta}
