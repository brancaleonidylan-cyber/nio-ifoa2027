"""NIO — punto di ingresso del backend.

FastAPI crea le API: riceve le richieste dal frontend, le controlla
e risponde in JSON. Per ora ci sono solo due rotte di verifica:
la home e /health, che serve a dire "il backend è acceso".
Le rotte vere (clienti, preventivi, fatture) arrivano nelle fasi dopo.
"""

from fastapi import FastAPI

app = FastAPI(title="NIO API", version="0.1.0")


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
