"""Agent 1: Flight Delay Agent — analyses delays, cancellations, diversions & severity."""

from app.agents.llm_helper import run_agent_step


def _compute_flight_delays(snapshot: dict, _state: dict) -> dict:
    flights = snapshot.get("flights") or []
    disrupted = []
    counts = {"delayed": 0, "cancelled": 0, "diverted": 0, "on_time": 0}

    for f in flights:
        st = f.get("status", "on_time")
        if st in counts:
            counts[st] += 1

        if st in {"delayed", "cancelled", "diverted"}:
            delay_mins = int(f.get("delay_minutes") or 0)
            if st == "cancelled":
                severity = "critical"
            elif st == "diverted" or delay_mins >= 90:
                severity = "high"
            else:
                severity = "medium"

            disrupted.append(
                {
                    "flight_number": f["flight_number"],
                    "airline": f["airline"],
                    "route": f"{f['origin_code']} -> {f['destination_code']}",
                    "status": st,
                    "delay_minutes": delay_mins,
                    "diverted_to": f.get("diverted_to"),
                    "severity": severity,
                    "reason": f.get("disruption_reason") or "Unspecified operational disruption",
                }
            )

    overall_severity = "low"
    if any(d["severity"] == "critical" for d in disrupted):
        overall_severity = "critical"
    elif any(d["severity"] == "high" for d in disrupted):
        overall_severity = "high"
    elif disrupted:
        overall_severity = "medium"

    summary = (
        f"Analyzed {len(flights)} monitored flights: {counts['delayed']} delayed, "
        f"{counts['cancelled']} cancelled, and {counts['diverted']} diverted "
        f"(overall disruption severity: {overall_severity.upper()})."
    )

    return {
        "total_flights_analyzed": len(flights),
        "counts": counts,
        "overall_severity": overall_severity,
        "disrupted_flights": disrupted,
        "summary": summary,
    }


def flight_delay_agent_node(state: dict) -> dict:
    """LangGraph node for Agent 1: Flight Delay Agent."""
    report, meta = run_agent_step(
        state=state,
        agent_key="flight_delay_agent",
        agent_label="Flight Delay Agent",
        system_prompt="You are the AeroNexus Flight Delay Agent. Summarize verified flight delays, cancellations, diversions, and severity.",
        compute_fn=_compute_flight_delays,
    )
    return {"flight_delay_report": report, **meta}
