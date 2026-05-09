import os
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session
from typing import Generator

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://sreye:sreye_dev@localhost:5432/sreye")

engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_size=10, max_overflow=20)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Cria todas as tabelas e configura TimescaleDB."""
    from models import api_definition, api_endpoint, service, metric, slo, alert  # noqa

    with engine.connect() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;"))
        conn.commit()

    Base.metadata.create_all(bind=engine)

    with engine.connect() as conn:
        conn.execute(text("""
            SELECT create_hypertable(
                'metrics', 'time',
                if_not_exists => TRUE,
                migrate_data  => TRUE
            );
        """))
        conn.execute(text("""
            ALTER TABLE metrics SET (
                timescaledb.compress,
                timescaledb.compress_orderby = 'time DESC'
            );
        """))
        for stmt in [
            "SELECT add_compression_policy('metrics', INTERVAL '7 days',  if_not_exists => TRUE);",
            "SELECT add_retention_policy(  'metrics', INTERVAL '30 days', if_not_exists => TRUE);",
        ]:
            try:
                conn.execute(text(stmt))
            except Exception:
                pass
        conn.commit()
