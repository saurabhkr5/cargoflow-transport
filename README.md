# CargoFlow Enterprise — Transport Operations & Billing Platform

CargoFlow Enterprise is an industry-grade logistics and transport ERP designed around real-world freight operations: physical Lorry Receipt (LR) bill handovers, warehouse staging, vehicle dispatch with Delivery Run Sheets (DRS), proof-of-delivery (POD) reconciliation, and two-step cashier cash settlement.

---

## 🚀 Key Industry-Level Enhancements

### 1. Complete Transport Lifecycle & Core Workflows
- **Consignment Booking (LR Entry)**: Full party autocomplete, GSTIN capture, freight breakdown (Basic Freight, Loading/Hamali, Door Delivery fee), and payment terms (`To Pay`, `Paid`, `TBB - Corporate Account`).
- **Warehouse & Staging Hub**: Live staging inventory, cargo categorization by destination locality, package counts and gross weight tracking.
- **Dispatch & Delivery Run Sheets (DRS)**: Group staged bills by delivery route, assign vehicles & drivers, generate Delivery Challan with printable handover manifest.
- **Physical Bill Return & POD Reconciliation**: Driver reconciliation desk to mark stamped/signed physical bills returned, record receiver signee name, and collect delivery cash in a single transaction.
- **Collections & Two-Step Cash Settlement**: Cashier reconciliation screen. Drivers submit cash collected; Accounts Officers verify physical cash in drawer, issue official money receipts, and track pending vs verified cash.
- **Financial Aging & Credit Register**: Outstanding balance tracking across 0-7, 8-15, 16-30, and 30+ day aging buckets.

### 2. High-Definition Printable PDF Documents (ReportLab Engine)
- **Lorry Receipt (LR) / Consignment Note**: Generates multi-copy transport bill (Consignor Copy, Consignee/POD Copy) with terms & conditions, carrier declarations, and signature blocks.
- **Delivery Challan (DRS Manifest)**: Route manifest for drivers with consignee addresses, package counts, To-Pay collection amounts, and signature columns.
- **Money Receipt**: Official financial receipt with cashier verification stamp and balance breakdown.

### 3. Architecture & Security
- **Domain-Driven Modular Backend**: Clean separation into `core/`, `models/`, `schemas/`, `routers/`, and `services/`.
- **JWT Authentication & RBAC**: Roles for `Admin`, `Branch Manager`, `Booking Clerk`, `Cashier`, and `Driver`.
- **Dual-Engine Resilient Database Layer**: Native PostgreSQL support via Docker Compose with automatic SQLite fallback (`sqlite:///./cargoflow.db`) for immediate zero-config local development.
- **Automatic Seed Data**: Realistic Indian transport sample data (Sharma Traders, Balaji Hardware, Apex Pharma, vehicles, drivers, and pre-staged consignments) loaded on initial startup.
- **Full Test Coverage**: 11 automated pytest test suites covering health, auth, bookings, bill generation, dispatch, returns, cashier verification, reports, and audit logging.

---

## 🛠️ Quick Start

### Option A: Run with Docker (Recommended for Production)
Make sure Docker Desktop is running, then run:

```bash
docker compose up --build
```

Access the application:
- **Frontend Dashboard**: [http://localhost:5173](http://localhost:5173)
- **Interactive Swagger API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **API Health Check**: [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

### Option B: Run Locally without Docker (Zero-Config)

#### 1. Backend:
```bash
cd backend
python -m venv .venv

# On Windows PowerShell:
.venv\Scripts\Activate.ps1
# On Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
*(If PostgreSQL is not running locally, the system automatically falls back to high-performance local SQLite storage with zero extra setup).*

#### 2. Run Automated Pytest Suite:
```bash
# From workspace root:
$env:PYTHONPATH='backend'; backend\.venv\Scripts\pytest.exe backend\tests\test_api.py -v
```

#### 3. Frontend:
```bash
cd frontend
npm install
npm run dev
```

---

## 📦 Modular Backend Structure

```
backend/
├── app/
│   ├── main.py                     # FastAPI application factory & lifecycle
│   ├── database.py                 # Resilient SQLAlchemy 2.0 engine (Postgres/SQLite)
│   ├── core/
│   │   ├── config.py               # Pydantic Settings & environment variables
│   │   └── security.py             # Bcrypt password hashing & JWT handling
│   ├── models.py                   # Domain models (User, Customer, Booking, Bill, Runsheet, Payment, Audit)
│   ├── schemas.py                  # Pydantic v2 validation schemas
│   ├── services/
│   │   ├── pdf_generator.py        # ReportLab PDF engine (LR, DRS Challan, Receipt)
│   │   └── seed_data.py            # Automated demo data seeder
│   └── routers/
│       ├── auth.py                 # /api/auth (Login, register, user profiles)
│       ├── customers.py            # /api/customers (Directory & multi-address)
│       ├── bookings.py             # /api/bookings (Consignment LR creation)
│       ├── bills.py                # /api/bills (Register, search, filters & LR PDF)
│       ├── warehouse.py            # /api/warehouse (Hub inventory & staging)
│       ├── dispatch.py             # /api/dispatch (Runsheets & Challan PDF)
│       ├── returns.py              # /api/returns (Driver POD & delivery reconciliation)
│       ├── payments.py             # /api/payments (Cashier verification & Receipt PDF)
│       ├── reports.py              # /api/reports (Financial aging & area metrics)
│       └── audit.py                # /api/audit (System audit trail)
└── tests/
    └── test_api.py                 # Full pytest integration test suite
```

---

## 👥 Default Demo Credentials

| Role | Email | Password | Primary Functions |
|---|---|---|---|
| **Admin** | `admin@cargoflow.com` | `admin123` | Full system audit, config, reports |
| **Booking Clerk** | `booking@cargoflow.com` | `clerk123` | Customer entry, cargo booking, LR print |
| **Cashier / Accounts** | `cashier@cargoflow.com` | `cashier123` | Cash handover verification, money receipts |

---

## 📄 License & Commercial Use
CargoFlow Enterprise is ready for transport and freight hub deployments.
