from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import text

from app.database import DEMO_TENANT_ID, ensure_demo_tenant, get_engine

router = APIRouter(prefix="/quotes", tags=["quotes"])

QuoteStatus = Literal["bozza", "inviato", "accettato", "rifiutato"]


class QuoteIn(BaseModel):
    client_id: int = Field(gt=0, strict=True)
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    subtotal_cents: int = Field(ge=0, strict=True)
    vat_bps: int = Field(ge=0, strict=True)
    status: QuoteStatus = "bozza"

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        title = value.strip()
        if not title:
            raise ValueError("Il titolo del preventivo è obbligatorio.")
        return title

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        description = value.strip()
        return description or None


def _calculate_vat_cents(subtotal_cents: int, vat_bps: int) -> int:
    vat_cents = (
        Decimal(subtotal_cents) * Decimal(vat_bps) / Decimal(10_000)
    ).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return int(vat_cents)


def _quote_select() -> str:
    return """
        SELECT
            q.id,
            q.tenant_id,
            q.client_id,
            c.name AS client_name,
            q.title,
            q.description,
            q.status,
            q.subtotal_cents,
            q.vat_bps,
            q.vat_cents,
            q.total_cents,
            q.created_at
        FROM quotes AS q
        JOIN clients AS c
            ON c.id = q.client_id AND c.tenant_id = q.tenant_id
    """


@router.get("")
def list_quotes():
    with get_engine().connect() as connection:
        rows = connection.execute(
            text(
                _quote_select()
                + """
                WHERE q.tenant_id = :tenant_id
                ORDER BY q.created_at DESC, q.id DESC
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).mappings()
        return [dict(row) for row in rows]


@router.post("")
def create_quote(payload: QuoteIn):
    with get_engine().begin() as connection:
        ensure_demo_tenant(connection)
        client_exists = connection.execute(
            text(
                """
                SELECT 1
                FROM clients
                WHERE id = :client_id AND tenant_id = :tenant_id
                """
            ),
            {"client_id": payload.client_id, "tenant_id": DEMO_TENANT_ID},
        ).scalar_one_or_none()
        if client_exists is None:
            raise HTTPException(
                status_code=404,
                detail=(
                    f"Cliente con ID {payload.client_id} non trovato "
                    f"per il tenant {DEMO_TENANT_ID}."
                ),
            )

        vat_cents = _calculate_vat_cents(payload.subtotal_cents, payload.vat_bps)
        total_cents = payload.subtotal_cents + vat_cents
        result = connection.execute(
            text(
                """
                INSERT INTO quotes (
                    tenant_id,
                    client_id,
                    title,
                    description,
                    status,
                    subtotal_cents,
                    vat_bps,
                    vat_cents,
                    total_cents
                )
                VALUES (
                    :tenant_id,
                    :client_id,
                    :title,
                    :description,
                    :status,
                    :subtotal_cents,
                    :vat_bps,
                    :vat_cents,
                    :total_cents
                )
                """
            ),
            {
                "tenant_id": DEMO_TENANT_ID,
                "client_id": payload.client_id,
                "title": payload.title,
                "description": payload.description,
                "status": payload.status,
                "subtotal_cents": payload.subtotal_cents,
                "vat_bps": payload.vat_bps,
                "vat_cents": vat_cents,
                "total_cents": total_cents,
            },
        )
        quote_id = result.lastrowid
        if quote_id is None:
            raise RuntimeError("MySQL non ha restituito l'ID del preventivo.")

        row = connection.execute(
            text(
                _quote_select()
                + """
                WHERE q.id = :quote_id AND q.tenant_id = :tenant_id
                """
            ),
            {"quote_id": quote_id, "tenant_id": DEMO_TENANT_ID},
        ).mappings().one()
        return dict(row)
