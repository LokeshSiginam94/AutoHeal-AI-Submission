
import asyncio
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse

from app.db.client import get_database
from app.security.authorization import CustomerUser


router = APIRouter(
    prefix="/recovery",
    tags=["Customer Recovery"],
)


# ============================================================
# AUTOHEAL AI 3.0
# CUSTOMER RECOVERY API
# Read-only, account-scoped, simulated transactions
# ============================================================


STATUS_MAP = {
    "detected": "detected",
    "diagnosing": "diagnosing",
    "planning": "planning",
    "simulating": "planning",
    "awaiting_approval": "awaiting_approval",
    "recovering": "healing",
    "verifying": "verifying",
    "resolved": "recovered",
    "retry_scheduled": "detected",
    "manual_review": "escalated",
    "failed": "failed",
}


TERMINAL = {
    "resolved",
    "manual_review",
    "failed",
}


STAGES = {
    "detection": (
        "detected", 10,
        "Issue detected",
        "A transaction issue has been identified.",
    ),
    "evidence_collection": (
        "diagnosing", 20,
        "Checking transaction",
        "Transaction records are being checked.",
    ),
    "diagnosis": (
        "diagnosing", 30,
        "Investigating issue",
        "The recovery engine is investigating the issue.",
    ),
    "planning": (
        "planning", 40,
        "Preparing recovery",
        "A recovery plan is being prepared.",
    ),
    "simulation": (
        "planning", 50,
        "Testing recovery plan",
        "The proposed recovery is being simulated.",
    ),
    "guardian": (
        "awaiting_approval", 60,
        "Safety review",
        "The recovery plan is undergoing safety checks.",
    ),
    "execution": (
        "healing", 75,
        "Restoring transaction",
        "The recovery engine is restoring the transaction.",
    ),
    "verification": (
        "verifying", 90,
        "Verifying recovery",
        "The recovery outcome is being independently checked.",
    ),
    "completed": (
        "recovered", 100,
        "Recovery completed",
        "Your transaction has been successfully recovered.",
    ),
    "escalation": (
        "escalated", 0,
        "Specialist review",
        "The transaction requires further review.",
    ),
}


WORKFLOWS = {
    "payment_success_order_missing": "checkout",
    "payment_outcome_unknown": "payment",
    "order_outcome_unknown": "order",
    "inventory_inconsistency": "inventory",
    "interrupted_checkout": "checkout",
    "unknown_failure": "checkout",
}


INCIDENT_COLUMNS = (
    "id,checkout_id,user_id,order_id,"
    "incident_type,severity,status,recovery_stage,"
    "guardian_decision,verification_status,"
    "customer_action_required,manual_review_required,"
    "detected_at,resolved_at,updated_at,"
    "is_simulated,real_money_moved"
)


def response(data):

    return JSONResponse(
        content={
            "success": True,
            "message": "Recovery information retrieved.",
            "data": data,
        },
        headers={
            "Cache-Control": "no-store",
            "Pragma": "no-cache",
        },
    )


def owner_filters(user_id):

    return {
        "user_id": f"eq.{user_id}",
        "is_simulated": "eq.true",
        "real_money_moved": "eq.false",
    }


def workflow_for(row):

    return WORKFLOWS.get(
        row["incident_type"],
        "checkout",
    )


def stage_details(row):

    status = row["status"]

    if status == "resolved":
        return STAGES["completed"]

    if status == "manual_review":
        return STAGES["escalation"]

    if status == "failed":
        return (
            "failed", 0,
            "Recovery unsuccessful",
            "Further transaction review is required.",
        )

    if status == "retry_scheduled":
        return (
            "detected", 10,
            "Recovery retry scheduled",
            "The recovery engine will retry safely.",
        )

    return STAGES[row["recovery_stage"]]


async def load_incident(incident_id, user_id):

    filters = owner_filters(user_id)
    filters["id"] = f"eq.{incident_id}"

    rows = await get_database().select(
        "recovery_incidents",
        columns=INCIDENT_COLUMNS,
        filters=filters,
        limit=2,
    )

    if len(rows) != 1:
        raise HTTPException(
            status_code=404,
            detail="Recovery incident not found.",
        )

    return rows[0]


