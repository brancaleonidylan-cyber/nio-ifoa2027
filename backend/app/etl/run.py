import json
import sys
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import Engine, text

from app.database import get_engine

QUOTE_STATUSES = {"bozza", "inviato", "accettato", "rifiutato"}
INVOICE_STATUSES = {"bozza", "emessa", "pagata", "scaduta"}
MONTH_NAMES = (
    "gennaio",
    "febbraio",
    "marzo",
    "aprile",
    "maggio",
    "giugno",
    "luglio",
    "agosto",
    "settembre",
    "ottobre",
    "novembre",
    "dicembre",
)
WEEKDAY_NAMES = (
    "lunedì",
    "martedì",
    "mercoledì",
    "giovedì",
    "venerdì",
    "sabato",
    "domenica",
)


def _extract(engine: Engine) -> dict[str, list[dict[str, Any]]]:
    queries = {
        "clients": """
            SELECT id, tenant_id, name, email, vat_id
            FROM clients
            ORDER BY tenant_id, id
        """,
        "quotes": """
            SELECT
                id,
                tenant_id,
                client_id,
                status,
                subtotal_cents,
                vat_cents,
                total_cents,
                created_at
            FROM quotes
            ORDER BY tenant_id, id
        """,
        "invoices": """
            SELECT
                id,
                tenant_id,
                client_id,
                status,
                subtotal_cents,
                vat_cents,
                total_cents,
                issued_at,
                COALESCE(due_date, due_at) AS due_date
            FROM invoices
            ORDER BY tenant_id, id
        """,
    }
    with engine.connect() as connection:
        return {
            table: [dict(row) for row in connection.execute(text(query)).mappings()]
            for table, query in queries.items()
        }


