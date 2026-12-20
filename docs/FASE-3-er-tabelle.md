# Fase 3 — Modello ER e tabelle

Questa fase crea il database MySQL `nio` e le sette tabelle del flusso MVP:
tenant, clienti, preventivi, progetti, task, fatture e incassi.

## Modello ER

```mermaid
erDiagram
    TENANTS ||--o{ CLIENTS : contiene
    TENANTS ||--o{ QUOTES : contiene
    TENANTS ||--o{ PROJECTS : contiene
    TENANTS ||--o{ TASKS : contiene
    TENANTS ||--o{ INVOICES : contiene
    TENANTS ||--o{ PAYMENTS : contiene
    CLIENTS ||--o{ QUOTES : riceve
    CLIENTS ||--o{ PROJECTS : commissiona
    CLIENTS ||--o{ INVOICES : riceve
    QUOTES o|--o{ PROJECTS : approva
    PROJECTS ||--o{ TASKS : comprende
    PROJECTS o|--o{ INVOICES : documenta
    INVOICES ||--o{ PAYMENTS : incassa
```

Le relazioni verso clienti, preventivi, progetti e fatture includono anche
`tenant_id`: il database impedisce così di collegare per errore dati appartenenti
a tenant diversi.

## Regole principali

- Ogni tabella contiene `tenant_id` per separare i dati dei diversi tenant.
- Gli importi sono memorizzati in centesimi (`BIGINT`), non in virgola mobile.
- L'IVA è espressa in punti base: `2200` corrisponde al 22%.
- Le chiavi esterne mantengono coerenti i collegamenti e non cancellano a cascata
  dati contabili.
- Preventivi e fatture partono dallo stato `draft`.

## Creazione e verifica

Serve MySQL Server 8.0 o superiore. MySQL Workbench è un'interfaccia grafica
utile per eseguire lo script, ma da solo non sostituisce il server.

1. Avvia MySQL Workbench e collegati al server locale.
2. Apri `db/migrations/001_core.sql` con **File → Open SQL Script**.
3. Esegui lo script con il pulsante a forma di fulmine. Lo script crea il
   database `nio` se non esiste e seleziona quel database.
4. In una nuova scheda SQL esegui:

   ```sql
   USE nio;
   SHOW TABLES;
   ```

   Devono apparire: `tenants`, `clients`, `quotes`, `projects`, `tasks`,
   `invoices` e `payments`.

Esegui questa migrazione una sola volta su un database vuoto. Se le tabelle
esistono già, non eliminarle per rilanciare lo script.

## Collegamento del backend

1. In Workbench, crea l'utente applicativo `nio_user` con una password scelta
   da te. Assegna sul solo schema `nio` i privilegi `SELECT`, `INSERT`,
   `UPDATE` e `DELETE`; non usare l'account amministratore per l'applicazione.
2. Dalla cartella principale del progetto, copia `.env.example` in `.env` e
   modifica `DATABASE_URL` con la password dell'utente applicativo. Non
   condividere né aggiungere `.env` a Git. Se la password contiene caratteri
   speciali da URL (ad esempio `@` o `:`), codificali in percent-encoding.
3. Nel terminale, attiva il virtualenv e installa i pacchetti del backend:

   ```powershell
   Set-Location backend
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```

4. Apri `http://127.0.0.1:8000/health/db`. Se configurazione, credenziali,
   server e schema sono corretti, la risposta è
   `{"status":"ok","servizio":"mysql","database":"nio"}`.

In caso di errore di connessione, controlla che MySQL Server sia avviato,
che `nio_user` abbia accesso allo schema `nio` e che `.env` contenga la URL
corretta.
