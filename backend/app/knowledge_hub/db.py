"""Private PostgreSQL schema or a local SQLite file for desktop and development."""
from collections.abc import Iterator
from datetime import datetime, timezone
from functools import lru_cache
import os
from pathlib import Path
from threading import Lock

from sqlalchemy import create_engine, event, text, Engine, String
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Migration(Base):
    __tablename__ = "kh_migrations"
    version: Mapped[str] = mapped_column(String(80), primary_key=True)


def now() -> datetime:
    return datetime.now(timezone.utc)


def utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def connect(url: str) -> Engine:
    config = make_url(url)
    if config.get_backend_name() == "postgresql":
        return create_engine(config.set(drivername="postgresql+psycopg"), pool_pre_ping=True,
                             connect_args={"options": "-c search_path=knowledge_hub -c statement_timeout=20000 -c timezone=UTC"})
    if config.get_backend_name() != "sqlite":
        raise ValueError("Knowledge Hub requires SQLite or PostgreSQL")
    engine = create_engine(config, connect_args={"check_same_thread": False, "timeout": 20})

    @event.listens_for(engine, "connect")
    def configure(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")
    return engine


def migrate(engine: Engine):
    from . import api, catalog  # noqa: F401 - register the complete model set
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(text("SELECT pg_advisory_xact_lock(7124091)"))
            conn.execute(text("CREATE SCHEMA IF NOT EXISTS knowledge_hub"))
            conn.execute(text("REVOKE ALL ON SCHEMA knowledge_hub FROM PUBLIC"))
        else:
            conn.exec_driver_sql("BEGIN IMMEDIATE")
        Base.metadata.create_all(conn)
        with Session(bind=conn) as db:
            if not db.get(Migration, "001-initial"):
                if engine.dialect.name == "postgresql":
                    # Firebase authorization is performed server-side. Deny direct access to nonowners.
                    for table in Base.metadata.sorted_tables:
                        conn.exec_driver_sql(f'ALTER TABLE "{table.name}" ENABLE ROW LEVEL SECURITY')
                catalog.seed(db)
                db.add(Migration(version="001-initial"))
                db.flush()


_lock = Lock()


@lru_cache(maxsize=1)
def initialized_engine():
    url = os.getenv("KNOWLEDGE_HUB_DATABASE_URL")
    if not url:
        folder = Path.home() / ".mycsassistant"
        folder.mkdir(mode=0o700, exist_ok=True)
        url = f"sqlite:///{folder / 'knowledge-hub.sqlite3'}"
    engine = connect(url)
    migrate(engine)
    return engine


def get_db() -> Iterator[Session]:
    with _lock:
        engine = initialized_engine()
    with Session(engine, expire_on_commit=False) as db:
        yield db
