# NIO — Parti da qui (Fase 2: ambiente sul tuo PC)

Obiettivo di questa fase: aprire il progetto, installare gli strumenti e vedere
il primo backend rispondere nel browser. Niente database per ora: prima deve
girare qualcosa, poi aggiungiamo MySQL.

Tempo stimato: 20–40 minuti la prima volta.

---

## 1. Scompatta e metti la cartella al posto giusto

1. Scarica lo zip e scompattalo.
2. Sposta la cartella `nio-ifoa` in un posto semplice, per esempio:
   - Windows: `C:\progetti\nio-ifoa`
   - Mac: `~/progetti/nio-ifoa`
3. Evita Desktop e cartelle sincronizzate (OneDrive/iCloud): danno problemi
   con gli ambienti virtuali Python.

## 2. Installa gli strumenti (se non li hai già)

| Strumento | A cosa serve | Dove |
|---|---|---|
| VS Code | Editor dove scrivi e leggi il codice | https://code.visualstudio.com |
| Python 3.12+ | Linguaggio del backend | https://www.python.org/downloads |
| Git | Storico delle modifiche del codice | https://git-scm.com |

Su Windows, durante l'installazione di Python, spunta **"Add python.exe to PATH"**.
È la spunta più importante di tutte: senza, il terminale non trova Python.

MySQL e Docker **non** servono ancora: li installiamo nella fase database.

## 3. Apri il progetto in VS Code

1. Apri VS Code → File → Apri cartella → scegli `nio-ifoa`.
2. Apri il terminale integrato: menu Terminale → Nuovo terminale.
   Il terminale è la finestra dove scrivi comandi testuali al computer.

## 4. Controlla che gli strumenti rispondano

Nel terminale di VS Code scrivi, uno alla volta:

```
python --version
git --version
```

Su Mac, se `python` non risponde, usa `python3 --version`.

Fatto quando: vedi due numeri di versione (es. Python 3.12.x, git 2.x).
Se un comando dice "non riconosciuto / command not found", lo strumento non
è installato o non è nel PATH: reinstallalo e riapri VS Code.

## 5. Crea l'ambiente virtuale (venv)

Il venv è una scatola isolata con le librerie di questo progetto, così non
si mischiano con quelle di altri progetti.

Windows (PowerShell):

```
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
```

Se PowerShell blocca l'attivazione con un errore sui criteri di esecuzione,
esegui una volta sola, poi riprova l'attivazione:

```
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Mac / Linux:

```
cd backend
python3 -m venv .venv
source .venv/bin/activate
```

Fatto quando: all'inizio della riga del terminale compare `(.venv)`.

## 6. Installa le librerie del backend

Con il venv attivo (vedi `(.venv)`), sempre dentro `backend`:

```
pip install -r requirements.txt
```

`pip` è l'installatore di librerie Python. `requirements.txt` è la lista
della spesa: FastAPI (crea le API, il "cameriere" tra frontend e database)
e Uvicorn (il programma che tiene il backend acceso e risponde alle richieste).

## 7. Avvia il backend per la prima volta

```
uvicorn app.main:app --reload
```

`--reload` significa: se modifichi il codice, il server si riavvia da solo.

Fatto quando il terminale dice una riga simile a:
`Uvicorn running on http://127.0.0.1:8000`

## 8. Verifica nel browser

Apri queste due pagine:

- http://127.0.0.1:8000 → deve rispondere con il messaggio di benvenuto NIO
- http://127.0.0.1:8000/health → deve rispondere `{"status":"ok",...}`

Bonus: http://127.0.0.1:8000/docs → FastAPI genera da solo la pagina di
documentazione delle API. È la pagina che mostrerai a IFOA.

Per fermare il server: torna nel terminale e premi `Ctrl + C`.

## 9. Primo salvataggio con Git

Dalla cartella principale `nio-ifoa` (non dentro `backend`):

```
git init
git add .
git commit -m "NIO Fase 2: ambiente e primo backend"
```

Git registra una fotografia del progetto. Da ora, a ogni passo che funziona,
fai un commit: se rompi qualcosa, puoi sempre tornare indietro.

Nota: le cartelle vuote contengono un file `.gitkeep`. Serve perché Git
ignora le cartelle vuote: senza quel file, la struttura sparirebbe al primo
salvataggio su GitHub.

---

## Errori comuni

- **`python` non riconosciuto (Windows)** → Python installato senza la spunta
  PATH. Reinstalla con la spunta, oppure usa `py --version`.
- **Attivazione venv bloccata (Windows)** → vedi il comando
  `Set-ExecutionPolicy` al passo 5.
- **`uvicorn` non riconosciuto** → il venv non è attivo (manca `(.venv)`) o
  non hai installato le librerie (passo 6).
- **Porta 8000 occupata** → un altro programma la usa. Avvia con un'altra
  porta: `uvicorn app.main:app --reload --port 8001` e usa 8001 nel browser.
- **Sei nella cartella sbagliata** → i comandi dei passi 5–7 vanno dati dentro
  `backend`. Controlla con `pwd` (Mac) o guardando il percorso nel terminale.

Se ti blocchi: fai uno screenshot dell'errore e mandamelo. Non reinstallare
tutto a caso: l'errore dice quasi sempre esattamente cosa manca.

## Prossima fase

### Fase 3 — Database MySQL

La Fase 3 crea le tabelle principali del gestionale. Sul PC non risultano
disponibili i comandi MySQL: serve installare e avviare **MySQL Server 8.0 o
superiore**. MySQL Workbench è l'interfaccia per gestire il server, ma non lo
sostituisce.

1. Apri MySQL Workbench e collegati al server locale.
2. Apri `db/migrations/001_core.sql` dal menu **File → Open SQL Script**.
3. Esegui lo script con il pulsante a forma di fulmine.
4. In una nuova scheda SQL esegui `USE nio;` e poi `SHOW TABLES;`.
   Devono comparire sette tabelle: `tenants`, `clients`, `quotes`, `projects`,
   `tasks`, `invoices` e `payments`.
5. In Workbench, crea l'utente applicativo `nio_user` con una password scelta
   da te e i privilegi `SELECT`, `INSERT`, `UPDATE` e `DELETE` sul solo schema
   `nio`. Non usare l'account amministratore nell'app.
6. Copia `.env.example` in `.env` dalla cartella principale e sostituisci
   `CHANGE_ME` nella `DATABASE_URL` con la password scelta. Non condividere
   `.env` e non aggiungerlo a Git.
7. Nel terminale, dalla cartella principale, installa le dipendenze del backend
   e avvia il server:

   ```powershell
   Set-Location backend
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
8. Apri `http://127.0.0.1:8000/health/db`. Se tutto è collegato, ricevi
   `{"status":"ok","servizio":"mysql","database":"nio"}`.

Il diagramma, le regole e i passaggi completi sono in
[`docs/FASE-3-er-tabelle.md`](docs/FASE-3-er-tabelle.md). La connessione tra
FastAPI e MySQL usa SQLAlchemy e PyMySQL.