def _positive_integer(value: Any, field: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ValueError(f"{field} deve essere un intero positivo.")
    return value


def _cents(value: Any, field: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise ValueError(f"{field} deve essere un importo in centesimi non negativo.")
    return value


def _date_value(value: Any, field: str) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError(f"{field} non contiene una data valida.") from exc
    raise ValueError(f"{field} non contiene una data valida.")


def _normalize_client(row: dict[str, Any]) -> dict[str, Any]:
    tenant_id = _positive_integer(row.get("tenant_id"), "tenant_id")
    client_id = _positive_integer(row.get("id"), "client_id")
    name = row.get("name")
    if not isinstance(name, str) or not " ".join(name.split()):
        raise ValueError("Il nome del cliente è obbligatorio.")

    email = row.get("email")
    if email is not None and not isinstance(email, str):
        raise ValueError("L'email del cliente deve essere testo.")
    vat_id = row.get("vat_id")
    if vat_id is not None and not isinstance(vat_id, str):
        raise ValueError("La partita IVA del cliente deve essere testo.")

    return {
        "tenant_id": tenant_id,
        "client_id": client_id,
        "name": " ".join(name.split()),
        "email": email.strip().lower() or None if email is not None else None,
        "vat_id": vat_id.strip() or None if vat_id is not None else None,
    }


def _normalize_fact(
    row: dict[str, Any],
    domain: str,
    statuses: set[str],
    client_keys: set[tuple[int, int]],
) -> dict[str, Any]:
    record_id = _positive_integer(row.get("id"), f"{domain}_id")
    tenant_id = _positive_integer(row.get("tenant_id"), "tenant_id")
    client_id = _positive_integer(row.get("client_id"), "client_id")
    if (tenant_id, client_id) not in client_keys:
        raise ValueError(
            f"Il cliente {client_id} non esiste o non è valido per il tenant {tenant_id}."
        )

    status_value = row.get("status")
    status = status_value.strip().lower() if isinstance(status_value, str) else ""
    if status not in statuses:
        accepted = ", ".join(sorted(statuses))
        raise ValueError(
            f"Stato {status_value!r} non valido per {domain}; valori ammessi: {accepted}."
        )

    subtotal_cents = _cents(row.get("subtotal_cents"), "subtotal_cents")
    vat_cents = _cents(row.get("vat_cents"), "vat_cents")
    total_cents = _cents(row.get("total_cents"), "total_cents")
    if total_cents != subtotal_cents + vat_cents:
        raise ValueError("total_cents deve essere uguale a imponibile + IVA.")

    if domain == "quote":
        created_at = _date_value(row.get("created_at"), "created_at")
        return {
            "tenant_id": tenant_id,
            "record_id": record_id,
            "client_id": client_id,
            "status": status,
            "subtotal_cents": subtotal_cents,
            "vat_cents": vat_cents,
            "total_cents": total_cents,
            "created_date": created_at,
        }

    issued_at = _date_value(row.get("issued_at"), "issued_at")
    due_date = _date_value(row.get("due_date"), "due_date")
    return {
        "tenant_id": tenant_id,
        "record_id": record_id,
        "client_id": client_id,
        "status": status,
        "subtotal_cents": subtotal_cents,
        "vat_cents": vat_cents,
        "total_cents": total_cents,
        "issued_date": issued_at,
        "due_date": due_date,
    }


def _json_default(value: Any) -> str:
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return str(value)


def _source_id(row: dict[str, Any]) -> str | None:
    value = row.get("id")
    return None if value is None else str(value)


def _quarantine(
    connection: Any,
    run_id: int,
    table: str,
    row: dict[str, Any],
    reason: str,
) -> None:
    connection.execute(
        text(
            """
            INSERT INTO etl_quarantine (run_id, source_table, source_id, reason, payload)
            VALUES (:run_id, :source_table, :source_id, :reason, :payload)
            """
        ),
        {
            "run_id": run_id,
            "source_table": table,
            "source_id": _source_id(row),
            "reason": reason[:500],
            "payload": json.dumps(row, default=_json_default, ensure_ascii=False),
        },
    )


def _upsert_client(connection: Any, client: dict[str, Any]) -> int:
    connection.execute(
        text(
            """
            INSERT INTO dim_client (tenant_id, client_id, name, email, vat_id)
            VALUES (:tenant_id, :client_id, :name, :email, :vat_id)
            ON DUPLICATE KEY UPDATE
                name = VALUES(name),
                email = VALUES(email),
                vat_id = VALUES(vat_id)
            """
        ),
        client,
    )
    return connection.execute(
        text(
            """
            SELECT client_key
            FROM dim_client
            WHERE tenant_id = :tenant_id AND client_id = :client_id
            """
        ),
        client,
    ).scalar_one()


def _upsert_status(connection: Any, domain: str, status: str) -> int:
    connection.execute(
        text(
            """
            INSERT INTO dim_status (domain, status)
            VALUES (:domain, :status)
            ON DUPLICATE KEY UPDATE status = VALUES(status)
            """
        ),
        {"domain": domain, "status": status},
    )
    return connection.execute(
        text("SELECT status_key FROM dim_status WHERE domain = :domain AND status = :status"),
        {"domain": domain, "status": status},
    ).scalar_one()


def _upsert_date(connection: Any, value: date | None) -> int | None:
    if value is None:
        return None
    date_key = int(value.strftime("%Y%m%d"))
    connection.execute(
        text(
            """
            INSERT INTO dim_date (
                date_key, full_date, `year`, quarter, `month`, month_name, `day`, weekday_name
            )
            VALUES (
                :date_key, :full_date, :year, :quarter, :month, :month_name, :day, :weekday_name
            )
            ON DUPLICATE KEY UPDATE
                date_key = VALUES(date_key),
                `year` = VALUES(`year`),
                quarter = VALUES(quarter),
                `month` = VALUES(`month`),
                month_name = VALUES(month_name),
                `day` = VALUES(`day`),
                weekday_name = VALUES(weekday_name)
            """
        ),
        {
            "date_key": date_key,
            "full_date": value,
            "year": value.year,
            "quarter": (value.month - 1) // 3 + 1,
            "month": value.month,
            "month_name": MONTH_NAMES[value.month - 1],
            "day": value.day,
            "weekday_name": WEEKDAY_NAMES[value.weekday()],
        },
    )
    return date_key


def _extract_report(connection: Any, table: str) -> tuple[int, int]:
    count, total_cents = connection.execute(
        text(f"SELECT COUNT(*), COALESCE(SUM(total_cents), 0) FROM {table}")
    ).one()
    return int(count), int(total_cents)


def _start_run(engine: Engine) -> int:
    with engine.begin() as connection:
        result = connection.execute(
            text(
                """
                INSERT INTO etl_runs (started_at, status, message)
                VALUES (CURRENT_TIMESTAMP, 'running', 'Esecuzione ETL in corso.')
                """
            )
        )
        if result.lastrowid is None:
            raise RuntimeError("MySQL non ha restituito l'ID dell'esecuzione ETL.")
        return int(result.lastrowid)


def run_etl() -> dict[str, Any]:
    engine = get_engine()
    run_id = _start_run(engine)
    rows_read = 0
    rows_loaded = 0
    rows_quarantine = 0
    rows_duplicates = 0

    try:
        sources = _extract(engine)
        rows_read = sum(len(rows) for rows in sources.values())
        quarantined: list[tuple[str, dict[str, Any], str]] = []
        clients: list[dict[str, Any]] = []
        client_keys: set[tuple[int, int]] = set()

        for row in sources["clients"]:
            try:
                client = _normalize_client(row)
            except (TypeError, ValueError) as exc:
                quarantined.append(("clients", row, str(exc)))
                continue
            clients.append(client)
            client_keys.add((client["tenant_id"], client["client_id"]))

        facts: dict[str, list[dict[str, Any]]] = {"quotes": [], "invoices": []}
        definitions = {
            "quotes": ("quote", QUOTE_STATUSES),
            "invoices": ("invoice", INVOICE_STATUSES),
        }
        for table, (domain, statuses) in definitions.items():
            for row in sources[table]:
                try:
                    fact = _normalize_fact(row, domain, statuses, client_keys)
                except (TypeError, ValueError) as exc:
                    quarantined.append((table, row, str(exc)))
                    continue
                facts[table].append(fact)

        rows_loaded = len(clients) + len(facts["quotes"]) + len(facts["invoices"])
        rows_quarantine = len(quarantined)

        with engine.begin() as connection:
            for client in clients:
                exists = connection.execute(
                    text(
                        """
                        SELECT 1 FROM dim_client
                        WHERE tenant_id = :tenant_id AND client_id = :client_id
                        """
                    ),
                    client,
                ).scalar_one_or_none()
                if exists is not None:
                    rows_duplicates += 1
                client_key = _upsert_client(connection, client)
                client["client_key"] = client_key

            for table, domain in (("quotes", "quote"), ("invoices", "invoice")):
                for fact in facts[table]:
                    source_key = "quote_id" if table == "quotes" else "invoice_id"
                    exists = connection.execute(
                        text(
                            f"""
                            SELECT 1 FROM fact_{table}
                            WHERE tenant_id = :tenant_id AND {source_key} = :record_id
                            """
                        ),
                        fact,
                    ).scalar_one_or_none()
                    if exists is not None:
                        rows_duplicates += 1

                    client_key = connection.execute(
                        text(
                            """
                            SELECT client_key FROM dim_client
                            WHERE tenant_id = :tenant_id AND client_id = :client_id
                            """
                        ),
                        fact,
                    ).scalar_one()
                    status_key = _upsert_status(connection, domain, fact["status"])

                    if table == "quotes":
                        created_date_key = _upsert_date(connection, fact["created_date"])
                        connection.execute(
                            text(
                                """
                                INSERT INTO fact_quotes (
                                    tenant_id, quote_id, client_key, status_key,
                                    created_date_key, subtotal_cents, vat_cents, total_cents
                                )
                                VALUES (
                                    :tenant_id, :record_id, :client_key, :status_key,
                                    :date_key, :subtotal_cents, :vat_cents, :total_cents
                                )
                                ON DUPLICATE KEY UPDATE
                                    client_key = VALUES(client_key),
                                    status_key = VALUES(status_key),
                                    created_date_key = VALUES(created_date_key),
                                    subtotal_cents = VALUES(subtotal_cents),
                                    vat_cents = VALUES(vat_cents),
                                    total_cents = VALUES(total_cents)
                                """
                            ),
                            {
                                **fact,
                                "client_key": client_key,
                                "status_key": status_key,
                                "date_key": created_date_key,
                            },
                        )
                    else:
                        issued_date_key = _upsert_date(connection, fact["issued_date"])
                        due_date_key = _upsert_date(connection, fact["due_date"])
                        connection.execute(
                            text(
                                """
                                INSERT INTO fact_invoices (
                                    tenant_id, invoice_id, client_key, status_key,
                                    issued_date_key, due_date_key,
                                    subtotal_cents, vat_cents, total_cents
                                )
                                VALUES (
                                    :tenant_id, :record_id, :client_key, :status_key,
                                    :issued_date_key, :due_date_key,
                                    :subtotal_cents, :vat_cents, :total_cents
                                )
                                ON DUPLICATE KEY UPDATE
                                    client_key = VALUES(client_key),
                                    status_key = VALUES(status_key),
                                    issued_date_key = VALUES(issued_date_key),
                                    due_date_key = VALUES(due_date_key),
                                    subtotal_cents = VALUES(subtotal_cents),
                                    vat_cents = VALUES(vat_cents),
                                    total_cents = VALUES(total_cents)
                                """
                            ),
                            {
                                **fact,
                                "client_key": client_key,
                                "status_key": status_key,
                                "issued_date_key": issued_date_key,
                                "due_date_key": due_date_key,
                            },
                        )

            for table, row, reason in quarantined:
                _quarantine(connection, run_id, table, row, reason)

            quote_count, quote_total = _extract_report(connection, "fact_quotes")
            invoice_count, invoice_total = _extract_report(connection, "fact_invoices")
            final_message = (
                f"ETL completato: {rows_loaded} righe caricate, "
                f"{rows_quarantine} in quarantena, {rows_duplicates} aggiornate."
            )
            connection.execute(
                text(
                    """
                    UPDATE etl_runs
                    SET finished_at = CURRENT_TIMESTAMP,
                        status = 'completed',
                        rows_read = :rows_read,
                        rows_loaded = :rows_loaded,
                        rows_quarantine = :rows_quarantine,
                        rows_duplicates = :rows_duplicates,
                        message = :message
                    WHERE id = :run_id
                    """
                ),
                {
                    "run_id": run_id,
                    "rows_read": rows_read,
                    "rows_loaded": rows_loaded,
                    "rows_quarantine": rows_quarantine,
                    "rows_duplicates": rows_duplicates,
                    "message": final_message[:500],
                },
            )

        report = {
            "rows_read": rows_read,
            "rows_loaded": rows_loaded,
            "rows_quarantine": rows_quarantine,
            "rows_duplicates": rows_duplicates,
            "quotes_count": quote_count,
            "quotes_total_cents": quote_total,
            "invoices_count": invoice_count,
            "invoices_total_cents": invoice_total,
            "quarantined_rows": quarantined,
        }
        print(f"Report ETL (esecuzione {run_id})")
        print(f"Righe lette: {rows_read}")
        print(f"Righe caricate: {rows_loaded}")
        print(f"Righe in quarantena: {rows_quarantine}")
        print(f"Duplicati/aggiornati: {rows_duplicates}")
        print(
            f"Preventivi: {quote_count} righe, somma totale "
            f"{quote_total} centesimi"
        )
        print(
            f"Fatture: {invoice_count} righe, somma totale "
            f"{invoice_total} centesimi"
        )
        for table, row, reason in quarantined:
            print(f"Quarantena {table} id={_source_id(row)}: {reason}")
        return report
    except Exception as exc:
        failure_message = f"Errore ETL: {exc}"[:500]
        with engine.begin() as connection:
            connection.execute(
                text(
                    """
                    UPDATE etl_runs
                    SET finished_at = CURRENT_TIMESTAMP,
                        status = 'failed',
                        rows_read = :rows_read,
                        rows_loaded = :rows_loaded,
                        rows_quarantine = :rows_quarantine,
                        rows_duplicates = :rows_duplicates,
                        message = :message
                    WHERE id = :run_id
                    """
                ),
                {
                    "run_id": run_id,
                    "rows_read": rows_read,
                    "rows_loaded": rows_loaded,
                    "rows_quarantine": rows_quarantine,
                    "rows_duplicates": rows_duplicates,
                    "message": failure_message,
                },
            )
        raise


if __name__ == "__main__":
    try:
        run_etl()
    except Exception as exc:
        print(f"Errore ETL: {exc}", file=sys.stderr)
        sys.exit(1)
