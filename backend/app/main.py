"""NIO backend entry point with health, client, and quote APIs."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import bi, clients, invoices, quotes
from app.database import check_database_connection

app = FastAPI(title="NIO API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

app.include_router(clients.router)
app.include_router(quotes.router)
app.include_router(invoices.router)
app.include_router(bi.router)


@app.get("/")
def home():
    return {
        "progetto": "NIO",
        "messaggio": "Backend acceso. Vai su /docs per vedere le API.",
        "core": "Cliente -> Preventivo -> Progetto/Task -> Fattura -> Incasso -> Dashboard KPI",
    }


@app.get("/health")
def health():
    # Rotta di controllo: se risponde ok, ambiente e server funzionano.
    return {"status": "ok", "servizio": "nio-backend", "versione": "0.1.0"}


@app.get("/health/db")
def database_health():
    check_database_connection()
    return {"status": "ok", "servizio": "mysql", "database": "nio"}