async def load_events(row):

    events = await get_database().select(
        "recovery_events",
        columns=(
            "id,recovery_stage,event_type,"
            "sequence_number,created_at"
        ),
        filters={
            "recovery_id": f"eq.{row['id']}",
            "user_id": f"eq.{row['user_id']}",
            "customer_visible": "eq.true",
            "is_simulated": "eq.true",
        },
        order="sequence_number.asc",
        limit=500,
    )

    result = []

    for event in events:

        stage = event["recovery_stage"]

        if stage not in STAGES:
            continue

        status, progress, title, message = STAGES[stage]

        event_labels = {
            "incident_detected": (
                "Transaction issue detected",
                "An interrupted transaction was identified.",
            ),
            "evidence_collection_started": (
                "Evidence collection started",
                "The recovery engine started collecting transaction evidence.",
            ),
            "evidence_collected": (
                "Transaction evidence collected",
                "Transaction evidence was collected for diagnosis.",
            ),
            "diagnosis_completed": (
                "Diagnosis completed",
                "The recovery engine completed its diagnosis.",
            ),
            "plan_generated": (
                "Recovery plan generated",
                "A proposed recovery plan was recorded.",
            ),
            "simulation_started": (
                "Recovery simulation",
                "A recovery simulation event was recorded before safety approval.",
            ),
            "guardian_approved": (
                "Guardian safety approval",
                "The Guardian approved the recovery plan.",
            ),
            "verification_passed": (
                "Independent verification passed",
                "The recovered transaction passed independent verification.",
            ),
            "recovery_resolved": (
                "Recovery completed",
                "The recovery was successfully resolved.",
            ),
        }

        event_type = event["event_type"]

        if event_type in event_labels:
            title, message = event_labels[event_type]

        if event_type == "guardian_approved":
            status = "healing"
            progress = 60

        if event["event_type"] == "verification_failed":
            status = "escalated"
            progress = 0
            title = "Verification requires review"
            message = "The recovery requires further review."

        if stage == "completed" and (
            row["status"] != "resolved"
            or row["verification_status"] != "passed"
            or row["guardian_decision"] != "approved"
        ):
            continue

        result.append({
            "id": event["id"],
            "stage": stage,
            "status": status,
            "progress": progress,
            "title": title,
            "description": message,
            "timestamp": event["created_at"],
        })

    return result


def customer_recovery_updated_at(row):
    from datetime import datetime

    updated = row["updated_at"]
    resolved = row.get("resolved_at")

    if row.get("status") != "resolved" or not resolved:
        return updated

    if row.get("verification_status") != "passed":
        return updated

    if row.get("guardian_decision") != "approved":
        return updated

    if not row.get("order_id"):
        return updated

    try:
        updated_dt = datetime.fromisoformat(
            updated.replace("Z", "+00:00")
        )

        resolved_dt = datetime.fromisoformat(
            resolved.replace("Z", "+00:00")
        )

        detected_dt = datetime.fromisoformat(
            row["detected_at"].replace("Z", "+00:00")
        )

        if any(
            value.utcoffset() is None
            for value in (
                updated_dt,
                resolved_dt,
                detected_dt,
            )
        ):
            return updated

        if updated_dt < detected_dt:
            return updated

        if resolved_dt < detected_dt:
            return updated

        difference = (
            resolved_dt - updated_dt
        ).total_seconds()

        # Compatibility for minor timestamp skew.
        # Original database evidence remains unchanged.
        if 0 < difference <= 0.1:
            return resolved

    except (ValueError, TypeError, AttributeError, KeyError):
        return updated

    return updated


async def serialize_incident(row):

    status, progress, title, message = stage_details(row)

    if row["status"] == "resolved" and (
        row["verification_status"] != "passed"
        or row["guardian_decision"] != "approved"
        or not row["order_id"]
        or not row["resolved_at"]
    ):
        raise HTTPException(
            status_code=409,
            detail="Recovery integrity check failed.",
        )

    events = await load_events(row)

    timeline = [
        {
            "id": event["id"],
            "status": event["status"],
            "stage": event["stage"],
            "title": event["title"],
            "description": event["description"],
            "timestamp": event["timestamp"],
        }
        for event in events
    ]

    return {
        "id": row["id"],
        "incidentNumber": (
            "AHI-" + row["id"].replace("-", "").upper()
        ),
        "workflow": workflow_for(row),
        "paymentSuccessOrderMissing": (
            row["incident_type"] == "payment_success_order_missing"
            and row["is_simulated"] is True
            and row["real_money_moved"] is False
        ),
        "severity": row["severity"],
        "status": STATUS_MAP[row["status"]],
        "stage": row["recovery_stage"],
        "orderId": row["order_id"],
        "cartId": None,
        "title": title,
        "customerMessage": message,
        "progress": progress,
        "customerActionRequired": row[
            "customer_action_required"
        ],
        "timeline": timeline,
        "detectedAt": row["detected_at"],
        "resolvedAt": row["resolved_at"],
        "updatedAt": customer_recovery_updated_at(row),
    }


