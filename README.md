# NIO Progetto IFOA
Gestionale modulabile freelance/micro-imprese.
Core: Cliente -> Preventivo -> Progetto/Task -> Fattura -> Incasso -> Dashboard KPI
Stack: Python FastAPI, MySQL OLTP + Star Schema, frontend Next.js/React, Power BI viste read-only.
Regola: LLM mai importi/IVA.

**Prima volta sul PC? Leggi `START-HERE.md`** — installazione strumenti,
ambiente virtuale e primo avvio del backend passo passo.
Requisiti di Fase 1: `FASE-1-requisiti.md`.
# NIO — Progetto IFOA


## Tutte le fasi
- [x] 1 Requisiti core
- [x] 2 Ambiente VS Code/Python/Git, FastAPI /health ok, GitHub
- [x] 3 Schema ER e tabelle MySQL
- [x] 4 Backend FastAPI Clienti e Preventivi collegati a MySQL
- [x] 5 Frontend dashboard, Clienti e Preventivi live
- [ ] 6 ETL Python CSV staging/pulizia/quarantena
- [ ] 7 Grafici KPI
- [ ] 8 Power BI viste read-only vw_bi_*
- [ ] 9 ML preventivatore
- [ ] 10 LLM solo testi, conferma umana
- [ ] 11 Test e CI
- [ ] 12 Delivery VPS Docker dominio HTTPS backup

## Regole
Importi in centesimi, tenant_id ovunque, commit a ogni fase.