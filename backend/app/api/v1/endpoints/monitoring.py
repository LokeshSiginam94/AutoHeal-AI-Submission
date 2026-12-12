
from collections import Counter
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse

from app.db.client import get_database
from app.security.authorization import AdminUser


# ============================================================
# AUTOHEAL AI 3.0
# ADMIN LIVE MONITORING API
# ============================================================

router = APIRouter(
    prefix="/admin/monitoring",
    tags=["Admin Monitoring"],
)

INCIDENT_COLUMNS = (
    "id,checkout_id,user_id,order_id,"
    "incident_type,severity,status,"
    "failure_code,root_cause,"
    "diagnosis_confidence,recovery_stage,"
    "proposed_action,guardian_decision,"
    "verification_status,attempt_count,"
    "max_attempts,customer_action_required,"
    "manual_review_required,is_simulated,"
    "real_money_moved,detected_at,"
    "recovery_started_at,resolved_at,"
    "failed_at,created_at,updated_at"
)

EVENT_COLUMNS = (
    "id,recovery_id,sequence_number,"
    "event_type,recovery_stage,event_source,"
    "severity,title,description,"
    "attempt_number,is_simulated,created_at"
)

SAFE_FILTERS = {
    "is_simulated": "eq.true",
    "real_money_moved": "eq.false",
}


def response(data: Any) -> JSONResponse:
    return JSONResponse(
        content={
            "success": True,
            "message": "Monitoring data retrieved.",
            "data": data,
        },
        headers={
            "Cache-Control": "no-store",
            "Pragma": "no-cache",
        },
    )


def timestamp() -> str:
    return datetime.now(
        timezone.utc
    ).isoformat()


def parse_time(value: str) -> datetime:
    return datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )


def duration_ms(row: dict) -> int | None:
    start = row.get("detected_at")
    end = row.get("resolved_at")

    if not start or not end:
        return None

    try:
        duration = (
            parse_time(end) - parse_time(start)
        ).total_seconds()

        return max(0, int(duration * 1000))

    except (ValueError, TypeError):
        return None


# ============================================================
# LIVE SYSTEM OVERVIEW
# ============================================================

@router.get("/overview")
async def get_overview(
    admin: AdminUser,
):
    db = get_database()

    incidents = await db.select(
        "recovery_incidents",
        columns=INCIDENT_COLUMNS,
        filters=SAFE_FILTERS,
        order="created_at.desc",
        limit=100,
    )

    total_incidents = await db.count(
        "recovery_incidents",
        filters=SAFE_FILTERS,
    )

    resolved_count = await db.count(
        "recovery_incidents",
        filters={
            **SAFE_FILTERS,
            "status": "eq.resolved",
        },
    )

    manual_review_count = await db.count(
        "recovery_incidents",
        filters={
            **SAFE_FILTERS,
            "manual_review_required": "eq.true",
        },
    )

    passport_filters = {
        **SAFE_FILTERS,
        "status": "eq.verified",
    }

    passports = await db.select(
        "recovery_passports",
        columns=(
            "id,recovery_id,recovered_amount_minor,"
            "recovery_duration_ms,payment_count,"
            "capture_count,order_count,verified_at"
        ),
        filters=passport_filters,
        order="created_at.desc",
        limit=100,
    )

    passport_count = await db.count(
        "recovery_passports",
        filters=passport_filters,
    )

    events = await db.select(
        "recovery_events",
        columns=EVENT_COLUMNS,
        filters={
            "is_simulated": "eq.true",
        },
        order="created_at.desc",
        limit=30,
    )

    status_counts = Counter(
        row["status"]
        for row in incidents
    )

    stage_counts = Counter(
        row["recovery_stage"]
        for row in incidents
        if row.get("recovery_stage")
    )

    type_counts = Counter(
        row["incident_type"]
        for row in incidents
    )

    durations = [
        row["recovery_duration_ms"]
        for row in passports
        if row.get("recovery_duration_ms")
        is not None
    ]

    recovered_amount = sum(
        row["recovered_amount_minor"]
        for row in passports
    )

    integrity_violations = sum(
        1
        for row in passports
        if (
            row["payment_count"] != 1
            or row["capture_count"] != 1
            or row["order_count"] != 1
        )
    )

    return response({
        "environment": "sandbox",
        "isSimulated": True,
        "realMoneyMoved": False,

        "metrics": {
            "totalIncidents": total_incidents,
            "resolvedIncidents": resolved_count,
            "manualReviewIncidents": manual_review_count,
            "verifiedPassports": passport_count,

            "resolutionRatePercent": round(
                resolved_count / total_incidents * 100,
                2,
            ) if total_incidents else None,

            "sampleRecoveredAmountMinor": recovered_amount,

            "sampleAverageRecoveryDurationMs": round(
                sum(durations) / len(durations)
            ) if durations else None,

            "sampleIntegrityViolations": integrity_violations,

            "currency": "INR",
        },

        "sample": {
            "incidentCount": len(incidents),
            "passportCount": len(passports),
            "maximumRecordsPerCollection": 100,
            "incidentsTruncated": (
                total_incidents > len(incidents)
            ),
            "passportsTruncated": (
                passport_count > len(passports)
            ),
        },

        "statusDistribution": dict(status_counts),
        "stageDistribution": dict(stage_counts),
        "incidentTypeDistribution": dict(type_counts),

        "recentIncidents": incidents[:20],
        "recentEvents": events,

        "generatedAt": timestamp(),
    })


