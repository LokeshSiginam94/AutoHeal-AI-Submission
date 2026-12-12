"""
AutoHeal AI
Customer Address Service

Authenticated customer address management,
ownership enforcement and business logic.

Address creation relies on atomic PostgreSQL
capacity enforcement without redundant reads.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException

from app.core.exceptions import DatabaseException

from app.core.logging import get_logger

from app.security.authorization import (
    AuthorizedUser,
    AccountStatus,
    UserRole,
    Permission,
    ensure_permission,
)

from app.repositories.address_repository import (
    AddressRepository,
    address_repository,
)

from app.schemas.address import (
    SUPPORTED_INDIAN_STATES,
    MAX_FULL_NAME_LENGTH,
    MAX_ADDRESS_LINE_LENGTH,
    MAX_LANDMARK_LENGTH,
    MAX_CITY_LENGTH,
    SUPPORTED_COUNTRY,
    CreateAddressRequest,
    UpdateAddressRequest,
    CustomerAddress,
    AddressListResponse,
    AddressResponse,
    AddressMutationResponse,
    AddressDeleteResponse,
    AddressValidationResponse,
)


logger = get_logger(
    "autoheal.services.customers.address"
)


# ============================================
# CUSTOMER ADDRESS SERVICE
# ============================================


class AddressService:

    def __init__(
        self,
        repository: AddressRepository | None = None,
    ) -> None:

        self.repository = (
            repository
            if repository is not None
            else address_repository
        )

    # ========================================
    # CUSTOMER AUTHORIZATION
    # ========================================

    @staticmethod
    def authorize_customer(
        user: AuthorizedUser,
    ) -> UUID:

        if not isinstance(
            user,
            AuthorizedUser,
        ):

            raise HTTPException(
                status_code=401,
                detail="Authentication is required.",
                headers={
                    "WWW-Authenticate": "Bearer",
                },
            )

        if user.role != UserRole.CUSTOMER:

            raise HTTPException(
                status_code=403,
                detail=(
                    "Only customer accounts can "
                    "manage delivery addresses."
                ),
            )

        if user.status != AccountStatus.ACTIVE:

            raise HTTPException(
                status_code=403,
                detail="Customer account is unavailable.",
            )

        if (
            user.identity.is_anonymous
            or not user.identity.email_verified
        ):

            raise HTTPException(
                status_code=403,
                detail=(
                    "A verified customer account "
                    "is required."
                ),
            )

        ensure_permission(
            user,
            Permission.ADDRESS_MANAGE_OWN,
        )

        if (
            user.identity.id != user.profile.id
            or user.id.int == 0
        ):

            raise HTTPException(
                status_code=403,
                detail="Invalid customer identity.",
            )

        return user.id

    # ========================================
    # ADDRESS IDENTITY VALIDATION
    # ========================================

    @staticmethod
    def validate_address_id(
        address_id: UUID | str,
    ) -> UUID:

        try:

            normalized_id = UUID(
                str(address_id)
            )

        except (
            ValueError,
            TypeError,
            AttributeError,
        ) as exc:

            raise HTTPException(
                status_code=422,
                detail="Invalid address identity.",
            ) from exc

        if normalized_id.int == 0:

            raise HTTPException(
                status_code=422,
                detail="Invalid address identity.",
            )

        return normalized_id

    # ========================================
    # ADDRESS NOT FOUND
    # ========================================

    @staticmethod
    def address_not_found() -> HTTPException:

        return HTTPException(
            status_code=404,
            detail="Customer address not found.",
        )

    # ========================================
    # DATABASE FIELD CONSTRAINT VALIDATION
    # ========================================

    @staticmethod
    def validate_address_fields(
        payload: dict,
    ) -> None:

        limits = {
            "fullName": MAX_FULL_NAME_LENGTH,
            "addressLine1": MAX_ADDRESS_LINE_LENGTH,
            "addressLine2": MAX_ADDRESS_LINE_LENGTH,
            "landmark": MAX_LANDMARK_LENGTH,
            "city": MAX_CITY_LENGTH,
        }

        for field, maximum in limits.items():

            value = payload.get(field)

            if (
                value is not None
                and len(value) > maximum
            ):

                raise HTTPException(
                    status_code=422,
                    detail=(
                        f"{field} cannot exceed "
                        f"{maximum} characters."
                    ),
                )

        state = payload.get("state")

        if (
            state is not None
            and state not in SUPPORTED_INDIAN_STATES
        ):

            raise HTTPException(
                status_code=422,
                detail=(
                    "Select a valid Indian state "
                    "or union territory."
                ),
            )

        country = payload.get("country")

        if (
            country is not None
            and country != SUPPORTED_COUNTRY
        ):

            raise HTTPException(
                status_code=422,
                detail=(
                    "Only Indian delivery addresses "
                    "are currently supported."
                ),
            )

    # ========================================
    # VERIFY RETURNED ADDRESS OWNERSHIP
    # ========================================

    @staticmethod
    def verify_address_owner(
        address: CustomerAddress,
        customer_id: UUID,
    ) -> CustomerAddress:

        if not isinstance(
            address,
            CustomerAddress,
        ):

            raise DatabaseException()

        if address.userId != customer_id:

            raise DatabaseException()

        return address

    # ========================================
    # GET CUSTOMER ADDRESS BOOK
    # ========================================

    async def get_addresses(
        self,
        user: AuthorizedUser,
    ) -> AddressListResponse:

        customer_id = self.authorize_customer(
            user
        )

        result = await self.repository.get_addresses(
            customer_id
        )

        for address in result.addresses:

            self.verify_address_owner(
                address,
                customer_id,
            )

        return result

    # ========================================
    # GET SINGLE ADDRESS
    # ========================================

    async def get_address(
        self,
        user: AuthorizedUser,
        address_id: UUID | str,
    ) -> AddressResponse:

        customer_id = self.authorize_customer(
            user
        )

        normalized_address_id = (
            self.validate_address_id(
                address_id
            )
        )

        address = await self.repository.get_address(
            customer_id,
            normalized_address_id,
        )

        if address is None:

            raise self.address_not_found()

        self.verify_address_owner(
            address,
            customer_id,
        )

        if address.id != normalized_address_id:

            raise DatabaseException()

        return AddressResponse(
            address=address,
        )

    # ========================================
    # GET DEFAULT ADDRESS
    # ========================================

    async def get_default_address(
        self,
        user: AuthorizedUser,
    ) -> CustomerAddress | None:

        customer_id = self.authorize_customer(
            user
        )

        address = (
            await self.repository.get_default_address(
                customer_id
            )
        )

        if address is None:

            return None

        self.verify_address_owner(
            address,
            customer_id,
        )

        if not address.isDefault:

            raise DatabaseException()

        return address

    # ========================================
    # CREATE CUSTOMER ADDRESS
    # ========================================

    async def create_address(
        self,
        user: AuthorizedUser,
        request: CreateAddressRequest,
    ) -> AddressMutationResponse:

        customer_id = self.authorize_customer(
            user
        )

        if not isinstance(
            request,
            CreateAddressRequest,
        ):

            raise TypeError(
                "CreateAddressRequest is required."
            )

        self.validate_address_fields(
            request.to_database_payload()
        )

        # PostgreSQL is the authoritative source
        # for address capacity enforcement.
        #
        # The create_customer_address RPC locks
        # the customer profile and checks the
        # maximum address count atomically.
        #
        # No preliminary count query is needed.
        #
        # Database error translation converts
        # capacity violations into HTTP 409
        # with ADDRESS_LIMIT_REACHED.
        #
        # Do not automatically retry mutations
        # following uncertain timeout outcomes.

        address = (
            await self.repository.create_address(
                customer_id,
                request,
            )
        )

        self.verify_address_owner(
            address,
            customer_id,
        )

        logger.info(
            "customer_address_creation_completed"
        )

        return AddressMutationResponse(
            success=True,
            message="Address saved successfully.",
            address=address,
        )

    # ========================================
    # UPDATE CUSTOMER ADDRESS
    # ========================================

    async def update_address(
        self,
        user: AuthorizedUser,
        address_id: UUID | str,
        request: UpdateAddressRequest,
    ) -> AddressMutationResponse:

        customer_id = self.authorize_customer(
            user
        )

        normalized_address_id = (
            self.validate_address_id(
                address_id
            )
        )

        if not isinstance(
            request,
            UpdateAddressRequest,
        ):

            raise TypeError(
                "UpdateAddressRequest is required."
            )

        self.validate_address_fields(
            request.to_database_payload()
        )

        existing = await self.get_address(
            user,
            normalized_address_id,
        )

        self.verify_address_owner(
            existing.address,
            customer_id,
        )

        address = (
            await self.repository.update_address(
                customer_id,
                normalized_address_id,
                request,
            )
        )

        self.verify_address_owner(
            address,
            customer_id,
        )

        if address.id != normalized_address_id:

            raise DatabaseException()

        logger.info(
            "customer_address_update_completed"
        )

        return AddressMutationResponse(
            success=True,
            message="Address updated successfully.",
            address=address,
        )

    # ========================================
    # DELETE CUSTOMER ADDRESS
    # ========================================

    async def delete_address(
        self,
        user: AuthorizedUser,
        address_id: UUID | str,
    ) -> AddressDeleteResponse:

        customer_id = self.authorize_customer(
            user
        )

        normalized_address_id = (
            self.validate_address_id(
                address_id
            )
        )

        await self.get_address(
            user,
            normalized_address_id,
        )

        result = (
            await self.repository.delete_address(
                customer_id,
                normalized_address_id,
            )
        )

        if (
            result.deletedAddressId
            != normalized_address_id
        ):

            raise DatabaseException()

        logger.info(
            "customer_address_deletion_completed"
        )

        return result

    # ========================================
    # SET DEFAULT CUSTOMER ADDRESS
    # ========================================

    async def set_default_address(
        self,
        user: AuthorizedUser,
        address_id: UUID | str,
    ) -> AddressMutationResponse:

        customer_id = self.authorize_customer(
            user
        )

        normalized_address_id = (
            self.validate_address_id(
                address_id
            )
        )

        await self.get_address(
            user,
            normalized_address_id,
        )

        address = (
            await self.repository.set_default_address(
                customer_id,
                normalized_address_id,
            )
        )

        self.verify_address_owner(
            address,
            customer_id,
        )

        if address.id != normalized_address_id:

            raise DatabaseException()

        if not address.isDefault:

            raise DatabaseException()

        logger.info(
            "customer_default_address_change_completed"
        )

        return AddressMutationResponse(
            success=True,
            message=(
                "Default delivery address "
                "updated successfully."
            ),
            address=address,
        )

    # ========================================
    # VALIDATE DELIVERY ADDRESS
    # ========================================

    async def validate_address(
        self,
        user: AuthorizedUser,
        request: CreateAddressRequest,
    ) -> AddressValidationResponse:

        self.authorize_customer(
            user
        )

        if not isinstance(
            request,
            CreateAddressRequest,
        ):

            raise TypeError(
                "CreateAddressRequest is required."
            )

        try:

            self.validate_address_fields(
                request.to_database_payload()
            )

        except HTTPException as exc:

            if exc.status_code != 422:

                raise

            return AddressValidationResponse(
                valid=False,
                message="Address validation failed.",
                normalizedAddress=None,
                errors={
                    "address": str(exc.detail),
                },
            )

        return AddressValidationResponse(
            valid=True,
            message="Address format is valid.",
            normalizedAddress=request,
            errors={},
        )


# ============================================
# GLOBAL SERVICE INSTANCE
# ============================================


address_service = AddressService()


def get_address_service() -> AddressService:

    return address_service


# ============================================
# MODULE EXPORTS
# ============================================


__all__ = [
    "SUPPORTED_INDIAN_STATES",
    "AddressService",
    "address_service",
    "get_address_service",
]