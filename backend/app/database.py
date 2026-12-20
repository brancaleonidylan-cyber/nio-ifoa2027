import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Connection, Engine

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEMO_TENANT_ID = 1
load_dotenv(PROJECT_ROOT / ".env")


def ensure_demo_tenant(connection: Connection) -> None:
    connection.execute(
        text(
            """
            INSERT INTO tenants (id, name)
            VALUES (:tenant_id, :name)
            ON DUPLICATE KEY UPDATE id = id
            """
        ),
        {"tenant_id": DEMO_TENANT_ID, "name": "Tenant Demo"},
    )


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    database_url = os.getenv("DATABASE_URL")
    if not database_url or "CHANGE_ME" in database_url:
        raise RuntimeError(
            "DATABASE_URL is missing or still has its example value. "
            "Configure it in the project .env file."
        )

    return create_engine(database_url, pool_pre_ping=True)


def check_database_connection() -> None:
    with get_engine().connect() as connection:
        connection.execute(text("SELECT 1"))
