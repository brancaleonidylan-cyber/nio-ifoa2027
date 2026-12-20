from fastapi import APIRouter
from pydantic import BaseModel, EmailStr
from sqlalchemy import text

from app.database import DEMO_TENANT_ID, ensure_demo_tenant, get_engine

router = APIRouter(prefix="/clients", tags=["clients"])


class ClientIn(BaseModel):
    name: str
    email: EmailStr | None = None
    vat_id: str | None = None


@router.post("")
def create_client(payload: ClientIn):
    with get_engine().begin() as connection:
        ensure_demo_tenant(connection)
        result = connection.execute(
            text(
                """
                INSERT INTO clients (tenant_id, name, email, vat_id)
                VALUES (:tenant_id, :name, :email, :vat_id)
                """
            ),
            {
                "tenant_id": DEMO_TENANT_ID,
                "name": payload.name,
                "email": str(payload.email) if payload.email is not None else None,
                "vat_id": payload.vat_id,
            },
        )
        client_id = result.lastrowid
        if client_id is None:
            raise RuntimeError("MySQL did not return an ID for the new client.")

        return {
            "id": client_id,
            "tenant_id": DEMO_TENANT_ID,
            **payload.model_dump(),
        }


@router.get("")
def list_clients():
    with get_engine().begin() as connection:
        ensure_demo_tenant(connection)
        rows = connection.execute(
            text(
                """
                SELECT id, tenant_id, name, email, vat_id
                FROM clients
                WHERE tenant_id = :tenant_id
                ORDER BY id
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).mappings()
        return [dict(row) for row in rows]