# ============================================================
# INCIDENT LIST
# ============================================================

@router.get("/incidents")
async def list_incidents(
    admin: AdminUser,
    page: int = Query(default=1, ge=1, le=1000),
    limit: int = Query(default=20, ge=1, le=100),
):
    db = get_database()

    total = await db.count(
        "recovery_incidents",
        filters=SAFE_FILTERS,
    )

    incidents = await db.select(
        "recovery_incidents",
        columns=INCIDENT_COLUMNS,
        filters=SAFE_FILTERS,
        order="created_at.desc,id.desc",
        limit=limit,
        offset=(page - 1) * limit,
    )

    return response({
        "incidents": incidents,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": (
            (total + limit - 1) // limit
        ),
        "hasNextPage": page * limit < total,
        "generatedAt": timestamp(),
    })


# ============================================================
# INCIDENT INTELLIGENCE
# ============================================================

@router.get("/incidents/{incident_id}")
async def get_incident(
    incident_id: UUID,
    admin: AdminUser,
):
    db = get_database()

    rows = await db.select(
        "recovery_incidents",
        columns=(
            INCIDENT_COLUMNS
            + ",diagnosis,recovery_plan,"
            "simulation_result,guardian_result,"
            "verification_result"
        ),
        filters={
            **SAFE_FILTERS,
            "id": f"eq.{incident_id}",
        },
        limit=1,
    )

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Recovery incident not found.",
        )

    incident = rows[0]

    events = await db.select(
        "recovery_events",
        columns=EVENT_COLUMNS,
        filters={
            "recovery_id": f"eq.{incident_id}",
            "is_simulated": "eq.true",
        },
        order="sequence_number.asc",
        limit=100,
    )

    evidence = await db.select(
        "recovery_evidence",
        columns=(
            "id,event_id,evidence_type,"
            "evidence_source,evidence_hash,"
            "schema_version,attempt_number,"
            "collected_at"
        ),
        filters={
            "recovery_id": f"eq.{incident_id}",
            "is_simulated": "eq.true",
        },
        order="collected_at.asc",
        limit=100,
    )

    passports = await db.select(
        "recovery_passports",
        columns=(
            "id,passport_number,status,"
            "content_hash,verified_at"
        ),
        filters={
            **SAFE_FILTERS,
            "recovery_id": f"eq.{incident_id}",
            "status": "eq.verified",
        },
        limit=1,
    )

    return response({
        "incident": incident,
        "events": events,
        "evidence": evidence,
        "passport": passports[0] if passports else None,
        "recoveryDurationMs": duration_ms(incident),
        "generatedAt": timestamp(),
    })


# ============================================================
# RECENT AGENT ACTIVITY
# ============================================================

@router.get("/activity")
async def get_activity(
    admin: AdminUser,
    limit: int = Query(default=30, ge=1, le=100),
):
    db = get_database()

    events = await db.select(
        "recovery_events",
        columns=EVENT_COLUMNS,
        filters={
            "is_simulated": "eq.true",
        },
        order="created_at.desc",
        limit=limit,
    )

    return response({
        "events": events,
        "count": len(events),
        "generatedAt": timestamp(),
    })


@router.get("/customers")
async def admin_list_customers(admin: AdminUser, limit: int = Query(default=50, ge=1, le=100)):
    db = get_database()
    rows = await db.select("profiles", columns="id,full_name,email,phone", filters={"role": "eq.customer"}, order="created_at.desc", limit=limit)
    return response({"customers": rows, "generatedAt": timestamp()})

@router.get("/orders")
async def admin_list_orders(admin: AdminUser, limit: int = Query(default=50, ge=1, le=100)):
    db = get_database()
    rows = await db.select("orders", columns="id,order_number,user_id,status,created_at,checkout_id,total_minor,currency,recovery_id", order="created_at.desc", limit=limit)
    from uuid import UUID
    from app.services.checkout.response_service import get_checkout_response_service
    from app.repositories.checkout_repository import get_checkout_repository
    service = get_checkout_response_service()
    repository = get_checkout_repository()
    profiles = {}
    for row in rows:
        uid = str(UUID(row["user_id"]))
        if uid not in profiles:
            profiles[uid] = await db.select_one(table="profiles", columns="full_name,email", filters={"id": f"eq.{uid}"}) or {}
        row["customer_name"] = profiles[uid].get("full_name") or "Unknown customer"
        row["customer_email"] = profiles[uid].get("email")
        items = await service.load_order_items(UUID(row["id"]), UUID(uid))
        row["products"] = ", ".join(f"{item['product_snapshot']['name']} × {item['quantity']}" for item in items)
        payment = await repository.get_checkout_payment(UUID(row["checkout_id"]), UUID(uid))
        row["payment_method"] = None
        row["payment_status"] = None
        if payment is not None:
            verified = service.serialize_payment(payment, row, UUID(uid))
            row["payment_method"] = verified["method"]
            row["payment_status"] = verified["status"]
        row["amount"] = f"{row['currency']} {row['total_minor'] / 100:,.2f}"
        row["recovery_reference"] = "Linked" if row.get("recovery_id") else "None"
    return response({"orders": rows, "generatedAt": timestamp()})
