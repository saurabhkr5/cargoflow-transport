import logging
from contextlib import asynccontextmanager
from decimal import Decimal
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.config import settings
from app.database import Base, engine, get_db, SessionLocal
from app import models
from app.services.seed_data import seed_initial_data

from app.routers import (
    auth,
    customers,
    bookings,
    bills,
    warehouse,
    dispatch,
    returns,
    payments,
    reports,
    audit,
    goods,
    locations,
    tracking
)

logger = logging.getLogger("cargoflow")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing CargoFlow Enterprise...")
    try:
        Base.metadata.create_all(bind=engine)
        # Seed initial master data if database is empty
        with SessionLocal() as db:
            seed_initial_data(db)
        logger.info("Database schemas and seed data verified.")
    except Exception as e:
        logger.error(f"Error during database initialization: {e}")
    yield
    logger.info("CargoFlow Enterprise shutdown completed.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="Enterprise Transport Operations, Dispatch Manifesting, Physical Bill Reconciliation and Financial Billing Engine",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Domain Routers
app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(bookings.router)
app.include_router(bills.router)
app.include_router(warehouse.router)
app.include_router(dispatch.router)
app.include_router(returns.router)
app.include_router(payments.router)
app.include_router(reports.router)
app.include_router(audit.router)
app.include_router(goods.router)
app.include_router(locations.router)
app.include_router(tracking.router)

@app.get("/api/health", tags=["Health"])
def health():
    return {
        "status": "healthy",
        "service": "CargoFlow Enterprise Logistics Platform",
        "version": settings.PROJECT_VERSION,
        "engine": str(engine.url.drivername) if engine else "unknown"
    }

# Backwards compatibility endpoint for previous summary path
@app.get("/api/dashboard/summary", tags=["Dashboard"])
def legacy_dashboard_summary(db: Session = Depends(get_db)):
    return reports.get_dashboard_summary(db)

# --- Production Static Files Serving for Unified Deployment ---
import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

static_dir = os.path.join(os.path.dirname(__file__), "..", "static")
if not os.path.exists(static_dir):
    static_dir = os.path.join(os.getcwd(), "static")

if os.path.exists(static_dir):
    assets_dir = os.path.join(static_dir, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend_spa(full_path: str):
        # Allow API and Docs routes to pass through
        if full_path.startswith("api") or full_path.startswith("docs") or full_path.startswith("openapi.json"):
            return None
        file_path = os.path.join(static_dir, full_path)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(static_dir, "index.html"))

