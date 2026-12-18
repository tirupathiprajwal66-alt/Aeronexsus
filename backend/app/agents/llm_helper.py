"""Groq Llama 3.3 helper with retry handling and strict fact-grounding fallback."""

from datetime import datetime, timezone
import json
import time
from flask import current_app


def _call_groq_with_retries(
    system_prompt: str,
    user_payload: dict,
    max_retries: int = 2,
) -> tuple[str | None, int, str | None]:
    """Invoke Groq Llama 3.3 if configured; return (response_text, retries_used, error_note)."""
    api_key = current_app.config.get("GROQ_API_KEY", "")
    if not api_key or current_app.config.get("TESTING"):
        return None, 0, "GROQ_API_KEY not configured; used validated rule engine."

    model_name = current_app.config.get("GROQ_MODEL", "llama-3.3-70b-versatile")
    retries = 0
    last_error = None

    for attempt in range(max_retries + 1):
        try:
            from langchain_core.messages import HumanMessage, SystemMessage
            from langchain_groq import ChatGroq

            llm = ChatGroq(
                api_key=api_key,
                model=model_name,
                temperature=0.1,
                max_tokens=320,
                timeout=12,
            )
            messages = [
                SystemMessage(
                    content=(
                        f"{system_prompt}\n"
                        "STRICT RULE: Only reference flight numbers, gates, PNRs, crew IDs, "
                        "baggage tags, and numbers explicitly present in the provided JSON facts. "
                        "Do not invent any flight, passenger, or operational claim. "
                        "Keep your explanation concise (2-4 sentences)."
                    )
                ),
                HumanMessage(content=json.dumps(user_payload, default=str)),
            ]
            reply = llm.invoke(messages)
            return str(reply.content).strip(), retries, None
        except Exception as exc:
            last_error = f"{type(exc).__name__}: {exc}"
            if attempt < max_retries:
                retries += 1
                time.sleep(0.4 * (attempt + 1))

    return None, retries, f"Groq fallback after {retries} retries ({last_error})"


def run_agent_step(
    state: dict,
    agent_key: str,
    agent_label: str,
    system_prompt: str,
    compute_fn,
) -> tuple[dict, dict]:
    """Execute one agent step with timing, Groq reasoning, retries, and error tracking."""
    started = time.perf_counter()
    started_iso = datetime.now(timezone.utc).isoformat()
    statuses = dict(state.get("agent_statuses") or {})
    errors = list(state.get("errors") or [])

    try:
        deterministic_report = compute_fn(state["validated_snapshot"], state)
        llm_text, retries, fallback_note = _call_groq_with_retries(
            system_prompt=system_prompt,
            user_payload=deterministic_report,
        )

        mode = "GROQ_LLAMA_3_3" if llm_text else "VALIDATED_RULE_ENGINE"
        deterministic_report["ai_explanation"] = (
            llm_text if llm_text else deterministic_report.get("summary", "")
        )
        deterministic_report["execution_mode"] = mode

        duration_ms = round((time.perf_counter() - started) * 1000, 1)
        statuses[agent_key] = {
            "agent_name": agent_label,
            "status": "completed",
            "mode": mode,
            "retries": retries,
            "duration_ms": duration_ms,
            "started_at": started_iso,
            "completed_at": datetime.now(timezone.utc).isoformat(),
            "note": fallback_note,
        }
        return deterministic_report, {"agent_statuses": statuses, "errors": errors}
    except Exception as exc:  # pragma: no cover - defensive guard
        err_msg = f"{agent_label} error: {exc}"
        errors.append(err_msg)
        statuses[agent_key] = {
            "agent_name": agent_label,
            "status": "failed",
            "mode": "ERROR",
            "retries": 0,
            "duration_ms": round((time.perf_counter() - started) * 1000, 1),
            "started_at": started_iso,
            "completed_at": datetime.now(timezone.utc).isoformat(),
            "note": err_msg,
        }
        return {"error": err_msg}, {"agent_statuses": statuses, "errors": errors}
