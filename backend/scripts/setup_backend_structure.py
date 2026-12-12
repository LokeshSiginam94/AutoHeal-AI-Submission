from pathlib import Path

# ============================================
# AUTOHEAL AI
# Backend Structure Setup
# ============================================

ROOT = Path(__file__).resolve().parent.parent

DIRECTORIES = [
    # Main application
    "app",
    "app/core",
    "app/api",
    "app/api/v1",
    "app/api/v1/endpoints",
    "app/db",
    "app/models",
    "app/schemas",
    "app/repositories",
    "app/services",
    "app/middleware",
    "app/utils",
    "app/security",
    "app/integrations",

    # Business services
    "app/services/auth",
    "app/services/catalog",
    "app/services/inventory",
    "app/services/cart",
    "app/services/checkout",
    "app/services/payment",
    "app/services/orders",
    "app/services/notifications",
    "app/services/customers",

    # AutoHeal AI recovery engine
    "app/recovery",
    "app/recovery/agents",
    "app/recovery/detection",
    "app/recovery/diagnosis",
    "app/recovery/planning",
    "app/recovery/simulation",
    "app/recovery/guardian",
    "app/recovery/execution",
    "app/recovery/verification",
    "app/recovery/rollback",
    "app/recovery/passport",
    "app/recovery/escalation",
    "app/recovery/policies",
    "app/recovery/tools",
    "app/recovery/workflows",
    "app/recovery/prompts",

    # Background worker
    "worker",
    "worker/jobs",
    "worker/handlers",
    "worker/schedulers",

    # Chaos engineering
    "app/chaos",
    "app/chaos/scenarios",
    "app/chaos/injectors",
    "app/chaos/benchmarks",

    # Observability
    "app/observability",
    "app/observability/metrics",
    "app/observability/logging",
    "app/observability/tracing",

    # Database
    "database",
    "database/migrations",
    "database/seeds",
    "database/functions",
    "database/policies",

    # Automated testing
    "tests",
    "tests/unit",
    "tests/integration",
    "tests/e2e",
    "tests/recovery",
    "tests/security",
    "tests/fixtures",
    "tests/chaos",

    # Supporting directories
    "scripts",
    "data",
    "docs",
    "reports",
    "reports/imports",
    "reports/benchmarks",
    "logs",
]

PACKAGE_ROOTS = {
    "app",
    "worker",
    "tests",
}


def create_structure():
    created_directories = 0
    existing_directories = 0
    created_packages = 0
    existing_packages = 0

    print()
    print("=" * 55)
    print(" AUTOHEAL AI - BACKEND STRUCTURE SETUP")
    print("=" * 55)
    print()

    for relative_path in DIRECTORIES:
        directory = ROOT / relative_path

        if directory.exists():
            if not directory.is_dir():
                raise RuntimeError(
                    f"Path is not a directory: {directory}"
                )

            existing_directories += 1
            print(f"[EXISTS]  {relative_path}")

        else:
            directory.mkdir(
                parents=True,
                exist_ok=True
            )

            created_directories += 1
            print(f"[CREATED] {relative_path}")

        root_name = Path(relative_path).parts[0]

        if root_name in PACKAGE_ROOTS:
            init_file = directory / "__init__.py"

            if init_file.exists():
                if not init_file.is_file():
                    raise RuntimeError(
                        f"Invalid package file: {init_file}"
                    )

                existing_packages += 1

            else:
                package_name = relative_path.replace(
                    "/", "."
                )

                init_file.write_text(
                    f'"""AutoHeal AI - {package_name}."""\n',
                    encoding="utf-8"
                )

                created_packages += 1

    print()
    print("=" * 55)
    print(" VERIFYING BACKEND STRUCTURE")
    print("=" * 55)
    print()

    missing_directories = []
    missing_packages = []

    for relative_path in DIRECTORIES:
        directory = ROOT / relative_path

        if not directory.is_dir():
            missing_directories.append(relative_path)

        root_name = Path(relative_path).parts[0]

        if root_name in PACKAGE_ROOTS:
            init_file = directory / "__init__.py"

            if not init_file.is_file():
                missing_packages.append(
                    str(init_file.relative_to(ROOT))
                )

    if missing_directories or missing_packages:
        raise RuntimeError(
            "Backend structure verification failed."
        )

    print("[VERIFIED] All required directories")
    print("[VERIFIED] All Python package files")
    print("[VERIFIED] Existing files preserved")

    print()
    print("=" * 55)
    print(" BACKEND STRUCTURE READY")
    print("=" * 55)

    print(
        f"Required directories : {len(DIRECTORIES)}"
    )
    print(
        f"Created directories  : {created_directories}"
    )
    print(
        f"Existing directories : {existing_directories}"
    )
    print(
        f"Created packages     : {created_packages}"
    )
    print(
        f"Existing packages    : {existing_packages}"
    )
    print("Missing directories  : 0")
    print("Missing packages     : 0")
    print("Verification         : PASSED")
    print()
    print(f"Backend root: {ROOT}")
    print("=" * 55)


if __name__ == "__main__":
    try:
        create_structure()

    except Exception as error:
        print()
        print("BACKEND STRUCTURE SETUP FAILED")
        print(str(error))
        raise SystemExit(1)