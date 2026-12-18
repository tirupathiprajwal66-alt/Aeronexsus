"""Operational summary, CSV export, and ReportLab PDF report generator."""

import csv
from datetime import datetime, timezone
from io import BytesIO, StringIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from app.models import (
    AgentRun,
    AuditLog,
    Baggage,
    Booking,
    Crew,
    Flight,
    Gate,
    RecoveryPlan,
)


def build_operational_report_data() -> dict:
    """Gather all Priority 9 operational metrics and latest records."""
    flights = Flight.query.order_by(Flight.scheduled_departure.asc()).all()
    gates = Gate.query.all()
    baggage = Baggage.query.all()
    crew = Crew.query.all()
    plans = RecoveryPlan.query.order_by(RecoveryPlan.created_at.desc()).all()
    runs = AgentRun.query.order_by(AgentRun.started_at.desc()).limit(5).all()
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(25).all()

    metrics = {
        "total_monitored_flights": len(flights),
        "delayed_flights": sum(1 for f in flights if f.status == "delayed"),
        "cancelled_flights": sum(1 for f in flights if f.status == "cancelled"),
        "diverted_flights": sum(1 for f in flights if f.status == "diverted"),
        "affected_passengers": Booking.query.filter(
            Booking.booking_status.in_(["impacted", "rebooking_requested"])
        ).count(),
        "available_gates": sum(1 for g in gates if g.status == "available"),
        "total_gates": len(gates),
        "baggage_issues": sum(1 for b in baggage if b.issue_flag),
        "crew_conflicts": sum(1 for c in crew if c.status == "conflict"),
        "recovery_plans_total": len(plans),
        "recovery_plans_approved": sum(
            1 for p in plans if p.approval_status == "approved"
        ),
        "recovery_plans_pending": sum(
            1 for p in plans if p.approval_status == "pending"
        ),
        "agent_runs_count": AgentRun.query.count(),
    }

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "data_mode": "DEMO_DATA",
        "metrics": metrics,
        "flights": [f.to_dict() for f in flights],
        "plans": [p.to_dict() for p in plans[:10]],
        "agent_runs": [r.to_dict() for r in runs],
        "audit_logs": [l.to_dict() for l in logs],
    }


def export_report_csv() -> str:
    """Render operational summary + audit trail as downloadable CSV text."""
    report = build_operational_report_data()
    buf = StringIO()
    writer = csv.writer(buf)

    writer.writerow(["AeroNexus Operational & Audit Report", report["generated_at"], report["data_mode"]])
    writer.writerow([])
    writer.writerow(["Metric", "Value"])
    for key, val in report["metrics"].items():
        writer.writerow([key, val])

    writer.writerow([])
    writer.writerow(["Audit Log ID", "Timestamp", "Actor", "Action", "Resource Type", "Resource ID", "Details"])
    for entry in report["audit_logs"]:
        writer.writerow(
            [
                entry["id"],
                entry["created_at"],
                entry["actor"],
                entry["action"],
                entry["resource_type"],
                entry["resource_id"] or "",
                entry["details"] or "",
            ]
        )

    return buf.getvalue()


def export_report_pdf() -> bytes:
    """Generate a clean downloadable PDF operations summary using ReportLab."""
    report = build_operational_report_data()
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title="AeroNexus Operational Report")
    styles = getSampleStyleSheet()

    elements = [
        Paragraph("AeroNexus — Airport Disruption &amp; Recovery Report", styles["Title"]),
        Paragraph(
            f"Generated: {report['generated_at']} | Mode: {report['data_mode']} | Hubs: HYD, BOM, VTZ",
            styles["Normal"],
        ),
        Spacer(1, 14),
        Paragraph("Operational Metrics Summary", styles["Heading2"]),
    ]

    metric_rows = [["Metric", "Count"]] + [
        [k.replace("_", " ").title(), str(v)] for k, v in report["metrics"].items()
    ]
    metric_table = Table(metric_rows, colWidths=[280, 120])
    metric_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0a1f3d")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(metric_table)
    elements.append(Spacer(1, 16))

    elements.append(Paragraph("Monitored Flights Snapshot", styles["Heading2"]))
    flight_rows = [["Flight", "Airline", "Route", "Status", "Delay (min)", "Gate"]] + [
        [
            f["flight_number"],
            f["airline"],
            f"{f['origin_code']} -> {f['destination_code']}",
            f["status"].upper(),
            str(f["delay_minutes"]),
            f["gate_number"] or "-",
        ]
        for f in report["flights"]
    ]
    flight_table = Table(flight_rows, colWidths=[65, 95, 90, 75, 65, 50])
    flight_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0891b2")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(flight_table)

    doc.build(elements)
    return buf.getvalue()
