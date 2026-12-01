import os
import logging
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.core.config import settings

logger = logging.getLogger("cargoflow.database")
logging.basicConfig(level=logging.INFO)

class Base(DeclarativeBase):
    pass

engine = None
SessionLocal = None

def init_db_engine():
    global engine, SessionLocal
    primary_url = settings.DATABASE_URL
    if primary_url.startswith("postgres://"):
        primary_url = primary_url.replace("postgres://", "postgresql+psycopg://", 1)
    elif primary_url.startswith("postgresql://"):
        primary_url = primary_url.replace("postgresql://", "postgresql+psycopg://", 1)
    fallback_url = settings.SQLITE_FALLBACK_URL

    # If DATABASE_URL is explicitly postgresql, test with short connect_timeout
    is_postgres = "postgresql" in primary_url
    try:
        logger.info(f"Attempting connection to primary database: {primary_url.split('@')[-1] if '@' in primary_url else primary_url}")
        conn_args = {"connect_timeout": 2} if is_postgres else {}
        test_engine = create_engine(primary_url, pool_pre_ping=True, connect_args=conn_args)
        with test_engine.connect() as conn:
            conn.execute(select(1))
        engine = test_engine
        logger.info("Successfully connected to PostgreSQL database.")
    except Exception as e:
        logger.warning(
            f"Primary database connection unavailable ({e.__class__.__name__}). "
            f"Activating resilient SQLite storage ({fallback_url}) for seamless operations."
        )
        engine = create_engine(
            fallback_url, 
            connect_args={"check_same_thread": False}
        )

    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return engine

init_db_engine()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
