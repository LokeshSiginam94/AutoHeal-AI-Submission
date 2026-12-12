
<div align="center">

# AutoHeal AI 3.0

### Autonomous Payment-to-Order Recovery Platform

**Payment Successful. Order Missing. AutoHeal Takes Over.**

An intelligent, safety-first recovery platform that detects failed order creation, investigates transaction inconsistencies, and autonomously restores eligible orders without requiring customers to pay again.

<br>

![Version](https://img.shields.io/badge/Version-3.0-2563EB?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-Admin-000000?style=for-the-badge&logo=nextdotjs)
![Expo](https://img.shields.io/badge/Expo-Customer-000020?style=for-the-badge&logo=expo)
![Supabase](https://img.shields.io/badge/Supabase-Database-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Mode](https://img.shields.io/badge/Payments-Sandbox-orange?style=for-the-badge)

<br>

**Detect · Diagnose · Plan · Simulate · Authorize · Recover · Verify**

[Overview](#overview) •
[Architecture](#system-architecture) •
[Features](#key-features) •
[Installation](#local-installation) •
[Demo](#hackathon-demonstration) •
[Security](#security-and-safety)

</div>

---

## Overview

AutoHeal AI is an autonomous transaction recovery platform built to address one of the most frustrating failures in digital commerce:

> A customer's payment succeeds, but the corresponding order is never created.

Traditional commerce platforms frequently depend on customer support teams, manual investigations, reconciliation processes, and delayed refunds to resolve these incidents.

AutoHeal AI introduces a proactive recovery layer that identifies eligible transaction failures, gathers evidence, evaluates recovery options, applies safety controls, and restores the missing order through an automated workflow.

The platform combines a customer-facing commerce application, an administrative control center, a transactional backend, and an independent recovery worker.

Rather than simply reporting that something went wrong, AutoHeal AI attempts to resolve the underlying problem.

---

## The Problem

Imagine the following scenario:

1. A customer adds products to their cart.
2. The customer proceeds to checkout.
3. Payment is successfully processed.
4. An unexpected application or infrastructure failure occurs.
5. The corresponding order is not created.
6. The customer is charged but receives no order confirmation.

This creates a difficult situation for both the customer and the business.

### Customer impact

- Uncertainty about payment status.
- Fear of being charged twice.
- Delayed order confirmation.
- Time spent contacting customer support.
- Reduced confidence in the platform.

### Business impact

- Increased customer support workload.
- Manual transaction reconciliation.
- Potential duplicate orders or refunds.
- Operational delays.
- Reduced customer trust and retention.

### Our approach

AutoHeal AI transforms eligible transaction failures into structured, evidence-driven recovery workflows.

The customer does not need to initiate another payment or manually reconstruct the original checkout.

---

## Product Showcase

<div align="center">

<img src="docs/images/autoheal-showcase.png" alt="AutoHeal AI Customer Application and Administrative Recovery Platform" width="100%"/>

*AutoHeal AI product showcase — customer experience, administrative monitoring, and autonomous recovery.*

</div>

---

## Key Features

| Feature | Description |
| :--- | :--- |
| Autonomous Recovery Engine | Detects and processes eligible payment-to-order inconsistencies. |
| Evidence-Driven Diagnosis | Collects transaction, checkout, inventory, and order information before recovery. |
| Recovery Planning | Determines a suitable recovery action using the available evidence. |
| Recovery Simulation | Evaluates proposed actions before execution. |
| Guardian Safety Layer | Authorizes or blocks recovery based on safety conditions. |
| Independent Verification | Checks whether the recovery actually restored the expected transaction state. |
| Recovery Passport | Generates an integrity-verifiable record of the recovery process. |
| Idempotent Operations | Helps prevent duplicate payment and order operations. |
| Recovery Event Ledger | Maintains structured recovery events and supporting evidence. |
| Inventory Protection | Uses transactional inventory reservation and movement records. |
| Customer Recovery Tracking | Communicates recovery progress through the customer interface. |
| Admin Control Center | Provides operational visibility into orders, payments, and recovery incidents. |
| Controlled Chaos Injection | Demonstrates a payment-success/order-missing failure in a sandbox environment. |
| Local AI Support | Supports optional local model-assisted recovery analysis. |
| Deterministic Fallback | Provides a rule-based recovery path when model-assisted analysis is unavailable. |
| Windows Launcher | Simplifies starting the complete local application. |

---

## What Makes AutoHeal AI Different?

### 1. Recovery instead of notification

Conventional monitoring systems identify and report failures.

AutoHeal AI goes further by attempting to restore eligible failed transactions through a controlled recovery process.

### 2. Safety before execution

Recovery actions are not executed solely because an AI component recommends them.

The Guardian layer evaluates recovery conditions before allowing execution.

### 3. Independent verification

A recovery action is not considered successful merely because an execution request completes.

The resulting transaction state is independently verified.

### 4. Recovery Passport

Each successfully completed recovery can produce an integrity-verifiable record describing the incident and its resolution.

### 5. Hybrid intelligence

AutoHeal AI combines model-assisted reasoning with deterministic transaction logic.

Critical financial and inventory operations remain governed by application and database constraints.

### 6. Controlled failure demonstration

The platform includes a sandbox chaos injection mechanism that allows the recovery workflow to be demonstrated intentionally and repeatedly.

---

## System Architecture

```mermaid
flowchart TD
    C["Customer Application - Expo / React Native"]
    A["Admin Dashboard - Next.js"]
    API["FastAPI Backend"]
    DB[("Supabase PostgreSQL")]
    AUTH["Supabase Authentication"]
    STORAGE["Product Image Storage"]
    WORKER["Autonomous Recovery Worker"]
    DETECT["Incident Detection"]
    EVIDENCE["Evidence Collection"]
    DIAGNOSE["Diagnosis"]
    PLAN["Recovery Planning"]
    SIM["Recovery Simulation"]
    GUARDIAN{"Guardian Authorization"}
    EXEC["Controlled Recovery Execution"]
    VERIFY{"Independent Verification"}
    PASS["Recovery Passport"]
    REVIEW["Retry or Manual Review"]
    AI["Optional Local AI"]
    FALLBACK["Deterministic Fallback"]

    C --> API
    A --> API
    C --> AUTH
    A --> AUTH
    C --> STORAGE
    API --> DB
    WORKER <--> DB
    WORKER --> DETECT
    DETECT --> EVIDENCE
    EVIDENCE --> DIAGNOSE
    AI -.-> DIAGNOSE
    FALLBACK -.-> DIAGNOSE
    DIAGNOSE --> PLAN
    PLAN --> SIM
    SIM --> GUARDIAN
    GUARDIAN -->|Approved| EXEC
    GUARDIAN -->|Blocked| REVIEW
    EXEC --> VERIFY
    VERIFY -->|Verified| PASS
    VERIFY -->|Not Verified| REVIEW
    PASS --> DB
    DB --> API
```

### Architecture components

| Component | Responsibility |
| :--- | :--- |
| Customer Application | Shopping, authentication, cart, checkout, order tracking, and recovery status. |
| Admin Dashboard | Monitoring, incident inspection, order management, and operational visibility. |
| Backend API | Authentication, request validation, checkout orchestration, and business logic. |
| PostgreSQL | Transactional data, inventory, payment records, recovery evidence, and database constraints. |
| Recovery Worker | Incident detection, recovery orchestration, execution, and verification. |
| Guardian | Recovery authorization and safety enforcement. |
| Recovery Passport | Structured and integrity-verifiable recovery documentation. |
| Supabase Storage | Product image hosting. |

---

## Autonomous Recovery Workflow

```mermaid
sequenceDiagram
    actor Customer
    participant App as Customer Application
    participant API as Backend API
    participant DB as Transaction Database
    participant Worker as Recovery Worker
    participant Guardian
    participant Verifier as Independent Verifier

    Customer->>App: Confirm checkout
    App->>API: Submit checkout request
    API->>DB: Register checkout and reserve inventory
    API->>DB: Record simulated payment capture
    Note over API,DB: Controlled order creation failure
    API->>DB: Mark checkout for recovery
    API-->>App: Recovery status
    Worker->>DB: Detect eligible failed checkout
    Worker->>DB: Collect transaction evidence
    Worker->>Worker: Diagnose and plan recovery
    Worker->>Worker: Simulate proposed action
    Worker->>Guardian: Request recovery authorization
    alt Recovery approved
        Guardian-->>Worker: Authorized
        Worker->>DB: Restore missing order
        Worker->>Verifier: Verify resulting state
        Verifier->>DB: Check transaction consistency
        Verifier-->>Worker: Verification result
        Worker->>DB: Record verified recovery and passport
        App->>API: Request recovery status
        API-->>App: Verified recovery result
        App-->>Customer: Order restored
    else Recovery blocked
        Guardian-->>Worker: Blocked
        Worker->>DB: Record safe outcome
    end
```

### Recovery stages

| Stage | Purpose |
| :--- | :--- |
| Detection | Identify an eligible transaction inconsistency. |
| Evidence Collection | Gather relevant checkout, payment, order, and inventory records. |
| Diagnosis | Determine the likely cause of the failure. |
| Planning | Select an appropriate recovery action. |
| Simulation | Evaluate the proposed recovery action. |
| Guardian Authorization | Confirm that the action satisfies required safety conditions. |
| Execution | Perform the authorized recovery operation. |
| Verification | Independently validate the resulting state. |
| Resolution | Record the outcome and generate the Recovery Passport when applicable. |

---

## Intelligent Recovery Components

AutoHeal AI uses a modular recovery architecture rather than allowing an unrestricted AI model to directly modify financial records.

| Component | Responsibility |
| :--- | :--- |
| Detection | Discovers transactions requiring recovery. |
| Evidence Collection | Assembles relevant transaction facts. |
| Diagnosis | Identifies the likely failure condition. |
| Planning | Determines the appropriate recovery strategy. |
| Simulation | Evaluates the proposed action before execution. |
| Guardian | Approves or rejects the recovery action. |
| Execution | Performs the authorized database operation. |
| Verification | Checks whether the intended outcome was achieved. |
| Passport Generation | Documents the verified recovery outcome. |

Optional model-assisted analysis can be used alongside deterministic recovery logic.

The system does not depend on a language model successfully responding to every recovery request.

---

## Guardian Safety Layer

The Guardian is a critical component of AutoHeal AI.

Its purpose is to prevent recovery from becoming a source of additional transaction failures.

Recovery authorization considers conditions such as:

- Valid checkout ownership.
- Transaction eligibility.
- Existing payment evidence.
- Existing order state.
- Checkout version consistency.
- Recovery authorization.
- Inventory consistency.
- Duplicate operation protection.
- Valid recovery stage transitions.
- Checkout lease validity.

```mermaid
flowchart TD
    START["Proposed Recovery Action"]
    EVIDENCE{"Sufficient Evidence?"}
    STATE{"Valid Transaction State?"}
    DUPLICATE{"Duplicate Operation Risk?"}
    AUTH{"Authorization Conditions Met?"}
    APPROVE["Authorize Recovery"]
    BLOCK["Block, Retry or Review"]

    START --> EVIDENCE
    EVIDENCE -->|Yes| STATE
    EVIDENCE -->|No| BLOCK
    STATE -->|Yes| DUPLICATE
    STATE -->|No| BLOCK
    DUPLICATE -->|No| AUTH
    DUPLICATE -->|Yes| BLOCK
    AUTH -->|Yes| APPROVE
    AUTH -->|No| BLOCK
```

These controls are designed to reduce the risk of duplicate orders, repeated payment operations, and inconsistent transaction states.

They are not a substitute for production payment-provider reconciliation or independent security auditing.

---

## Recovery Passport

The Recovery Passport provides a structured record of a completed recovery.

It is designed to answer:

- What happened?
- Which transaction was affected?
- What evidence was collected?
- Which recovery action was selected?
- Was the recovery authorized?
- Was the resulting state independently verified?
- What was the final outcome?

### Passport capabilities

- Recovery incident identification.
- Transaction correlation.
- Recovery outcome documentation.
- Evidence and event history.
- SHA-256-based integrity verification.
- Database-level mutation protection.

The Recovery Passport helps make autonomous recovery more transparent and auditable.

It is an application-level integrity record, not a blockchain certificate or externally certified financial document.

---

## Customer Application

The customer application provides a complete demonstration commerce experience.

### Customer features

- Customer registration and authentication.
- Product browsing.
- Category navigation.
- Product search.
- Product details.
- Shopping cart.
- Quantity management.
- Coupon application.
- Address management.
- Checkout.
- Simulated online payments.
- Cash on delivery.
- Order history.
- Order details.
- Recovery progress tracking.
- Recovery Passport access.
- Customer profile management.

### Product catalog

| Resource | Demo dataset |
| :--- | ---: |
| Product categories | 6 |
| Products | 200 |
| Product image records | 200 |
| Initial inventory units | 9,992 |

The product catalog is provided for demonstration purposes.

### Customer recovery experience

When an eligible checkout failure occurs, the customer can receive recovery status information rather than being asked to immediately repeat the payment.

After successful verification, the restored order becomes available through the application.

---

## Admin Control Center

The administrative application provides visibility into commerce operations and the recovery engine.

### Administrative capabilities

- Dashboard overview.
- Order monitoring.
- Payment monitoring.
- Recovery incident monitoring.
- Recovery status inspection.
- Evidence and event inspection.
- Recovery Passport inspection.
- Inventory visibility.
- Customer and product information.
- Controlled failure injection.
- Operational recovery metrics.

The administrative interface is intended for authorized operational users.

---

## Controlled Chaos Engineering

AutoHeal AI includes a controlled sandbox failure scenario:

```text
payment_success_order_missing
```

This scenario intentionally creates a failure after simulated payment success but before normal order creation is completed.

The recovery worker can then identify the resulting inconsistency and initiate the recovery workflow.

### Demonstration objectives

- Confirm that the checkout failure is detected.
- Confirm that transaction evidence is collected.
- Observe the recovery planning and authorization process.
- Restore the missing order.
- Verify that another payment is not required.
- Inspect the final recovery outcome.
- Review the Recovery Passport.

Chaos injection must remain restricted to authorized demonstration environments.

Additional scenario identifiers may exist in the codebase, but the payment-success/order-missing scenario is the primary implemented demonstration workflow.

---

## Technology Stack

### Frontend

| Technology | Purpose |
| :--- | :--- |
| React Native | Customer application interface |
| Expo SDK 54 | Cross-platform customer application development |
| React Native Web | Browser-based customer application |
| Next.js | Administrative web application |
| TypeScript | Type-safe frontend development |
| Zustand | Application state management |
| Zod | Schema validation |
| Tailwind CSS | Administrative interface styling |

### Backend

| Technology | Purpose |
| :--- | :--- |
| Python 3.12 | Backend and recovery engine |
| FastAPI | REST API framework |
| Uvicorn | ASGI application server |
| Pydantic | Request and response validation |
| HTTPX | HTTP communication |
| Structlog | Structured logging |
| Prometheus Client | Metrics instrumentation |

### Database and infrastructure

| Technology | Purpose |
| :--- | :--- |
| Supabase | Backend infrastructure |
| PostgreSQL | Transactional relational database |
| Supabase Auth | Authentication |
| Row-Level Security | Database access control |
| PostgreSQL Functions | Controlled transactional operations |
| Supabase Storage | Product image storage |
| JWT | Authentication token handling |

### Intelligence and development

| Technology | Purpose |
| :--- | :--- |
| Ollama | Optional local model runtime |
| Qwen 2.5 | Optional local model-assisted analysis |
| Deterministic Logic | Recovery fallback and controlled execution |
| Git | Version control |
| GitHub | Source code distribution |
| npm | Frontend dependency management |
| pip | Python dependency management |

---

## Repository Structure

```text
AutoHeal-AI/
│
├── admin/
│   ├── public/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── .env.production.example
│
├── customer/
│   ├── assets/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
│
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── services/
│   │   │   └── recovery/
│   │   └── main.py
│   │
│   ├── database/
│   │   ├── migrations/
│   │   │   ├── 001_initial_schema.sql
│   │   │   └── 002_auth_and_storage.sql
│   │   └── seeds/
│   │       ├── 002_seed_categories.sql
│   │       ├── 003_import_product_catalog.sql
│   │       └── 004_initialize_inventory.sql
│   │
│   ├── tests/
│   ├── requirements.txt
│   ├── run_recovery_worker.py
│   ├── start_worker.bat
│   ├── start_hosted_worker.sh
│   ├── Dockerfile
│   └── .env.hosted.example
│
├── docs/
│   └── images/
│       └── autoheal-showcase.png
│
├── AutoHeal.bat
├── verify_project.cjs
├── .gitignore
└── README.md
```

The structure above highlights the primary application components and installation resources.

---

## Database Architecture

The application schema contains:

- 22 application tables.
- 38 application functions.
- 17 Row-Level Security policies.
- 22 RLS-enabled application tables.

### Core database entities

| Domain | Tables |
| :--- | :--- |
| Customer | profiles, addresses |
| Catalog | categories, products, product_images, product_variants |
| Inventory | inventory, inventory_movements, inventory_reservations, inventory_batch_operations |
| Checkout | checkout_transactions |
| Payments | payment_transactions, payment_operations, payment_events |
| Orders | orders, order_items, order_timeline_events |
| Recovery | recovery_incidents, recovery_events, recovery_evidence, recovery_passports |
| Chaos Engineering | chaos_injections |

### Conceptual database relationships

```mermaid
erDiagram
    PROFILES ||--o{ ADDRESSES : owns
    PROFILES ||--o{ CHECKOUT_TRANSACTIONS : initiates
    CATEGORIES ||--o{ PRODUCTS : contains
    PRODUCTS ||--o{ PRODUCT_IMAGES : displays
    PRODUCTS ||--o{ PRODUCT_VARIANTS : supports
    PRODUCTS ||--|| INVENTORY : tracks
    PRODUCTS ||--o{ INVENTORY_MOVEMENTS : records
    CHECKOUT_TRANSACTIONS ||--o{ INVENTORY_RESERVATIONS : reserves
    CHECKOUT_TRANSACTIONS ||--o{ PAYMENT_TRANSACTIONS : processes
    CHECKOUT_TRANSACTIONS ||--o| ORDERS : produces
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_TIMELINE_EVENTS : tracks
    CHECKOUT_TRANSACTIONS ||--o{ RECOVERY_INCIDENTS : may_require
    RECOVERY_INCIDENTS ||--o{ RECOVERY_EVENTS : records
    RECOVERY_INCIDENTS ||--o{ RECOVERY_EVIDENCE : collects
    RECOVERY_INCIDENTS ||--o| RECOVERY_PASSPORTS : documents
```

This diagram represents conceptual application relationships rather than an exhaustive physical foreign-key specification.

### Transaction protection

The database design incorporates:

- Transactional operations.
- Checkout leases.
- Optimistic version checks.
- Idempotency controls.
- Inventory reservations.
- Inventory movement records.
- Controlled database functions.
- Recovery authorization.
- Recovery event mutation protection.
- Row-Level Security.

---

## Local Installation

### Prerequisites

Install the following software before starting:

| Software | Recommended version |
| :--- | :--- |
| Git | Recent stable release |
| Python | 3.12 |
| Node.js | Compatible recent release |
| npm | Compatible with the installed Node.js version |
| PostgreSQL client | Version 18-compatible psql |
| Supabase account | Required |
| Ollama | Optional |
| Operating system | Windows recommended for the included launcher |

Download the required tools:

- Git: https://git-scm.com/downloads
- Python: https://www.python.org/downloads/
- Node.js: https://nodejs.org/
- PostgreSQL: https://www.postgresql.org/download/
- Supabase: https://supabase.com/
- Ollama: https://ollama.com/

### Step 1 — Clone the repository

```bash
git clone https://github.com/LokeshSiginam94/AutoHeal-AI.git
cd AutoHeal-AI
```

### Step 2 — Create a Supabase project

1. Sign in to Supabase.
2. Create a new, dedicated project.
3. Set a strong database password.
4. Wait for the project to initialize.
5. Obtain the project URL.
6. Obtain the anonymous/public API key.
7. Obtain the server-side service role key.
8. Obtain the PostgreSQL connection details.

Never publish the database password or service role key.

### Step 3 — Prepare the database

The repository contains application schema migrations and demo seed files.

The intended installation order is:

```text
1. migrations/001_initial_schema.sql
2. migrations/002_auth_and_storage.sql
3. seeds/002_seed_categories.sql
4. seeds/003_import_product_catalog.sql
5. seeds/004_initialize_inventory.sql
```

The initial schema is a PostgreSQL dump-derived migration and should be executed using a compatible `psql` client rather than pasted directly into the Supabase SQL Editor.

Set the connection information for your own fresh project.

Example for Windows Command Prompt:

```cmd
set "DB_CONN=host=YOUR_POOLER_HOST port=5432 dbname=postgres user=YOUR_DATABASE_USER sslmode=require"
```

Install the application schema:

```cmd
psql "%DB_CONN%" -W -X -v ON_ERROR_STOP=1 --single-transaction -f "backend/database/migrations/001_initial_schema.sql"
```

Install authentication triggers and storage configuration:

```cmd
psql "%DB_CONN%" -W -X -v ON_ERROR_STOP=1 -f "backend/database/migrations/002_auth_and_storage.sql"
```

Import the categories:

```cmd
psql "%DB_CONN%" -W -X -v ON_ERROR_STOP=1 -f "backend/database/seeds/002_seed_categories.sql"
```

Before importing the product catalog, review the image URLs and attribution information.

The original catalog contains storage URLs associated with the development environment. For a fully independent installation, upload appropriately licensed product images to your own `product-images` bucket and update the catalog image URLs.

Import the prepared product catalog:

```cmd
psql "%DB_CONN%" -W -X -v ON_ERROR_STOP=1 -f "backend/database/seeds/003_import_product_catalog.sql"
```

Initialize the demo inventory:

```cmd
psql "%DB_CONN%" -W -X -v ON_ERROR_STOP=1 -f "backend/database/seeds/004_initialize_inventory.sql"
```

> **Important:** The database installation files have undergone structural inspection, but a complete clean-project restoration test is pending. Use a fresh demonstration project. Do not execute these migrations against an existing production or AutoHeal database.

If required PostgreSQL extensions are missing, inspect the migration dependencies and enable the appropriate extensions in the new Supabase project before retrying.

### Step 4 — Install backend dependencies

Open Command Prompt from the repository root:

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### Step 5 — Configure backend environment

Create:

```text
backend/.env
```

Use the following local configuration as a starting point:

```env
APP_NAME=AutoHeal AI
APP_VERSION=3.0.0
APP_ENV=development

HOST=127.0.0.1
PORT=8000
API_PREFIX=/api/v1

SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
SUPABASE_PRODUCT_BUCKET=product-images

DEFAULT_CURRENCY=INR

ENABLE_DEMO_MODE=true
ENABLE_REAL_PAYMENTS=false
ENABLE_AI_RECOVERY=true
ENABLE_CHAOS_ENGINE=true

OPENAI_API_KEY=
```

If required by the local asset tooling, configure `CUSTOMER_PROJECT_PATH` using the absolute path to your customer application directory.

Use the actual application configuration in `backend/app/core/config.py` as the authoritative reference for supported environment settings.

Do not place the service role key in either frontend application.

### Step 6 — Install customer application dependencies

From the repository root:

```cmd
cd customer
npm ci
```

Create:

```text
customer/.env
```

Example configuration:

```env
EXPO_PUBLIC_APP_NAME=AutoHeal AI
EXPO_PUBLIC_APP_VERSION=3.0.0
EXPO_PUBLIC_APP_ENV=development

EXPO_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
EXPO_PUBLIC_API_TIMEOUT=12000

EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY

EXPO_PUBLIC_CURRENCY=INR
EXPO_PUBLIC_LOCALE=en-IN

EXPO_PUBLIC_ENABLE_REALTIME=false
EXPO_PUBLIC_ENABLE_RECOVERY_TRACKING=true
EXPO_PUBLIC_ENABLE_DEMO_MODE=true
```

Compare these values with the included customer environment example and API configuration.

### Step 7 — Install admin application dependencies

From the repository root:

```cmd
cd admin
npm ci
```

Create:

```text
admin/.env.local
```

Example configuration:

```env
NEXT_PUBLIC_APP_NAME=AutoHeal AI
NEXT_PUBLIC_APP_VERSION=3.0.0
NEXT_PUBLIC_APP_ENV=development

NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
NEXT_PUBLIC_API_TIMEOUT=12000

NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY

NEXT_PUBLIC_DEMO_MODE=true
NEXT_PUBLIC_REAL_PAYMENTS_ENABLED=false
NEXT_PUBLIC_ENABLE_REALTIME=false

NEXT_PUBLIC_CURRENCY=INR
NEXT_PUBLIC_LOCALE=en-IN
```

Frontend environment variables are visible to the browser.

Only use public client configuration in variables prefixed with `NEXT_PUBLIC_` or `EXPO_PUBLIC_`.

### Step 8 — Configure demonstration accounts

Create your own customer and administrator accounts in the new Supabase project.

The authentication migration installs triggers intended to create and synchronize application profiles.

Administrator privileges must be assigned using the application's authorized staff-role configuration.

Do not grant administrative access to ordinary customer accounts.

The original development accounts and personal credentials are not required for an independent installation.

For automatic demonstration failure injection, configure the identifier of your own authorized demonstration administrator where required.

---

## Running the Application

AutoHeal AI consists of four primary local processes.

Open four separate terminals.

### Terminal 1 — Backend API

```cmd
cd backend
.venv\Scripts\activate
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --log-level info
```

### Terminal 2 — Autonomous Recovery Worker

```cmd
cd backend
.venv\Scripts\activate
python run_recovery_worker.py --run
```

The standard worker supports the deterministic recovery workflow.

### Terminal 3 — Customer Application

```cmd
cd customer
npm run web -- --port 8081
```

### Terminal 4 — Admin Dashboard

```cmd
cd admin
npm run dev -- --port 3000
```

### Local application URLs

| Application | URL |
| :--- | :--- |
| Customer Website | http://localhost:8081 |
| Admin Dashboard | http://localhost:3000 |
| Backend API | http://127.0.0.1:8000 |
| API Documentation | http://127.0.0.1:8000/docs |
| OpenAPI Specification | http://127.0.0.1:8000/openapi.json |

The recovery worker operates as a background process and does not require a separate browser interface.

---

## Windows Quick Launcher

The repository includes a Windows launcher for simplified local operation.

From the repository root:

```cmd
AutoHeal.bat
```

Alternatively, double-click `AutoHeal.bat` in File Explorer.

### Launcher options

| Option | Operation |
| :---: | :--- |
| 1 | Start complete lightweight application |
| 2 | Start complete application with local AI |
| 3 | Start backend API |
| 4 | Start customer application |
| 5 | Start admin dashboard |
| 6 | Start standard recovery worker |
| 7 | Start local AI recovery worker |
| 8 | Run offline project verification |
| 9 | Run sequential production builds |
| 0 | Exit |

Install dependencies and configure the environment before using the launcher.

---

## Optional Local AI Setup

AutoHeal AI supports optional local model-assisted analysis through Ollama.

### Install Ollama

Download Ollama from:

https://ollama.com/

### Download the model

```cmd
ollama pull qwen2.5:1.5b
```

### Verify available models

```cmd
ollama list
```

### Start the local model runtime

```cmd
ollama serve
```

If Ollama is already running, a second server process is not required.

### Start the local AI recovery worker

```cmd
cd backend
.venv\Scripts\activate
python run_recovery_worker.py --local-ai --run
```

The local model is optional.

If model-assisted analysis is unavailable or times out, the recovery architecture includes deterministic fallback logic.

Local model performance depends on hardware resources and runtime availability.

---

## Hackathon Demonstration

### Demonstration scenario

**Payment succeeds, but the order is missing.**

This demonstration illustrates how AutoHeal AI handles an eligible commerce transaction failure.

### Phase 1 — Prepare the system

1. Start the backend.
2. Start the recovery worker.
3. Start the customer website.
4. Start the admin dashboard.
5. Sign in using authorized demonstration accounts.
6. Confirm that sandbox mode is enabled.
7. Confirm that real payments are disabled.

### Phase 2 — Create the controlled failure

1. Open the administrative control center.
2. Configure the supported payment-success/order-missing chaos scenario.
3. Select the intended demonstration customer where required.
4. Open the customer application.
5. Add products to the shopping cart.
6. Proceed to checkout.
7. Complete the simulated online payment.

### Phase 3 — Observe autonomous recovery

The expected demonstration workflow is:

```text
Simulated Payment Successful
            |
            v
Order Creation Failure
            |
            v
Recovery Incident Detected
            |
            v
Transaction Evidence Collected
            |
            v
Diagnosis and Recovery Planning
            |
            v
Recovery Simulation
            |
            v
Guardian Authorization
            |
            v
Controlled Order Restoration
            |
            v
Independent Verification
            |
            v
Recovery Passport
            |
            v
Customer Order Restored
```

### Phase 4 — Verify the result

Inspect the customer and administrative interfaces.

Confirm that:

- The expected order has been restored.
- The customer was not asked to make another payment.
- The recovery incident has a recorded outcome.
- The resulting transaction state has been verified.
- The Recovery Passport is available for the verified recovery.

### Demonstration success criteria

| Criterion | Expected outcome |
| :--- | :--- |
| Failure detection | Eligible incident identified |
| Payment preservation | Existing simulated payment retained |
| Duplicate payment protection | No additional payment required |
| Order restoration | Expected missing order created |
| Guardian evaluation | Recovery authorization recorded |
| Independent verification | Resulting state checked |
| Recovery Passport | Available after verified recovery |
| Customer communication | Recovery outcome displayed |

---

## Observed Demonstration Results

During local sandbox demonstrations, the administrative recovery dashboard displayed the following results:

| Metric | Observed result |
| :--- | ---: |
| Recovery incidents | 16 |
| Resolved incidents | 16 |
| Manual review incidents | 0 |
| Observed resolution rate | 100% |
| Example recovery duration | 32.87 seconds |

An earlier demonstrated recovery completed in approximately 41.67 seconds.

These are observations from controlled local demonstrations, not independently audited benchmarks or production reliability guarantees.

Recovery duration and outcomes can vary depending on transaction conditions, database availability, worker scheduling, and optional AI runtime performance.

---

## Security and Safety

AutoHeal AI follows a safety-first approach to transaction recovery.

### Authentication and authorization

- Supabase-based authentication.
- JWT-based request authentication.
- Customer ownership validation.
- Administrative access restrictions.
- Database Row-Level Security.
- Server-side privileged operation handling.

### Transaction safety

- Idempotency controls.
- Checkout leases.
- Transaction version checks.
- Controlled inventory reservation.
- Recovery authorization.
- Duplicate operation protection.
- Independent recovery verification.

### Recovery integrity

- Structured recovery evidence.
- Recovery event records.
- Database-level mutation protection.
- SHA-256-based passport integrity checks.
- Recorded recovery outcomes.

### Credential handling

The following information must never be committed to a public repository:

- Supabase service role keys.
- Database passwords.
- OpenAI API keys.
- Private authentication tokens.
- Personal customer information.
- Private environment configuration files.

Keep credentials in local environment files or authorized hosting-platform secret stores.

### Sandbox payments

AutoHeal AI is currently a controlled demonstration platform.

```env
ENABLE_DEMO_MODE=true
ENABLE_REAL_PAYMENTS=false
```

The demonstrated payment workflow uses simulated payment records.

No real money movement is required to demonstrate the recovery engine.

---

## Verification and Development Checks

### Project structure verification

From the repository root:

```cmd
node verify_project.cjs
```

This utility checks expected project components and files.

It does not replace runtime integration testing.

### Backend syntax verification

```cmd
cd backend
.venv\Scripts\activate
python -m compileall -q app run_recovery_worker.py
```

### Customer TypeScript verification

```cmd
cd customer
npx tsc --noEmit
```

### Admin TypeScript verification

```cmd
cd admin
npx tsc --noEmit
```

### Customer production web build

```cmd
cd customer
npx expo export --platform web
```

### Admin production build

```cmd
cd admin
npm run build
```

### Runtime verification checklist

- Backend starts successfully.
- Customer website loads.
- Admin dashboard loads.
- Authentication works.
- Product catalog loads.
- Checkout operates in sandbox mode.
- Recovery worker connects successfully.
- Controlled failure can be demonstrated.
- Eligible recovery completes.
- Recovery Passport can be inspected.

The repository includes a testing directory structure. Comprehensive automated unit, integration, security, and load-test coverage remains an area for further development.

---

## Troubleshooting

### Backend fails to start

Check:

- Python virtual environment activation.
- Installed dependencies.
- Backend environment configuration.
- Supabase project availability.
- Whether port 8000 is already occupied.

### Customer website cannot connect to the API

Check:

- Backend server is running.
- Customer API URL is correct.
- API prefix matches backend configuration.
- Browser requests are permitted by the backend CORS configuration.
- Customer development server has been restarted after environment changes.

### Admin dashboard authentication fails

Check:

- Supabase URL and public API key.
- Administrator account existence.
- Application profile creation.
- Required administrator permissions.
- Backend authentication configuration.

### Recovery incident remains pending

Check:

- Recovery worker is running.
- Backend and worker use the same Supabase project.
- Required database migrations have been installed.
- Transaction is eligible for recovery.
- Recovery logs for retry or authorization information.

### Local AI is unavailable

Check:

```cmd
ollama list
```

Confirm that the required model is installed and the Ollama runtime is running.

The standard deterministic recovery worker can be used without local AI.

### Product images do not load

Check:

- Product image files are present.
- Image mapping paths are correct.
- Supabase storage bucket exists.
- Product image URLs point to accessible resources.
- Image files have appropriate redistribution permissions.

### Database migration fails

Check:

- The target is a fresh Supabase project.
- The PostgreSQL client version is compatible.
- Required extensions and managed schemas are available.
- The migration files are executed in the correct order.
- The connection user has the required permissions.

Do not bypass database security controls to resolve an installation error.

---

## Deployment Architecture

The application is structured to support separate deployment of its frontend applications, backend API, and recovery worker.

```mermaid
flowchart LR
    USER["Customer Browser"]
    ADMIN["Admin Browser"]
    CUSTOMER["Customer Web Hosting"]
    DASHBOARD["Admin Web Hosting"]
    API["Hosted FastAPI Service"]
    WORKER["Persistent Recovery Worker"]
    SUPABASE[("Supabase PostgreSQL")]
    AUTH["Supabase Auth"]
    STORAGE["Supabase Storage"]

    USER --> CUSTOMER
    ADMIN --> DASHBOARD
    CUSTOMER --> API
    DASHBOARD --> API
    CUSTOMER --> AUTH
    DASHBOARD --> AUTH
    CUSTOMER --> STORAGE
    API --> SUPABASE
    WORKER <--> SUPABASE
```

### Deployment strategy

| Component | Hosting approach |
| :--- | :--- |
| Customer Website | Static web or compatible frontend hosting |
| Admin Dashboard | Next.js-compatible hosting |
| Backend API | Python or container-compatible hosting |
| Recovery Worker | Persistent background worker hosting |
| Database | Supabase |
| Authentication | Supabase Auth |
| Product Storage | Supabase Storage |

The recovery worker requires a hosting environment capable of running a persistent background process.

A frontend-only hosting deployment is not sufficient to operate the entire recovery platform.

Live deployment links will be documented separately after deployment and verification.

---

## Business Applications

Although the current implementation focuses on an e-commerce demonstration, the underlying recovery architecture could be adapted to other transaction-oriented systems.

Potential applications include:

| Industry | Potential recovery scenario |
| :--- | :--- |
| E-commerce | Payment successful but order missing |
| Food Delivery | Payment completed but booking not confirmed |
| Travel | Payment successful but reservation incomplete |
| Ticketing | Payment completed but ticket not generated |
| Subscription Platforms | Payment successful but subscription not activated |
| Digital Services | Payment completed but service provisioning failed |

These are potential future applications, not currently implemented integrations.

---

## Project Limitations

AutoHeal AI 3.0 is a hackathon demonstration and development-stage platform.

Current limitations include:

- Payments are simulated rather than processed through a live payment gateway.
- The primary implemented chaos scenario is payment-success/order-missing.
- Recovery is limited to supported and eligible transaction states.
- Local AI inference depends on hardware and model availability.
- Unsafe or unsupported cases may require retries or manual review.
- Comprehensive automated test coverage is still under development.
- Independent fresh-project database restoration requires further verification.
- Original product image URLs require configuration for independent installations.
- Third-party product image attribution and redistribution rights require review.
- Production-scale reliability and security have not been independently audited.

These limitations are intentionally documented to distinguish demonstrated capabilities from future production requirements.

---

## Future Roadmap

- Live payment gateway reconciliation.
- Payment provider webhook integration.
- Additional controlled failure scenarios.
- Expanded recovery policies.
- Distributed recovery worker deployment.
- Advanced operational analytics.
- Multi-tenant business integration.
- Automated integration and security testing.
- Load testing and resilience benchmarking.
- External audit and compliance workflows.
- Enterprise recovery APIs.
- Expanded transaction recovery use cases.

---

## Hackathon Value Proposition

AutoHeal AI demonstrates how autonomous systems can improve commerce reliability without allowing unrestricted AI access to sensitive transaction operations.

The project combines:

- Applied artificial intelligence.
- Transactional backend engineering.
- Autonomous workflow orchestration.
- Safety-first recovery authorization.
- Database integrity controls.
- Chaos engineering.
- Full-stack application development.
- Explainable recovery documentation.
- Customer-centric product design.

The objective is not simply to build an AI chatbot or a failure-monitoring dashboard.

The objective is to demonstrate an intelligent operational system that can identify an eligible failure, safely attempt recovery, verify the result, and explain what happened.

---

## Contributors

Developed as a hackathon project by the AutoHeal AI team.

**Repository Maintainer**

[Lokesh Siginam](https://github.com/LokeshSiginam94)

**Project Repository**

https://github.com/LokeshSiginam94/AutoHeal-AI

---

## Acknowledgements

AutoHeal AI is built using open-source technologies and developer platforms, including:

- Python
- FastAPI
- React Native
- Expo
- Next.js
- TypeScript
- PostgreSQL
- Supabase
- Ollama
- Qwen
- Git and GitHub

We acknowledge the maintainers and contributors behind these technologies.

---

## License and Asset Attribution

Source code usage is subject to the license provided by the project maintainers.

Third-party dependencies remain subject to their respective licenses.

Product images may be subject to separate attribution, redistribution, and modification requirements.

Review the image manifest and image credits included with the product assets before redistributing or modifying third-party images.

No blanket redistribution permission is implied by the availability of this repository.

---

## Disclaimer

AutoHeal AI is an educational and hackathon demonstration platform.

It is not a certified payment processor, financial reconciliation service, or production-ready financial infrastructure provider.

The application must not be connected to real financial transactions without appropriate engineering validation, security auditing, payment-provider integration, operational controls, and applicable compliance review.

---

<div align="center">

# AutoHeal AI

### When Transactions Fail, Recovery Begins.

**Autonomous Recovery. Controlled Execution. Verified Outcomes.**

Built to make digital commerce more resilient.

<br>

If you find this project interesting, consider giving the repository a star.

[![GitHub Repository](https://img.shields.io/badge/GitHub-AutoHeal--AI-181717?style=for-the-badge&logo=github)](https://github.com/LokeshSiginam94/AutoHeal-AI)

**AutoHeal AI 3.0 — From Transaction Failure to Verified Recovery.**

</div>
"# AutoHeal-AI-Final" 

## Project History and Credits
Contributions from Lokesh Siginam and kurakulaphani93.
Original repository: https://github.com/LokeshSiginam94/AutoHeal-AI
