"""Shared structured state passed sequentially across all six LangGraph AI agents."""

from typing import Any, TypedDict


class AeroNexusAgentState(TypedDict):
    """Typed state shared across the 6-agent disruption recovery pipeline."""

    run_code: str
    airport_filter: str
    validated_snapshot: dict[str, Any]
    flight_delay_report: dict[str, Any]
    passenger_report: dict[str, Any]
    gate_report: dict[str, Any]
    baggage_report: dict[str, Any]
    crew_report: dict[str, Any]
    resolution_report: dict[str, Any]
    agent_statuses: dict[str, dict[str, Any]]
    errors: list[str]
