from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from pydantic import (
    Field,
    SecretStr,
    field_validator,
    model_validator,
)
from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
)


# ============================================
# AUTOHEAL AI
# Central Backend Configuration
# ============================================

BASE_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BASE_DIR / ".env"


class Settings(BaseSettings):

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        validate_default=True,
        frozen=True,
        hide_input_in_errors=True,
    )

    # ========================================
    # APPLICATION
    # ========================================

    app_name: str = "AutoHeal AI"
    app_version: str = "1.0.0"

    app_env: Literal[
        "development",
        "testing",
        "staging",
        "production",
    ] = "development"

    host: str = "0.0.0.0"

    port: int = Field(
        default=8000,
        ge=1,
        le=65535,
    )

    api_prefix: str = "/api/v1"

    # ========================================
    # SUPABASE
    # ========================================

    supabase_url: str

    supabase_anon_key: SecretStr

    supabase_service_role_key: SecretStr

    supabase_product_bucket: str = "product-images"

    supabase_timeout_seconds: float = Field(
        default=20.0,
        gt=0,
        le=120,
    )

    # ========================================
    # PROJECT PATHS
    # ========================================

    customer_project_path: Path = (
        BASE_DIR.parent / "customer"
    )

    # ========================================
    # COMMERCE SETTINGS
    # ========================================

    default_currency: Literal["INR"] = "INR"

    free_shipping_threshold: int = Field(
        default=999,
        ge=0,
    )

    standard_shipping_fee: int = Field(
        default=79,
        ge=0,
    )

    cod_handling_fee: int = Field(
        default=15,
        ge=0,
    )

    low_stock_threshold: int = Field(
        default=5,
        ge=0,
    )

    maximum_cart_quantity: int = Field(
        default=10,
        ge=1,
        le=100,
    )

    # ========================================
    # FEATURE FLAGS
    # ========================================

    enable_demo_mode: bool = True

    enable_real_payments: bool = False

    enable_ai_recovery: bool = False

    enable_realtime: bool = False

    enable_chaos_engine: bool = False

    enable_metrics: bool = True

    # ========================================
    # OPENAI CONFIGURATION
    # ========================================

    openai_api_key: SecretStr | None = None

    openai_model: str | None = None

    ai_request_timeout_seconds: float = Field(
        default=60.0,
        gt=0,
        le=300,
    )

    ai_max_turns: int = Field(
        default=8,
        ge=1,
        le=30,
    )

    # ========================================
    # RECOVERY ENGINE
    # ========================================

    recovery_max_attempts: int = Field(
        default=3,
        ge=1,
        le=10,
    )

    recovery_timeout_seconds: int = Field(
        default=120,
        ge=10,
        le=600,
    )

    recovery_require_verification: bool = True

    recovery_require_guardian: bool = True

    recovery_require_simulation: bool = True

    recovery_allow_real_money_actions: bool = False

    # ========================================
    # WORKER
    # ========================================

    worker_poll_interval_seconds: float = Field(
        default=2.0,
        gt=0,
        le=60,
    )

    worker_concurrency: int = Field(
        default=4,
        ge=1,
        le=20,
    )

    worker_job_timeout_seconds: int = Field(
        default=180,
        ge=10,
        le=900,
    )

    # ========================================
    # SECURITY
    # ========================================

    cors_allowed_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:8081",
            "http://127.0.0.1:8081",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    )

    cors_allow_credentials: bool = False

    max_request_body_bytes: int = Field(
        default=1048576,
        ge=1024,
    )

    # ========================================
    # LOGGING
    # ========================================

    log_level: Literal[
        "DEBUG",
        "INFO",
        "WARNING",
        "ERROR",
        "CRITICAL",
    ] = "INFO"

    log_json: bool = True

    # ========================================
    # VALIDATORS
    # ========================================

    @field_validator("supabase_url")
    @classmethod
    def validate_supabase_url(
        cls,
        value: str,
    ) -> str:

        value = value.strip().rstrip("/")
        parsed = urlparse(value)

        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
            or parsed.path
        ):
            raise ValueError(
                "SUPABASE_URL must be a valid HTTPS origin."
            )

        return value

    @field_validator("supabase_anon_key")
    @classmethod
    def validate_publishable_key(
        cls,
        value: SecretStr,
    ) -> SecretStr:

        key = value.get_secret_value().strip()

        if not (
            key.startswith("sb_publishable_")
            and len(key) > 20
        ):
            raise ValueError(
                "A valid Supabase publishable key is required."
            )

        return SecretStr(key)

    @field_validator("supabase_service_role_key")
    @classmethod
    def validate_secret_key(
        cls,
        value: SecretStr,
    ) -> SecretStr:

        key = value.get_secret_value().strip()

        if not (
            key.startswith("sb_secret_")
            and len(key) > 20
        ):
            raise ValueError(
                "A valid Supabase backend secret key is required."
            )

        return SecretStr(key)

    @field_validator("api_prefix")
    @classmethod
    def validate_api_prefix(
        cls,
        value: str,
    ) -> str:

        value = value.strip().rstrip("/")

        if (
            not value.startswith("/")
            or value.startswith("//")
            or not value
        ):
            raise ValueError(
                "API_PREFIX must start with a single slash."
            )

        return value

    @field_validator("cors_allowed_origins")
    @classmethod
    def validate_cors_origins(
        cls,
        origins: list[str],
    ) -> list[str]:

        validated = []

        for origin in origins:

            origin = origin.strip().rstrip("/")
            parsed = urlparse(origin)

            if (
                origin == "*"
                or parsed.scheme not in ("http", "https")
                or not parsed.hostname
                or parsed.username
                or parsed.password
                or parsed.path
                or parsed.query
                or parsed.fragment
            ):
                raise ValueError(
                    "CORS origins must be explicit HTTP or HTTPS origins."
                )

            if origin not in validated:
                validated.append(origin)

        return validated

    @model_validator(mode="after")
    def validate_safety_configuration(self):

        if self.enable_real_payments:
            raise ValueError(
                "Real payments are not supported by this prototype."
            )

        if self.recovery_allow_real_money_actions:
            raise ValueError(
                "Recovery cannot perform real-money actions."
            )

        if not all([
            self.recovery_require_verification,
            self.recovery_require_guardian,
            self.recovery_require_simulation,
        ]):
            raise ValueError(
                "Recovery safety controls cannot be disabled."
            )

        if self.enable_ai_recovery:

            if (
                self.openai_api_key is None
                or not self.openai_api_key.get_secret_value().strip()
            ):
                raise ValueError(
                    "OPENAI_API_KEY is required for AI recovery."
                )

            if (
                self.openai_model is None
                or not self.openai_model.strip()
            ):
                raise ValueError(
                    "OPENAI_MODEL is required for AI recovery."
                )

        if (
            self.enable_chaos_engine
            and not self.enable_demo_mode
        ):
            raise ValueError(
                "Chaos engineering requires demo mode."
            )

        if self.app_env == "production":

            if self.enable_chaos_engine:
                raise ValueError(
                    "Chaos engineering is disabled in production."
                )

            for origin in self.cors_allowed_origins:
                if not origin.startswith("https://"):
                    raise ValueError(
                        "Production CORS origins must use HTTPS."
                    )

        if (
            self.worker_job_timeout_seconds
            < self.recovery_timeout_seconds
        ):
            raise ValueError(
                "Worker timeout must cover recovery timeout."
            )

        return self

    # ========================================
    # COMPUTED PROPERTIES
    # ========================================

    @property
    def is_development(self) -> bool:
        return self.app_env == "development"

    @property
    def is_testing(self) -> bool:
        return self.app_env == "testing"

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def supabase_rest_url(self) -> str:
        return f"{self.supabase_url}/rest/v1"

    @property
    def supabase_auth_url(self) -> str:
        return f"{self.supabase_url}/auth/v1"

    @property
    def supabase_storage_url(self) -> str:
        return f"{self.supabase_url}/storage/v1"

    @property
    def database_directory(self) -> Path:
        return BASE_DIR / "database"

    @property
    def data_directory(self) -> Path:
        return BASE_DIR / "data"

    @property
    def reports_directory(self) -> Path:
        return BASE_DIR / "reports"

    @property
    def logs_directory(self) -> Path:
        return BASE_DIR / "logs"

    @property
    def is_openai_configured(self) -> bool:
        return bool(
            self.openai_api_key
            and self.openai_api_key.get_secret_value().strip()
            and self.openai_model
            and self.openai_model.strip()
        )

    # ========================================
    # SAFE CONFIGURATION SUMMARY
    # ========================================

    def safe_summary(self) -> dict:

        return {
            "app_name": self.app_name,
            "app_version": self.app_version,
            "environment": self.app_env,
            "host": self.host,
            "port": self.port,
            "api_prefix": self.api_prefix,
            "supabase_url": self.supabase_url,
            "supabase_configured": True,
            "product_bucket": self.supabase_product_bucket,
            "currency": self.default_currency,
            "demo_mode": self.enable_demo_mode,
            "real_payments": self.enable_real_payments,
            "ai_recovery": self.enable_ai_recovery,
            "openai_configured": self.is_openai_configured,
            "realtime": self.enable_realtime,
            "chaos_engine": self.enable_chaos_engine,
            "metrics": self.enable_metrics,
            "guardian_required": self.recovery_require_guardian,
            "simulation_required": self.recovery_require_simulation,
            "verification_required": self.recovery_require_verification,
            "worker_concurrency": self.worker_concurrency,
            "log_level": self.log_level,
        }


# ============================================
# CACHED SETTINGS INSTANCE
# ============================================

@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()