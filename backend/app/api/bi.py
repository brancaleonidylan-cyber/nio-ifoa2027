from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter
from sqlalchemy import text

from app.database import DEMO_TENANT_ID, get_engine

router = APIRouter(prefix="/bi", tags=["bi"])


@router.get("/kpis")
def get_kpis():
    with get_engine().connect() as connection:
        invoice_count, revenue_cents = connection.execute(
            text(
                """
                SELECT COUNT(*), SUM(total_cents)
                FROM fact_invoices
                WHERE tenant_id = :tenant_id
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).one()
        quote_count, quote_total_cents = connection.execute(
            text(
                """
                SELECT COUNT(*), SUM(total_cents)
                FROM fact_quotes
                WHERE tenant_id = :tenant_id
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).one()

        invoice_count = int(invoice_count)
        quote_count = int(quote_count)
        revenue_cents = int(revenue_cents) if revenue_cents is not None else None
        quote_total_cents = (
            int(quote_total_cents) if quote_total_cents is not None else None
        )
        average_ticket_cents = (
            int(
                (Decimal(revenue_cents) / invoice_count).quantize(
                    Decimal("1"), rounding=ROUND_HALF_UP
                )
            )
            if invoice_count and revenue_cents is not None
            else None
        )

        status_rows = connection.execute(
            text(
                """
                SELECT
                    s.status,
                    COUNT(*) AS invoice_count,
                    SUM(f.total_cents) AS total_cents
                FROM fact_invoices AS f
                JOIN dim_status AS s
                    ON s.status_key = f.status_key
                    AND s.domain = 'invoice'
                WHERE f.tenant_id = :tenant_id
                GROUP BY s.status
                ORDER BY s.status
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).mappings()
        invoices_by_status = [
            {
                "status": row["status"],
                "count": int(row["invoice_count"]),
                "total_cents": int(row["total_cents"]),
            }
            for row in status_rows
        ]

        client_rows = connection.execute(
            text(
                """
                SELECT
                    c.client_id,
                    c.name AS client_name,
                    SUM(f.total_cents) AS total_cents,
                    COUNT(*) AS invoice_count
                FROM fact_invoices AS f
                JOIN dim_client AS c
                    ON c.client_key = f.client_key
                    AND c.tenant_id = f.tenant_id
                WHERE f.tenant_id = :tenant_id
                GROUP BY c.client_key, c.client_id, c.name
                ORDER BY total_cents DESC, c.name
                LIMIT 5
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).mappings()
        top_clients = [
            {
                "client_id": int(row["client_id"]),
                "client_name": row["client_name"],
                "total_cents": int(row["total_cents"]),
                "invoice_count": int(row["invoice_count"]),
            }
            for row in client_rows
        ]

        month_rows = connection.execute(
            text(
                """
                SELECT
                    d.year,
                    d.month,
                    d.month_name,
                    SUM(f.total_cents) AS total_cents,
                    COUNT(*) AS invoice_count
                FROM fact_invoices AS f
                JOIN dim_date AS d ON d.date_key = f.issued_date_key
                WHERE f.tenant_id = :tenant_id
                GROUP BY d.year, d.month, d.month_name
                ORDER BY d.year, d.month
                """
            ),
            {"tenant_id": DEMO_TENANT_ID},
        ).mappings()
        revenue_by_month = [
            {
                "year": int(row["year"]),
                "month": int(row["month"]),
                "month_name": row["month_name"],
                "total_cents": int(row["total_cents"]),
                "invoice_count": int(row["invoice_count"]),
            }
            for row in month_rows
        ]

    return {
        "total_revenue_cents": revenue_cents,
        "invoice_count": invoice_count,
        "average_ticket_cents": average_ticket_cents,
        "total_quotes_cents": quote_total_cents,
        "quote_count": quote_count,
        "conversion_rate_percent": None,
        "conversion_rate_note": (
            "Dati insufficienti: fact_invoices non collega le fatture ai preventivi."
        ),
        "invoices_by_status": invoices_by_status,
        "top_clients": top_clients,
        "revenue_by_month": revenue_by_month,
    }