def apply_filters(
    user_id,
    status=None,
    workflow=None,
    severity=None,
    order_id=None,
    cart_id=None,
    terminal_only=False,
):

    filters = owner_filters(user_id)

    statuses = set(STATUS_MAP)

    if terminal_only:
        statuses &= TERMINAL

    if status:
        statuses &= {
            key
            for key, value in STATUS_MAP.items()
            if value == status
        }

    if not statuses:
        return None

    filters["status"] = (
        "in.(" + ",".join(sorted(statuses)) + ")"
    )

    if workflow:

        incident_types = [
            key
            for key, value in WORKFLOWS.items()
            if value == workflow
        ]

        if not incident_types:
            return None

        filters["incident_type"] = (
            "in.(" + ",".join(incident_types) + ")"
        )

    if severity:

        if severity not in {
            "low", "medium", "high", "critical"
        }:
            raise HTTPException(
                status_code=422,
                detail="Invalid severity.",
            )

        filters["severity"] = f"eq.{severity}"

    if order_id:
        filters["order_id"] = f"eq.{order_id}"

    # The current incident schema has no cart reference.
    if cart_id:
        return None

    return filters


async def list_incidents(
    filters,
    page,
    limit,
):

    if filters is None:

        return {
            "incidents": [],
            "total": 0,
            "page": page,
            "limit": limit,
            "hasNextPage": False,
        }

    database = get_database()

    total = await database.count(
        "recovery_incidents",
        filters=filters,
    )

    rows = await database.select(
        "recovery_incidents",
        columns=INCIDENT_COLUMNS,
        filters=filters,
        order="detected_at.desc,id.desc",
        limit=limit,
        offset=(page - 1) * limit,
    )

    # AUTOHEAL_RECOVERY_HISTORY_CONCURRENCY_V1
    incidents = []
    concurrency = 4

    for start in range(0, len(rows), concurrency):
        batch = rows[start:start + concurrency]

        results = await asyncio.gather(
            *(
                serialize_incident(row)
                for row in batch
            ),
            return_exceptions=True,
        )

        for result in results:
            if isinstance(result, BaseException):
                raise result

        incidents.extend(results)

    return {
        "incidents": incidents,
        "total": total,
        "page": page,
        "limit": limit,
        "hasNextPage": page * limit < total,
    }


# ============================================================
# 1. CUSTOMER INCIDENT LIST
# ============================================================


@router.get("/incidents")
async def get_incidents(
    customer: CustomerUser,
    page: int = Query(1, ge=1, le=1000),
    limit: int = Query(10, ge=1, le=100),
    status: str | None = None,
    workflow: str | None = None,
    severity: str | None = None,
    orderId: UUID | None = None,
    cartId: UUID | None = None,
):

    filters = apply_filters(
        customer.id,
        status,
        workflow,
        severity,
        orderId,
        cartId,
    )

    return response(
        await list_incidents(
            filters, page, limit
        )
    )


# ============================================================
# 2. ACTIVE INCIDENTS
# ============================================================


@router.get("/incidents/active")
async def get_active_incidents(
    customer: CustomerUser,
):

    filters = owner_filters(customer.id)

    filters["status"] = (
        "not.in.(resolved,manual_review,failed)"
    )

    result = await list_incidents(
        filters, 1, 100
    )

    return response(result["incidents"])


# ============================================================
# 3. RECOVERY HISTORY
# ============================================================


@router.get("/incidents/history")
async def get_history(
    customer: CustomerUser,
    page: int = Query(1, ge=1, le=1000),
    limit: int = Query(10, ge=1, le=100),
):

    filters = apply_filters(
        customer.id,
        terminal_only=True,
    )

    return response(
        await list_incidents(
            filters, page, limit
        )
    )


# ============================================================
# 4. INCIDENT DETAILS
# ============================================================


@router.get("/incidents/{incident_id}")
async def get_incident(
    incident_id: UUID,
    customer: CustomerUser,
):

    row = await load_incident(
        incident_id, customer.id
    )

    return response(
        await serialize_incident(row)
    )


# ============================================================
# 5. LIGHTWEIGHT STATUS
# ============================================================


