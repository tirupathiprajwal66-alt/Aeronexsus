"""Agent 2: Passenger Agent — calculates passenger impact, connection risks & rebooking options."""

from app.agents.llm_helper import run_agent_step


def _compute_passenger_impact(snapshot: dict, state: dict) -> dict:
    flights = snapshot.get("flights") or []
    bookings = snapshot.get("bookings") or []
    disrupted_nums = {
        d["flight_number"]: d
        for d in (state.get("flight_delay_report") or {}).get("disrupted_flights", [])
    }

    tier_weight = {"Platinum": 4, "Gold": 3, "Silver": 2, "Standard": 1}
    impacted_passengers = []
    connection_risks = []
    draft_notifications = []

    for b in bookings:
        flt_num = b.get("flight_number")
        if flt_num not in disrupted_nums:
            continue

        pax = b.get("passenger") or {}
        disruption = disrupted_nums[flt_num]
        has_conn = bool(b.get("has_connecting_flight"))
        special = pax.get("special_assistance")

        priority_score = (
            tier_weight.get(pax.get("loyalty_tier", "Standard"), 1)
            + (3 if disruption["status"] == "cancelled" else 2)
            + (3 if has_conn else 0)
            + (2 if special else 0)
        )

        # Find validated same-corridor on-time alternatives
        alternatives = [
            f["flight_number"]
            for f in flights
            if f["origin_code"] == b.get("origin_code")
            and f["destination_code"] == b.get("destination_code")
            and f["flight_number"] != flt_num
            and f["status"] in {"on_time", "boarding"}
        ]

        if has_conn:
            connection_risks.append(
                {
                    "pnr": b["pnr"],
                    "flight_number": flt_num,
                    "connecting_flight": b.get("connecting_flight_number"),
                    "passenger_name": pax.get("full_name"),
                }
            )

        impacted_passengers.append(
            {
                "pnr": b["pnr"],
                "passenger_name": pax.get("full_name"),
                "loyalty_tier": pax.get("loyalty_tier"),
                "special_assistance": special,
                "flight_number": flt_num,
                "disruption_status": disruption["status"],
                "priority_score": priority_score,
                "recommended_alternatives": alternatives,
            }
        )

        draft_notifications.append(
            {
                "pnr": b["pnr"],
                "channel": "IN-APP DEMO",
                "message": (
                    f"Advisory for {pax.get('full_name')} (PNR {b['pnr']}): "
                    f"Flight {flt_num} is {disruption['status']}. "
                    + (
                        f"Suggested alternative: {', '.join(alternatives)}."
                        if alternatives
                        else "Our airport desk is preparing assistance options."
                    )
                ),
            }
        )

    impacted_passengers.sort(key=lambda x: x["priority_score"], reverse=True)

    summary = (
        f"Identified {len(impacted_passengers)} impacted bookings, including "
        f"{len(connection_risks)} connecting-flight risks, and prepared "
        f"{len(draft_notifications)} draft passenger advisories."
    )

    return {
        "impacted_count": len(impacted_passengers),
        "connection_risk_count": len(connection_risks),
        "connection_risks": connection_risks,
        "prioritized_passengers": impacted_passengers,
        "draft_notifications": draft_notifications,
        "summary": summary,
    }


def passenger_agent_node(state: dict) -> dict:
    """LangGraph node for Agent 2: Passenger Agent."""
    report, meta = run_agent_step(
        state=state,
        agent_key="passenger_agent",
        agent_label="Passenger Agent",
        system_prompt="You are the AeroNexus Passenger Agent. Summarize passenger impact, connection risks, and assistance priority.",
        compute_fn=_compute_passenger_impact,
    )
    return {"passenger_report": report, **meta}
