
from datetime import datetime, timezone
from functools import lru_cache
from math import ceil
from uuid import UUID

from app.db.client import get_database

from app.schemas.passport import (
    AdminRecoveryPassport,
    CustomerRecoveryPassport,
    PassportGenerationResult,
    PassportIntegrityResponse,
    PassportListResponse,
    PassportSummary,
)


# ============================================================
# AUTOHEAL AI 3.0
# RECOVERY PASSPORT SERVICE
# ============================================================


class PassportServiceError(RuntimeError):
    pass


class PassportNotFoundError(PassportServiceError):
    pass


class PassportIntegrityError(PassportServiceError):
    pass


class RecoveryPassportService:

    TABLE = "recovery_passports"

    REQUIRED_CHECKS = frozenset({
        "checkoutCompleted",
        "singlePayment",
        "singleCapture",
        "paymentVerified",
        "singleOrder",
        "orderConfirmed",
        "paymentOrderLinked",
        "financialConsistency",
        "orderItemsVerified",
        "inventoryConsumed",
        "recoveryIdentityVerified",
        "guardianEvidenceVerified",
        "simulatedOnly",
    })

    CUSTOMER_STAGES = {
        "detection": (
            "Issue detected",
            "A transaction issue was detected."
        ),
        "evidence_collection": (
            "Transaction reviewed",
            "Existing transaction records were reviewed."
        ),
        "diagnosis": (
            "Issue identified",
            "The recovery engine identified the issue."
        ),
        "planning": (
            "Recovery prepared",
            "A recovery plan was prepared."
        ),
        "simulation": (
            "Recovery simulated",
            "The recovery plan was tested."
        ),
        "guardian": (
            "Safety checks completed",
            "Recovery safety checks were performed."
        ),
        "execution": (
            "Recovery performed",
            "The authorized recovery action was processed."
        ),
        "verification": (
            "Recovery checked",
            "The recovery outcome was independently checked."
        ),
        "completed": (
            "Recovery completed",
            "Your simulated order recovery was verified."
        ),
    }

    def __init__(self, database=None):

        self._database = database

    @property
    def database(self):

        if self._database is not None:
            return self._database

        return get_database()

    # ========================================================
    # INPUT VALIDATION
    # ========================================================

    @staticmethod
    def validate_uuid(value):

        try:
            return str(UUID(str(value)))

        except (ValueError, TypeError, AttributeError):
            raise PassportServiceError(
                "Invalid identifier"
            ) from None

    @staticmethod
    def validate_pagination(page, limit):

        if type(page) is not int or page < 1:
            raise PassportServiceError(
                "Invalid page number"
            )

        if (
            type(limit) is not int
            or limit < 1
            or limit > 100
        ):
            raise PassportServiceError(
                "Limit must be between 1 and 100"
            )

        if (page - 1) * limit > 100000:
            raise PassportServiceError(
                "Pagination offset exceeds maximum"
            )

    # ========================================================
    # DATABASE ACCESS
    # ========================================================

    async def load_record(
        self,
        *,
        passport_id=None,
        recovery_id=None,
        order_id=None,
        user_id=None,
    ):

        identifiers = {
            "id": passport_id,
            "recovery_id": recovery_id,
            "order_id": order_id,
        }

        supplied = {
            key: value
            for key, value in identifiers.items()
            if value is not None
        }

        if len(supplied) != 1:
            raise PassportServiceError(
                "Exactly one Passport identifier is required"
            )

        filters = {
            key: f"eq.{self.validate_uuid(value)}"
            for key, value in supplied.items()
        }

        if user_id is not None:

            filters["user_id"] = (
                f"eq.{self.validate_uuid(user_id)}"
            )

        records = await self.database.select(
            self.TABLE,
            columns="*",
            filters=filters,
            limit=2,
        )

        if not records:
            raise PassportNotFoundError(
                "Recovery Passport not found"
            )

        if len(records) != 1:
            raise PassportIntegrityError(
                "Multiple Passport records found"
            )

        record = records[0]

        if not isinstance(record, dict):
            raise PassportIntegrityError(
                "Invalid Passport record"
            )

        for key, value in supplied.items():

            if str(record.get(key)) != (
                self.validate_uuid(value)
            ):
                raise PassportIntegrityError(
                    "Passport identity mismatch"
                )

        if user_id is not None:

            if str(record.get("user_id")) != (
                self.validate_uuid(user_id)
            ):
                raise PassportNotFoundError(
                    "Recovery Passport not found"
                )

        return record

    # ========================================================
    # DATABASE HASH VERIFICATION
    # ========================================================

    @staticmethod
    def normalize_timestamp(value):

        if not isinstance(value, str):
            raise PassportIntegrityError(
                "Invalid stored timestamp"
            )

        try:

            timestamp = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )

            if timestamp.utcoffset() is None:
                raise ValueError("Missing timezone")

            # AUTOHEAL_POSTGRES_TIMESTAMP_V1
            # Match PostgreSQL JSONB timestamp serialization.
            utc_timestamp = timestamp.astimezone(timezone.utc)

            result = utc_timestamp.strftime(
                "%Y-%m-%dT%H:%M:%S"
            )

            if utc_timestamp.microsecond:
                fraction = (
                    f"{utc_timestamp.microsecond:06d}"
                    .rstrip("0")
                )
                result += "." + fraction

            return result + "+00:00" 

        except ValueError:

            raise PassportIntegrityError(
                "Invalid Passport timestamp"
            ) from None

    async def verify_content_hash(self, record):


        # DATABASE_PASSPORT_INTEGRITY_V2
        database_verification = await self.database.rpc(
            "verify_recovery_passport_integrity",
            {
                "p_passport_id": str(record["id"]),
                "p_user_id": str(record["user_id"]),
            },
        )

        if not isinstance(database_verification, dict):
            raise PassportIntegrityError(
                "Invalid database verification response."
            )

        if (
            database_verification.get("success") is not True
            or database_verification.get(
                "integrityVerified"
            ) is not True
            or database_verification.get(
                "contentHash"
            ) != record.get("content_hash")
            or database_verification.get(
                "passportId"
            ) != str(record["id"])
            or database_verification.get(
                "algorithm"
            ) != "SHA-256"
            or database_verification.get(
                "isSimulated"
            ) is not True
            or database_verification.get(
                "realMoneyMoved"
            ) is not False
        ):
            raise PassportIntegrityError(
                "Database Passport integrity verification failed."
            )

        payload = dict(record)

        for field in ("verified_at", "created_at"):

            payload[field] = self.normalize_timestamp(
                payload[field]
            )

        result = await self.database.rpc(
            "calculate_passport_hash",
            {
                "p_payload": payload,
            },
        )

        if not isinstance(result, str):
            raise PassportIntegrityError(
                "Invalid database hash response"
            )

        if result != record.get("content_hash"):
            raise PassportIntegrityError(
                "Passport content integrity failed"
            )

        return True

    # ========================================================
    # SAFETY VALIDATION
    # ========================================================

    def validate_record(self, record):

        if record.get("status") != "verified":
            raise PassportIntegrityError(
                "Passport is not verified"
            )

        if record.get("is_simulated") is not True:
            raise PassportIntegrityError(
                "Non-simulated Passport rejected"
            )

        if record.get("real_money_moved") is not False:
            raise PassportIntegrityError(
                "Real payment Passport rejected"
            )

        if record.get("schema_version") != 1:
            raise PassportIntegrityError(
                "Unsupported Passport schema version"
            )

        if record.get("hash_algorithm") != "SHA-256":
            raise PassportIntegrityError(
                "Unsupported hash algorithm"
            )

        for field in (
            "payment_count",
            "capture_count",
            "order_count",
        ):

            value = record.get(field)

            if type(value) is not int or value != 1:
                raise PassportIntegrityError(
                    "Duplicate transaction evidence detected"
                )

        guardian = record.get("guardian")
        verification = record.get("verification")
        execution = record.get("execution")

        if not all(
            isinstance(value, dict)
            for value in (
                guardian,
                verification,
                execution,
            )
        ):
            raise PassportIntegrityError(
                "Recovery evidence is incomplete"
            )

        if guardian.get("approved") is not True:
            raise PassportIntegrityError(
                "Guardian approval missing"
            )

        if verification.get("passed") is not True:
            raise PassportIntegrityError(
                "Independent verification missing"
            )

        if execution.get(
            "originalPaymentPreserved"
        ) is not True:
            raise PassportIntegrityError(
                "Original payment preservation failed"
            )

        if execution.get(
            "additionalPaymentCreated"
        ) is not False:
            raise PassportIntegrityError(
                "Additional payment detected"
            )

        if execution.get(
            "inventoryConsumed"
        ) is not True:
            raise PassportIntegrityError(
                "Inventory verification failed"
            )

        checks = verification.get("checks")

        if not isinstance(checks, dict):
            raise PassportIntegrityError(
                "Verification checks missing"
            )

        if not self.REQUIRED_CHECKS.issubset(checks):
            raise PassportIntegrityError(
                "Required verification checks missing"
            )

        if any(
            value is not True
            for value in checks.values()
        ):
            raise PassportIntegrityError(
                "One or more safety checks failed"
            )

        for field, key in (
            ("checkout_id", "checkoutId"),
            ("payment_id", "paymentId"),
            ("order_id", "orderId"),
        ):

            if str(record.get(field)) != str(
                execution.get(key)
            ):
                raise PassportIntegrityError(
                    "Execution identity mismatch"
                )

        timeline = record.get("timeline")
        evidence = record.get("evidence_references")

        if not isinstance(timeline, list) or not timeline:
            raise PassportIntegrityError(
                "Recovery timeline missing"
            )

        if not isinstance(evidence, list) or len(evidence) < 2:
            raise PassportIntegrityError(
                "Recovery evidence missing"
            )

    # ========================================================
    # COMMON SERIALIZATION
    # ========================================================

    def build_summary(self, record):

        execution = record["execution"]

        return {
            "id": record["id"],
            "passportNumber": record["passport_number"],
            "recoveryId": record["recovery_id"],
            "checkoutId": record["checkout_id"],
            "orderId": record["order_id"],
            "status": record["status"],
            "incidentType": record["incident_type"],
            "schemaVersion": record["schema_version"],
            "recoveryDurationMs": (
                record["recovery_duration_ms"]
            ),
            "customerSummary": record["customer_summary"],

            "financialIntegrity": {
                "currency": record["currency"],
                "recoveredAmountMinor": (
                    record["recovered_amount_minor"]
                ),
                "paymentCount": record["payment_count"],
                "captureCount": record["capture_count"],
                "orderCount": record["order_count"],
                "originalPaymentPreserved": (
                    execution["originalPaymentPreserved"]
                ),
                "additionalPaymentCreated": (
                    execution["additionalPaymentCreated"]
                ),
                "isSimulated": record["is_simulated"],
                "realMoneyMoved": record["real_money_moved"],
            },

            "integrity": {
                "algorithm": record["hash_algorithm"],
                "contentHash": record["content_hash"],
                "integrityVerified": True,
            },

            "verifiedAt": record["verified_at"],
            "createdAt": record["created_at"],
            "isSimulated": record["is_simulated"],
            "realMoneyMoved": record["real_money_moved"],
        }

    async def validate_and_verify(self, record):

        self.validate_record(record)

        await self.verify_content_hash(record)

    # ========================================================
    # CUSTOMER SERIALIZATION
    # ========================================================

    def build_customer_timeline(self, record):

        timeline = []

        for event in record["timeline"]:

            if event.get("customerVisible") is not True:
                continue

            stage = event.get("stage")

            if stage not in self.CUSTOMER_STAGES:
                continue

            title, description = (
                self.CUSTOMER_STAGES[stage]
            )

            timeline.append({
                "id": event["id"],
                "title": title,
                "description": description,
                "stage": stage,
                "timestamp": event["timestamp"],
            })

        return timeline

    async def get_customer_passport(
        self,
        *,
        user_id,
        passport_id=None,
        recovery_id=None,
        order_id=None,
    ):

        user_id = self.validate_uuid(user_id)

        record = await self.load_record(
            passport_id=passport_id,
            recovery_id=recovery_id,
            order_id=order_id,
            user_id=user_id,
        )

        await self.validate_and_verify(record)

        payload = self.build_summary(record)

        payload["verification"] = {
            "guardianApproved": (
                record["guardian"]["approved"]
            ),
            "independentVerificationPassed": (
                record["verification"]["passed"]
            ),
            "inventoryConsumed": (
                record["execution"]["inventoryConsumed"]
            ),
            "checks": record["verification"]["checks"],
            "verifiedAt": record["verified_at"],
        }

        payload["timeline"] = (
            self.build_customer_timeline(record)
        )

        return CustomerRecoveryPassport.model_validate(
            payload
        )

    # ========================================================
    # ADMIN SERIALIZATION
    # ========================================================

    async def get_admin_passport(
        self,
        *,
        passport_id=None,
        recovery_id=None,
        order_id=None,
    ):

        record = await self.load_record(
            passport_id=passport_id,
            recovery_id=recovery_id,
            order_id=order_id,
        )

        await self.validate_and_verify(record)

        payload = self.build_summary(record)

        payload.update({
            "userId": record["user_id"],
            "paymentId": record["payment_id"],
            "incidentVersion": record["incident_version"],
            "rootCause": record["root_cause"],
            "diagnosis": record["diagnosis"],
            "recoveryPlan": record["recovery_plan"],
            "simulation": record["simulation"],
            "guardian": record["guardian"],
            "execution": record["execution"],
            "verification": record["verification"],
            "timeline": record["timeline"],
            "evidenceReferences": (
                record["evidence_references"]
            ),
        })

        return AdminRecoveryPassport.model_validate(
            payload
        )

    # ========================================================
    # PASSPORT LISTS
    # ========================================================

    async def _list_passports(
        self,
        *,
        user_id=None,
        page=1,
        limit=20,
    ):

        self.validate_pagination(page, limit)

        filters = {
            "status": "eq.verified",
            "is_simulated": "eq.true",
            "real_money_moved": "eq.false",
        }

        if user_id is not None:

            filters["user_id"] = (
                f"eq.{self.validate_uuid(user_id)}"
            )

        total = await self.database.count(
            self.TABLE,
            filters=filters,
        )

        records = await self.database.select(
            self.TABLE,
            columns="*",
            filters=filters,
            order="created_at.desc,id.desc",
            limit=limit,
            offset=(page - 1) * limit,
        )

        passports = []

        for record in records:

            if user_id is not None:

                if str(record.get("user_id")) != user_id:
                    raise PassportIntegrityError(
                        "Passport ownership mismatch"
                    )

            await self.validate_and_verify(record)

            passports.append(
                PassportSummary.model_validate(
                    self.build_summary(record)
                )
            )

        total_pages = ceil(total / limit)

        return PassportListResponse(
            passports=passports,
            total=total,
            page=page,
            limit=limit,
            totalPages=total_pages,
            hasNextPage=page < total_pages,
        )

    async def list_customer_passports(
        self,
        *,
        user_id,
        page=1,
        limit=20,
    ):

        return await self._list_passports(
            user_id=self.validate_uuid(user_id),
            page=page,
            limit=limit,
        )

    async def list_admin_passports(
        self,
        *,
        page=1,
        limit=20,
    ):

        return await self._list_passports(
            page=page,
            limit=limit,
        )

    # ========================================================
    # PASSPORT GENERATION
    # ========================================================

    async def generate_passport(
        self,
        *,
        recovery_id,
        user_id,
    ):

        recovery_id = self.validate_uuid(recovery_id)
        user_id = self.validate_uuid(user_id)

        result = await self.database.rpc(
            "generate_recovery_passport",
            {
                "p_recovery_id": recovery_id,
                "p_user_id": user_id,
            },
        )

        generation = (
            PassportGenerationResult.model_validate(
                result
            )
        )

        if str(generation.recoveryId) != recovery_id:
            raise PassportIntegrityError(
                "Generated Passport identity mismatch"
            )

        record = await self.load_record(
            passport_id=generation.passportId,
            user_id=user_id,
        )

        await self.validate_and_verify(record)

        if str(record["recovery_id"]) != recovery_id:
            raise PassportIntegrityError(
                "Generated recovery identity mismatch"
            )

        if record["content_hash"] != generation.contentHash:
            raise PassportIntegrityError(
                "Generated Passport hash mismatch"
            )

        if (
            record["passport_number"]
            != generation.passportNumber
        ):
            raise PassportIntegrityError(
                "Generated Passport number mismatch"
            )

        return generation

    # ========================================================
    # CUSTOMER INTEGRITY VERIFICATION
    # ========================================================

    async def verify_customer_passport(
        self,
        *,
        passport_id,
        user_id,
    ):

        record = await self.load_record(
            passport_id=passport_id,
            user_id=self.validate_uuid(user_id),
        )

        await self.validate_and_verify(record)

        return PassportIntegrityResponse(
            passportId=record["id"],
            passportNumber=record["passport_number"],
            recoveryId=record["recovery_id"],
            integrityVerified=True,
            algorithm=record["hash_algorithm"],
            contentHash=record["content_hash"],
            checkedAt=datetime.now(timezone.utc),
            isSimulated=True,
            realMoneyMoved=False,
        )


# ============================================================
# SERVICE SINGLETON
# ============================================================


@lru_cache(maxsize=1)
def get_recovery_passport_service():

    return RecoveryPassportService()