@router.get("/incidents/{incident_id}/status")
async def get_status(
    incident_id: UUID,
    customer: CustomerUser,
):

    row = await load_incident(
        incident_id, customer.id
    )

    _, progress, _, message = stage_details(row)

    if row["status"] == "resolved" and (
        row["verification_status"] != "passed"
        or row["guardian_decision"] != "approved"
        or not row["order_id"]
        or not row["resolved_at"]
    ):
        raise HTTPException(
            status_code=409,
            detail="Recovery integrity check failed.",
        )

    return response({
        "incidentId": row["id"],
        "paymentSuccessOrderMissing": (
            row["incident_type"] == "payment_success_order_missing"
            and row["is_simulated"] is True
            and row["real_money_moved"] is False
        ),
        "status": STATUS_MAP[row["status"]],
        "progress": progress,
        "message": message,
        "customerActionRequired": row[
            "customer_action_required"
        ],
        "updatedAt": row["updated_at"],
    })


# ============================================================
# 6. CUSTOMER TIMELINE
# ============================================================


@router.get("/incidents/{incident_id}/timeline")
async def get_timeline(
    incident_id: UUID,
    customer: CustomerUser,
):

    row = await load_incident(
        incident_id, customer.id
    )

    incident = await serialize_incident(row)

    return response(incident["timeline"])


# ============================================================
# 7. CUSTOMER EVENT STREAM
# ============================================================


@router.get("/incidents/{incident_id}/events")
async def get_events(
    incident_id: UUID,
    customer: CustomerUser,
):

    row = await load_incident(
        incident_id, customer.id
    )

    events = await load_events(row)

    return response([
        {
            "id": event["id"],
            "incidentId": row["id"],
            "status": event["status"],
            "progress": event["progress"],
            "message": event["description"],
            "timestamp": event["timestamp"],
        }
        for event in events
    ])


# ============================================================
# 8. INDEPENDENT VERIFICATION
# ============================================================


@router.get("/incidents/{incident_id}/verification")
async def get_verification(
    incident_id: UUID,
    customer: CustomerUser,
):

    row = await load_incident(
        incident_id, customer.id
    )

    filters = owner_filters(customer.id)
    filters["id"] = f"eq.{incident_id}"

    records = await get_database().select(
        "recovery_incidents",
        columns="verification_result",
        filters=filters,
        limit=1,
    )

    if not records:
        raise HTTPException(
            status_code=404,
            detail="Recovery incident not found.",
        )

    result = records[0].get(
        "verification_result"
    )

    if not result:
        return response(None)

    from app.schemas.recovery import (
        RecoveryVerificationResult,
    )

    try:

        verified = (
            RecoveryVerificationResult.model_validate(
                result
            )
        )

    except ValueError:

        raise HTTPException(
            status_code=409,
            detail="Invalid verification evidence.",
        )

    if str(verified.recoveryId) != row["id"]:
        raise HTTPException(
            status_code=409,
            detail="Verification identity mismatch.",
        )

    checks = [
        {
            "name": name,
            "passed": passed is True,
            "message": (
                "Check passed"
                if passed is True
                else "Check not passed"
            ),
        }
        for name, passed in verified.checks.items()
    ]

    if verified.passed != all(
        check["passed"] for check in checks
    ):
        raise HTTPException(
            status_code=409,
            detail="Inconsistent verification evidence.",
        )

    return response({
        "passed": verified.passed,
        "checks": checks,
        "verifiedAt": verified.verifiedAt.isoformat(),
    })


# ============================================================
# 9. CUSTOMER RECOVERY SUMMARY
# ============================================================


@router.get("/customer-summary")
async def get_summary(
    customer: CustomerUser,
):

    database = get_database()

    base = owner_filters(customer.id)

    async def count_status(expression):

        return await database.count(
            "recovery_incidents",
            filters={
                **base,
                "status": expression,
            },
        )

    # AUTOHEAL_RECOVERY_SUMMARY_PARALLEL_V1
    (
        total,
        active,
        recovered,
        failed,
        escalated,
        passports,
    ) = await asyncio.gather(
        database.count(
            "recovery_incidents",
            filters=base,
        ),
        count_status(
            "not.in.(resolved,manual_review,failed)"
        ),
        count_status("eq.resolved"),
        count_status("eq.failed"),
        count_status("eq.manual_review"),
        database.count(
            "recovery_passports",
            filters={
                **base,
                "status": "eq.verified",
            },
        ),
    )

    return response({
        "totalIncidents": total,
        "activeIncidents": active,
        "recoveredIncidents": recovered,
        "failedIncidents": failed,
        "escalatedIncidents": escalated,
        "rolledBackIncidents": 0,
        "verifiedPassports": passports,
        "averageRecoveryDurationMs": None,
        "updatedAt": datetime.now(
            timezone.utc
        ).isoformat(),
    })
