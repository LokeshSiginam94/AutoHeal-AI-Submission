"""
AutoHeal AI
Customer Address Repository

Customer-scoped address retrieval and atomic
Supabase RPC address mutations.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from pydantic import ValidationError

from app.core.exceptions import (
    DatabaseException,
)

from app.core.logging import get_logger

from app.db.client import (
    SupabaseDatabaseClient,
    database_client,
)

from app.schemas.address import (
    MAX_SAVED_ADDRESSES,
    CreateAddressRequest,
    UpdateAddressRequest,
    CustomerAddress,
    AddressListResponse,
    AddressDeleteResponse,
)


logger = get_logger(
    "autoheal.repositories.address"
)


ADDRESS_TABLE = "addresses"

CREATE_ADDRESS_FUNCTION = "create_customer_address"

UPDATE_ADDRESS_FUNCTION = "update_customer_address"

DELETE_ADDRESS_FUNCTION = "delete_customer_address"

SET_DEFAULT_ADDRESS_FUNCTION = "set_default_customer_address"


ADDRESS_COLUMNS = ",".join([
    "id",
    "user_id",
    "full_name",
    "phone",
    "email",
    "address_line_1",
    "address_line_2",
    "landmark",
    "city",
    "state",
    "postal_code",
    "country",
    "type",
    "is_default",
    "created_at",
    "updated_at",
])


ALLOWED_ADDRESS_FIELDS = frozenset({
    "fullName",
    "phone",
    "email",
    "addressLine1",
    "addressLine2",
    "landmark",
    "city",
    "state",
    "postalCode",
    "country",
    "type",
    "isDefault",
})


# ============================================
# CUSTOMER ADDRESS REPOSITORY
# ============================================


class AddressRepository:

    def __init__(
        self,
        database: SupabaseDatabaseClient | None = None,
    ) -> None:

        self.database = (
            database
            if database is not None
            else database_client
        )


    # ========================================
    # IDENTITY VALIDATION
    # ========================================

    @staticmethod
    def normalize_uuid(
        value: UUID | str,
    ) -> UUID:

        try:

            normalized = UUID(str(value))

        except (
            ValueError,
            TypeError,
            AttributeError,
        ) as exc:

            raise ValueError(
                "Invalid resource identity."
            ) from exc

        if normalized.int == 0:

            raise ValueError(
                "Resource identity cannot be empty."
            )

        return normalized


    # ========================================
    # CUSTOMER OWNERSHIP FILTER
    # ========================================

    @classmethod
    def build_customer_filter(
        cls,
        customer_id: UUID | str,
    ) -> dict[str, str]:

        normalized_id = cls.normalize_uuid(
            customer_id
        )

        return {
            "user_id": f"eq.{normalized_id}",
        }


    # ========================================
    # SINGLE ADDRESS OWNERSHIP FILTER
    # ========================================

    @classmethod
    def build_address_filter(
        cls,
        customer_id: UUID | str,
        address_id: UUID | str,
    ) -> dict[str, str]:

        normalized_address_id = cls.normalize_uuid(
            address_id
        )

        return {
            **cls.build_customer_filter(
                customer_id
            ),
            "id": f"eq.{normalized_address_id}",
        }


    # ========================================
    # DATABASE RESPONSE MAPPING
    # ========================================

    @classmethod
    def map_address(
        cls,
        record: dict[str, Any],
        customer_id: UUID | str,
        address_id: UUID | str | None = None,
    ) -> CustomerAddress:

        expected_customer_id = cls.normalize_uuid(
            customer_id
        )

        if not isinstance(record, dict):

            raise DatabaseException()

        try:

            address = CustomerAddress.model_validate({
                "id": record["id"],
                "userId": record["user_id"],
                "fullName": record["full_name"],
                "phone": record["phone"],
                "email": record.get("email"),
                "addressLine1": record["address_line_1"],
                "addressLine2": record.get(
                    "address_line_2"
                ),
                "landmark": record.get("landmark"),
                "city": record["city"],
                "state": record["state"],
                "postalCode": record["postal_code"],
                "country": record["country"],
                "type": record["type"],
                "isDefault": record["is_default"],
            })

        except (
            KeyError,
            TypeError,
            ValidationError,
        ) as exc:

            raise DatabaseException() from exc

        if address.userId != expected_customer_id:

            raise DatabaseException()

        if address.id.int == 0:

            raise DatabaseException()

        if address_id is not None:

            expected_address_id = cls.normalize_uuid(
                address_id
            )

            if address.id != expected_address_id:

                raise DatabaseException()

        return address


    # ========================================
    # VALIDATE MUTATION PAYLOAD
    # ========================================

    @staticmethod
    def validate_payload(
        payload: dict[str, Any],
    ) -> dict[str, Any]:

        if not isinstance(payload, dict):

            raise ValueError(
                "Invalid address payload."
            )

        if not payload:

            raise ValueError(
                "Address payload cannot be empty."
            )

        unexpected_fields = (
            set(payload)
            - ALLOWED_ADDRESS_FIELDS
        )

        if unexpected_fields:

            raise ValueError(
                "Protected address fields "
                "cannot be modified."
            )

        return dict(payload)


    # ========================================
    # GET ALL CUSTOMER ADDRESSES
    # ========================================

    async def get_addresses(
        self,
        customer_id: UUID | str,
    ) -> AddressListResponse:

        normalized_id = self.normalize_uuid(
            customer_id
        )

        records = await self.database.select(
            table=ADDRESS_TABLE,
            columns=ADDRESS_COLUMNS,
            filters=self.build_customer_filter(
                normalized_id
            ),
            order=(
                "is_default.desc,"
                "created_at.asc,"
                "id.asc"
            ),
            limit=MAX_SAVED_ADDRESSES + 1,
        )

        if not isinstance(records, list):

            raise DatabaseException()

        if len(records) > MAX_SAVED_ADDRESSES:

            raise DatabaseException()

        addresses = [
            self.map_address(
                record,
                normalized_id,
            )
            for record in records
        ]

        default_address_id = next(
            (
                address.id
                for address in addresses
                if address.isDefault
            ),
            None,
        )

        try:

            return AddressListResponse(
                addresses=addresses,
                total=len(addresses),
                defaultAddressId=default_address_id,
            )

        except ValidationError as exc:

            raise DatabaseException() from exc


    # ========================================
    # GET SINGLE CUSTOMER ADDRESS
    # ========================================

    async def get_address(
        self,
        customer_id: UUID | str,
        address_id: UUID | str,
    ) -> CustomerAddress | None:

        normalized_customer_id = self.normalize_uuid(
            customer_id
        )

        normalized_address_id = self.normalize_uuid(
            address_id
        )

        record = await self.database.select_one(
            table=ADDRESS_TABLE,
            columns=ADDRESS_COLUMNS,
            filters=self.build_address_filter(
                normalized_customer_id,
                normalized_address_id,
            ),
        )

        if record is None:

            return None

        return self.map_address(
            record,
            normalized_customer_id,
            normalized_address_id,
        )


    # ========================================
    # GET DEFAULT CUSTOMER ADDRESS
    # ========================================

    async def get_default_address(
        self,
        customer_id: UUID | str,
    ) -> CustomerAddress | None:

        result = await self.get_addresses(
            customer_id
        )

        return next(
            (
                address
                for address in result.addresses
                if address.isDefault
            ),
            None,
        )


    # ========================================
    # COUNT CUSTOMER ADDRESSES
    # ========================================

    async def count_addresses(
        self,
        customer_id: UUID | str,
    ) -> int:

        result = await self.get_addresses(
            customer_id
        )

        return result.total


    # ========================================
    # CHECK ADDRESS OWNERSHIP
    # ========================================

    async def address_exists(
        self,
        customer_id: UUID | str,
        address_id: UUID | str,
    ) -> bool:

        address = await self.get_address(
            customer_id,
            address_id,
        )

        return address is not None


    # ========================================
    # ATOMIC ADDRESS CREATION
    # ========================================

    async def create_address(
        self,
        customer_id: UUID | str,
        request: CreateAddressRequest,
    ) -> CustomerAddress:

        normalized_id = self.normalize_uuid(
            customer_id
        )

        if not isinstance(
            request,
            CreateAddressRequest,
        ):

            raise TypeError(
                "CreateAddressRequest is required."
            )

        payload = self.validate_payload(
            request.to_database_payload()
        )

        payload = CreateAddressRequest.model_validate(
            payload
        ).to_database_payload()

        result = await self.database.rpc(
            function_name=CREATE_ADDRESS_FUNCTION,
            arguments={
                "p_customer_id": str(normalized_id),
                "p_address": payload,
            },
        )

        address = self.map_address(
            result,
            normalized_id,
        )

        if (
            request.isDefault
            and not address.isDefault
        ):

            raise DatabaseException()

        logger.info(
            "customer_address_created"
        )

        return address


    # ========================================
    # ATOMIC ADDRESS UPDATE
    # ========================================

    async def update_address(
        self,
        customer_id: UUID | str,
        address_id: UUID | str,
        request: UpdateAddressRequest,
    ) -> CustomerAddress:

        normalized_customer_id = self.normalize_uuid(
            customer_id
        )

        normalized_address_id = self.normalize_uuid(
            address_id
        )

        if not isinstance(
            request,
            UpdateAddressRequest,
        ):

            raise TypeError(
                "UpdateAddressRequest is required."
            )

        payload = self.validate_payload(
            request.to_database_payload()
        )

        payload = UpdateAddressRequest.model_validate(
            payload
        ).to_database_payload()

        result = await self.database.rpc(
            function_name=UPDATE_ADDRESS_FUNCTION,
            arguments={
                "p_customer_id": str(
                    normalized_customer_id
                ),
                "p_address_id": str(
                    normalized_address_id
                ),
                "p_address": payload,
            },
        )

        address = self.map_address(
            result,
            normalized_customer_id,
            normalized_address_id,
        )

        # The database controls default-address
        # invariants. A false default flag may
        # be overridden to preserve a default.

        for field, expected_value in payload.items():

            if field == "isDefault":

                if (
                    expected_value is True
                    and not address.isDefault
                ):

                    raise DatabaseException()

                continue

            if getattr(
                address,
                field,
            ) != expected_value:

                raise DatabaseException()

        logger.info(
            "customer_address_updated",
            updated_fields=sorted(payload),
        )

        return address


    # ========================================
    # ATOMIC ADDRESS DELETION
    # ========================================

    async def delete_address(
        self,
        customer_id: UUID | str,
        address_id: UUID | str,
    ) -> AddressDeleteResponse:

        normalized_customer_id = self.normalize_uuid(
            customer_id
        )

        normalized_address_id = self.normalize_uuid(
            address_id
        )

        result = await self.database.rpc(
            function_name=DELETE_ADDRESS_FUNCTION,
            arguments={
                "p_customer_id": str(
                    normalized_customer_id
                ),
                "p_address_id": str(
                    normalized_address_id
                ),
            },
        )

        if not isinstance(result, dict):

            raise DatabaseException()

        if result.get("success") is not True:

            raise DatabaseException()

        try:

            response = AddressDeleteResponse(
                success=True,
                message="Address deleted successfully.",
                deletedAddressId=result[
                    "deletedAddressId"
                ],
                defaultAddressId=result[
                    "defaultAddressId"
                ],
                remainingAddressCount=result[
                    "remainingAddressCount"
                ],
            )

        except (
            KeyError,
            TypeError,
            ValidationError,
        ) as exc:

            raise DatabaseException() from exc

        if (
            response.deletedAddressId
            != normalized_address_id
        ):

            raise DatabaseException()

        logger.info(
            "customer_address_deleted"
        )

        return response


    # ========================================
    # ATOMIC DEFAULT ADDRESS SWITCHING
    # ========================================

    async def set_default_address(
        self,
        customer_id: UUID | str,
        address_id: UUID | str,
    ) -> CustomerAddress:

        normalized_customer_id = self.normalize_uuid(
            customer_id
        )

        normalized_address_id = self.normalize_uuid(
            address_id
        )

        result = await self.database.rpc(
            function_name=SET_DEFAULT_ADDRESS_FUNCTION,
            arguments={
                "p_customer_id": str(
                    normalized_customer_id
                ),
                "p_address_id": str(
                    normalized_address_id
                ),
            },
        )

        address = self.map_address(
            result,
            normalized_customer_id,
            normalized_address_id,
        )

        if not address.isDefault:

            raise DatabaseException()

        logger.info(
            "customer_default_address_updated"
        )

        return address


# ============================================
# GLOBAL REPOSITORY INSTANCE
# ============================================


address_repository = AddressRepository()


def get_address_repository() -> AddressRepository:

    return address_repository


# ============================================
# MODULE EXPORTS
# ============================================


__all__ = [
    "ADDRESS_TABLE",
    "ADDRESS_COLUMNS",
    "ALLOWED_ADDRESS_FIELDS",
    "CREATE_ADDRESS_FUNCTION",
    "UPDATE_ADDRESS_FUNCTION",
    "DELETE_ADDRESS_FUNCTION",
    "SET_DEFAULT_ADDRESS_FUNCTION",
    "AddressRepository",
    "address_repository",
    "get_address_repository",
]