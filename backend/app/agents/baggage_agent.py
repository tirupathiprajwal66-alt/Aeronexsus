"""Agent 4: Baggage Agent — connects baggage tags with disrupted flights & flags actions."""

from app.agents.llm_helper import run_agent_step


def _compute_baggage_analysis(snapshot: dict, state: dict) -> dict:
    baggage = snapshot.get("baggage") or []
    disrupted_nums = {
        d["flight_number"]: d
        for d in (state.get("flight_delay_report") or {}).get("disrupted_flights", [])
    }

    flagged_bags = []
    for bag in baggage:
        flt = bag.get("flight_number")
        is_disrupted = flt in disrupted_nums
        if bag.get("issue_flag") or is_disrupted:
            dis_status = disrupted_nums.get(flt, {}).get("status", bag.get("status"))
            action = (
                "Reroute checked bag onto rebooked flight"
                if dis_status == "cancelled" or bag.get("status") == "reroute_required"
                else (
                    "Coordinate offload or onward transfer at diversion airport"
                    if dis_status == "diverted"
                    else "Tag for expedited connection transfer"
                )
            )
            flagged_bags.append(
                {
                    "tag_number": bag["tag_number"],
                    "flight_number": flt,
                    "passenger_name": bag.get("passenger_name"),
                    "status": bag.get("status"),
                    "current_location": bag.get("current_location"),
                    "recommended_action": action,
                }
            )

    summary = (
        f"Monitored {len(baggage)} baggage records; flagged {len(flagged_bags)} "
        f"checked bags requiring hold, reroute, or priority connection transfer."
    )

    return {
        "total_baggage_monitored": len(baggage),
        "flagged_count": len(flagged_bags),
        "flagged_baggage": flagged_bags,
        "summary": summary,
    }


def baggage_agent_node(state: dict) -> dict:
    """LangGraph node for Agent 4: Baggage Agent."""
    report, meta = run_agent_step(
        state=state,
        agent_key="baggage_agent",
        agent_label="Baggage Agent",
        system_prompt="You are the AeroNexus Baggage Agent. Summarize affected baggage tags and ground handling coordination.",
        compute_fn=_compute_baggage_analysis,
    )
    return {"baggage_report": report, **meta}
