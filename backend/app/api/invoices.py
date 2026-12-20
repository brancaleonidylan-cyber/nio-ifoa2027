from decimal import Decimal, ROUND_HALF_UP
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.database import DEMO_TENANT_ID, ensure_demo_tenant, get_engine

router = APIRouter(prefix="/invoices", tags=["invoices"])

InvoiceStatus = Literal["bozza", "emessa", "pagata", "scaduta"]


class InvoiceIn(BaseModel):
    client_id: int = Field(gt=0, strict=True)
    quote_id: int | None = Field(default=None, gt=0, strict=True)
    number: str = Field(min_length=1, max_length=50)
    issued_at: date
    due_date: date | None = None
    status: InvoiceStatus = "bozza"
    subtotal_cents: int = Field(ge=0, strict=True)
    vat_bps: int = Field(default=2200, ge=0, strict=True)
    notes: str | None = Field(default=None, max_length=4000)


def _calculate_vat_cents(subtotal_cents: int, vat_bps: int) -> int:
    vat_cents = (
        Decimal(subtotal_cents) * Decimal(vat_bps) / Decimal(10_000)
    ).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return int(vat_cents)


def _invoice_select() -> str:
    return """
        SELECT
            i.id,
            i.tenant_id,
            i.client_id,
            c.name AS client_name,
            i.quote_id,
            i.number,
            i.issued_at,
            i.due_date,
            i.status,
            i.subtotal_cents,
            i.vat_bps,
            i.vat_cents,
            i.total_cents,
            i.notes,
            i.created_at
        FROM invoices AS i
        JOIN clients AS c
            ON c.id = i.client_id AND c.tenant_id = i.tenant_id
    """


@router.get("")
def list_invoices():
    with get_engine().connect() as connection:
        rows = connection.execute(
            text(_invoice_select() + """
                WHERE i.tenant_id = :tenant_id
                ORDER BY i.created_at DESC, i.id DESC
            """),
            {"tenant_id": DEMO_TENANT_ID},
        ).mappings()
        return [dict(row) for row in rows]


@router.post("")
def create_invoice(payload: InvoiceIn):
    with get_engine().begin() as connection:
        ensure_demo_tenant(connection)

        client_exists = connection.execute(
            text("SELECT 1 FROM clients WHERE id = :client_id AND tenant_id = :tenant_id"),
            {"client_id": payload.client_id, "tenant_id": DEMO_TENANT_ID},
        ).scalar_one_or_none()
        if client_exists is None:
            raise HTTPException(status_code=404, detail="Cliente non trovato.")

        if payload.quote_id is not None:
            quote_exists = connection.execute(
                text("SELECT 1 FROM quotes WHERE id = :quote_id AND tenant_id = :tenant_id"),
                {"quote_id": payload.quote_id, "tenant_id": DEMO_TENANT_ID},
            ).scalar_one_or_none()
            if quote_exists is None:
                raise HTTPException(status_code=404, detail="Preventivo non trovato.")

        vat_cents = _calculate_vat_cents(payload.subtotal_cents, payload.vat_bps)
        total_cents = payload.subtotal_cents + vat_cents

        result = connection.execute(
            text("""
                INSERT INTO invoices (
                    tenant_id, client_id, quote_id, number, issued_at, due_date,
                    status, subtotal_cents, vat_bps, vat_cents, total_cents, notes
                )
                VALUES (
                    :tenant_id, :client_id, :quote_id, :number, :issued_at, :due_date,
                    :status, :subtotal_cents, :vat_bps, :vat_cents, :total_cents, :notes
                )
            """),
            {
                "tenant_id": DEMO_TENANT_ID,
                "client_id": payload.client_id,
                "quote_id": payload.quote_id,
                "number": payload.number.strip(),
                "issued_at": payload.issued_at,
                "due_date": payload.due_date,
                "status": payload.status,
                "subtotal_cents": payload.subtotal_cents,
                "vat_bps": payload.vat_bps,
                "vat_cents": vat_cents,
                "total_cents": total_cents,
                "notes": payload.notes,
            },
        )
        invoice_id = result.lastrowid
        row = connection.execute(
            text(_invoice_select() + " WHERE i.id = :invoice_id AND i.tenant_id = :tenant_id"),
            {"invoice_id": invoice_id, "tenant_id": DEMO_TENANT_ID},
        ).mappings().one()
        return dict(row)
    