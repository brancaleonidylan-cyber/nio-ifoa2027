import { useCallback, useEffect, useState, type FormEvent } from 'react'
import './App.css'

const API_BASE_URL = 'http://127.0.0.1:8000'

type View = 'dashboard' | 'clients' | 'quotes' | 'invoices' | 'bi'
type ApiStatus = 'checking' | 'connected' | 'error'
type QuoteStatus = 'bozza' | 'inviato' | 'accettato' | 'rifiutato'
type InvoiceStatus = 'bozza' | 'emessa' | 'pagata' | 'scaduta'

interface Client {
  id: number
  tenant_id: number
  name: string
  email: string | null
  vat_id: string | null
}

interface Quote {
  id: number
  tenant_id: number
  client_id: number
  client_name: string
  title: string
  description: string | null
  status: QuoteStatus
  subtotal_cents: number
  vat_bps: number
  vat_cents: number
  total_cents: number
  created_at: string
}

interface Invoice {
  id: number
  tenant_id: number
  client_id: number
  client_name: string
  quote_id: number | null
  number: string
  issued_at: string
  due_date: string | null
  status: InvoiceStatus
  subtotal_cents: number
  vat_bps: number
  vat_cents: number
  total_cents: number
  notes: string | null
  created_at: string
}

interface BiInvoiceStatus {
  status: InvoiceStatus
  count: number
  total_cents: number
}

interface BiClientRevenue {
  client_id: number
  client_name: string
  total_cents: number
  invoice_count: number
}

interface BiMonthlyRevenue {
  year: number
  month: number
  month_name: string
  total_cents: number
  invoice_count: number
}

interface BiKpis {
  total_revenue_cents: number | null
  invoice_count: number
  average_ticket_cents: number | null
  total_quotes_cents: number | null
  quote_count: number
  conversion_rate_percent: number | null
  conversion_rate_note: string
  invoices_by_status: BiInvoiceStatus[]
  top_clients: BiClientRevenue[]
  revenue_by_month: BiMonthlyRevenue[]
}

const navigation: { id: View; label: string; glyph: string }[] = [
  { id: 'dashboard', label: 'Dashboard', glyph: '01' },
  { id: 'clients', label: 'Clienti', glyph: '02' },
  { id: 'quotes', label: 'Preventivi', glyph: '03' },
  { id: 'invoices', label: 'Fatture', glyph: '04' },
  { id: 'bi', label: 'BI', glyph: '05' },
]

const demoMetrics = [
  { label: 'Incassi del mese', value: '€ 8.420', detail: '+12,8% sul mese scorso', tone: 'teal' },
  { label: 'Preventivi aperti', value: '06', detail: '3 in attesa di conferma', tone: 'violet' },
  { label: 'Fatture da saldare', value: '€ 3.260', detail: '2 in scadenza questa settimana', tone: 'ink' },
]

const euroFormatter = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
const dateFormatter = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium' })
const numberFormatter = new Intl.NumberFormat('it-IT')

function isClient(value: unknown): value is Client {
  if (typeof value !== 'object' || value === null) return false

  return (
    'id' in value &&
    typeof value.id === 'number' &&
    'tenant_id' in value &&
    typeof value.tenant_id === 'number' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    (typeof value.email === 'string' || value.email === null) &&
    'vat_id' in value &&
    (typeof value.vat_id === 'string' || value.vat_id === null)
  )
}

function isQuoteStatus(value: unknown): value is QuoteStatus {
  return value === 'bozza' || value === 'inviato' || value === 'accettato' || value === 'rifiutato'
}

function isQuote(value: unknown): value is Quote {
  if (typeof value !== 'object' || value === null) return false

  return (
    'id' in value &&
    typeof value.id === 'number' &&
    'tenant_id' in value &&
    typeof value.tenant_id === 'number' &&
    'client_id' in value &&
    typeof value.client_id === 'number' &&
    'client_name' in value &&
    typeof value.client_name === 'string' &&
    'title' in value &&
    typeof value.title === 'string' &&
    'description' in value &&
    (typeof value.description === 'string' || value.description === null) &&
    'status' in value &&
    isQuoteStatus(value.status) &&
    'subtotal_cents' in value &&
    typeof value.subtotal_cents === 'number' &&
    'vat_bps' in value &&
    typeof value.vat_bps === 'number' &&
    'vat_cents' in value &&
    typeof value.vat_cents === 'number' &&
    'total_cents' in value &&
    typeof value.total_cents === 'number' &&
    'created_at' in value &&
    typeof value.created_at === 'string'
  )
}

function isInvoiceStatus(value: unknown): value is InvoiceStatus {
  return value === 'bozza' || value === 'emessa' || value === 'pagata' || value === 'scaduta'
}

function isInvoice(value: unknown): value is Invoice {
  if (typeof value !== 'object' || value === null) return false

  return (
    'id' in value &&
    typeof value.id === 'number' &&
    'tenant_id' in value &&
    typeof value.tenant_id === 'number' &&
    'client_id' in value &&
    typeof value.client_id === 'number' &&
    'client_name' in value &&
    typeof value.client_name === 'string' &&
    'quote_id' in value &&
    (typeof value.quote_id === 'number' || value.quote_id === null) &&
    'number' in value &&
    typeof value.number === 'string' &&
    'issued_at' in value &&
    typeof value.issued_at === 'string' &&
    'due_date' in value &&
    (typeof value.due_date === 'string' || value.due_date === null) &&
    'status' in value &&
    isInvoiceStatus(value.status) &&
    'subtotal_cents' in value &&
    typeof value.subtotal_cents === 'number' &&
    'vat_bps' in value &&
    typeof value.vat_bps === 'number' &&
    'vat_cents' in value &&
    typeof value.vat_cents === 'number' &&
    'total_cents' in value &&
    typeof value.total_cents === 'number' &&
    'notes' in value &&
    (typeof value.notes === 'string' || value.notes === null) &&
    'created_at' in value &&
    typeof value.created_at === 'string'
  )
}

function isBiInvoiceStatus(value: unknown): value is BiInvoiceStatus {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    isInvoiceStatus(value.status) &&
    'count' in value &&
    typeof value.count === 'number' &&
    'total_cents' in value &&
    typeof value.total_cents === 'number'
  )
}

function isBiClientRevenue(value: unknown): value is BiClientRevenue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'client_id' in value &&
    typeof value.client_id === 'number' &&
    'client_name' in value &&
    typeof value.client_name === 'string' &&
    'total_cents' in value &&
    typeof value.total_cents === 'number' &&
    'invoice_count' in value &&
    typeof value.invoice_count === 'number'
  )
}

function isBiMonthlyRevenue(value: unknown): value is BiMonthlyRevenue {
  return (
    typeof value === 'object' &&
    value !== null &&
    'year' in value &&
    typeof value.year === 'number' &&
    'month' in value &&
    typeof value.month === 'number' &&
    'month_name' in value &&
    typeof value.month_name === 'string' &&
    'total_cents' in value &&
    typeof value.total_cents === 'number' &&
    'invoice_count' in value &&
    typeof value.invoice_count === 'number'
  )
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value))
}

function isBiKpis(value: unknown): value is BiKpis {
  if (typeof value !== 'object' || value === null) return false

  return (
    'total_revenue_cents' in value &&
    isNullableNumber(value.total_revenue_cents) &&
    'invoice_count' in value &&
    typeof value.invoice_count === 'number' &&
    'average_ticket_cents' in value &&
    isNullableNumber(value.average_ticket_cents) &&
    'total_quotes_cents' in value &&
    isNullableNumber(value.total_quotes_cents) &&
    'quote_count' in value &&
    typeof value.quote_count === 'number' &&
    'conversion_rate_percent' in value &&
    isNullableNumber(value.conversion_rate_percent) &&
    'conversion_rate_note' in value &&
    typeof value.conversion_rate_note === 'string' &&
    'invoices_by_status' in value &&
    Array.isArray(value.invoices_by_status) &&
    value.invoices_by_status.every(isBiInvoiceStatus) &&
    'top_clients' in value &&
    Array.isArray(value.top_clients) &&
    value.top_clients.every(isBiClientRevenue) &&
    'revenue_by_month' in value &&
    Array.isArray(value.revenue_by_month) &&
    value.revenue_by_month.every(isBiMonthlyRevenue)
  )
}

function formatBiCurrency(cents: number | null): string {
  return cents === null ? 'Dati insufficienti' : euroFormatter.format(cents / 100)
}

function formatBiRate(rate: number | null): string {
  return rate === null ? 'Dati insufficienti' : `${numberFormatter.format(rate)}%`
}

const invoiceStatusQuoteStyle: Record<InvoiceStatus, QuoteStatus> = {
  bozza: 'bozza',
  emessa: 'inviato',
  pagata: 'accettato',
  scaduta: 'rifiutato',
}

function parseEuroToCents(value: string): number | null {
  const match = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(value.trim())
  if (!match) return null

  const cents = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0') || '0')
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return Number(cents)
}

function readableError(error: unknown, fallback: string): string {
  if (error instanceof TypeError) {
    return 'Backend non raggiungibile su 127.0.0.1:8000. Avvia FastAPI e riprova.'
  }
  return error instanceof Error ? error.message : fallback
}

async function responseError(response: Response, fallback: string): Promise<string> {
  const payload: unknown = await response.json()
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'detail' in payload &&
    typeof payload.detail === 'string'
  ) {
    return payload.detail
  }
  return `${fallback} (HTTP ${response.status}).`
}

function App() {
  const [activeView, setActiveView] = useState<View>('dashboard')
  const [clients, setClients] = useState<Client[]>([])
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [biKpis, setBiKpis] = useState<BiKpis | null>(null)
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isQuotesLoading, setIsQuotesLoading] = useState(true)
  const [isQuoteSubmitting, setIsQuoteSubmitting] = useState(false)
  const [isInvoicesLoading, setIsInvoicesLoading] = useState(true)
  const [isInvoiceSubmitting, setIsInvoiceSubmitting] = useState(false)
  const [isBiLoading, setIsBiLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [quotesError, setQuotesError] = useState('')
  const [quoteFormError, setQuoteFormError] = useState('')
  const [quoteSuccessMessage, setQuoteSuccessMessage] = useState('')
  const [invoicesError, setInvoicesError] = useState('')
  const [biError, setBiError] = useState('')
  const [invoiceFormError, setInvoiceFormError] = useState('')
  const [invoiceSuccessMessage, setInvoiceSuccessMessage] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [vatId, setVatId] = useState('')
  const [quoteClientId, setQuoteClientId] = useState('')
  const [quoteTitle, setQuoteTitle] = useState('')
  const [quoteDescription, setQuoteDescription] = useState('')
  const [quoteAmount, setQuoteAmount] = useState('')
  const [quoteVatBps, setQuoteVatBps] = useState('2200')
  const [quoteStatus, setQuoteStatus] = useState<QuoteStatus>('bozza')
  const [invoiceClientId, setInvoiceClientId] = useState('')
  const [invoiceQuoteId, setInvoiceQuoteId] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceIssuedAt, setInvoiceIssuedAt] = useState('')
  const [invoiceDueDate, setInvoiceDueDate] = useState('')
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('bozza')
  const [invoiceAmount, setInvoiceAmount] = useState('')
  const [invoiceVatBps, setInvoiceVatBps] = useState('2200')
  const [invoiceNotes, setInvoiceNotes] = useState('')

  const loadClients = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/clients`)
      if (!response.ok) {
        throw new Error(await responseError(response, 'Caricamento clienti non riuscito'))
      }

      const data: unknown = await response.json()
      if (!Array.isArray(data) || !data.every(isClient)) {
        throw new Error('La risposta del backend non contiene un elenco clienti valido.')
      }

      setClients(data)
      setListError('')
      setApiStatus('connected')
    } catch (error) {
      setApiStatus('error')
      setListError(readableError(error, 'Errore durante il caricamento dei clienti.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  const loadQuotes = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/quotes`)
      if (!response.ok) {
        throw new Error(await responseError(response, 'Caricamento preventivi non riuscito'))
      }

      const data: unknown = await response.json()
      if (!Array.isArray(data) || !data.every(isQuote)) {
        throw new Error('La risposta del backend non contiene un elenco preventivi valido.')
      }

      setQuotes(data)
      setQuotesError('')
    } catch (error) {
      setQuotesError(readableError(error, 'Errore durante il caricamento dei preventivi.'))
    } finally {
      setIsQuotesLoading(false)
    }
  }, [])

  const loadInvoices = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/invoices`)
      if (!response.ok) {
        throw new Error(await responseError(response, 'Caricamento fatture non riuscito'))
      }

      const data: unknown = await response.json()
      if (!Array.isArray(data) || !data.every(isInvoice)) {
        throw new Error('La risposta del backend non contiene un elenco fatture valido.')
      }

      setInvoices(data)
      setInvoicesError('')
    } catch (error) {
      setInvoicesError(readableError(error, 'Errore durante il caricamento delle fatture.'))
    } finally {
      setIsInvoicesLoading(false)
    }
  }, [])

  const loadBiKpis = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/bi/kpis`)
      if (!response.ok) {
        throw new Error(await responseError(response, 'Caricamento KPI BI non riuscito'))
      }

      const data: unknown = await response.json()
      if (!isBiKpis(data)) {
        throw new Error('La risposta del backend non contiene KPI BI validi.')
      }

      setBiKpis(data)
      setBiError('')
    } catch (error) {
      setBiKpis(null)
      setBiError(readableError(error, 'Errore durante il caricamento dei KPI BI.'))
    } finally {
      setIsBiLoading(false)
    }
  }, [])

  useEffect(() => {
    // This initial fetch synchronizes the view with the backend.
    // eslint-disable-next-line react/set-state-in-effect
    void loadClients()
    void loadQuotes()
    void loadInvoices()
    void loadBiKpis()
  }, [loadClients, loadQuotes, loadInvoices, loadBiKpis])

  const handleCreateClient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    setSuccessMessage('')
    setIsSubmitting(true)

    const payload = {
      name: name.trim(),
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(vatId.trim() ? { vat_id: vatId.trim() } : {}),
    }

    try {
      const response = await fetch(`${API_BASE_URL}/clients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        throw new Error(await responseError(response, 'Salvataggio cliente non riuscito'))
      }

      const created: unknown = await response.json()
      if (!isClient(created)) {
        throw new Error('Il backend ha restituito un cliente non valido.')
      }

      setName('')
      setEmail('')
      setVatId('')
      setSuccessMessage(`${created.name} salvato nel database.`)
      setApiStatus('connected')
      setIsLoading(true)
      await loadClients()
    } catch (error) {
      setFormError(readableError(error, 'Errore durante il salvataggio del cliente.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCreateQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setQuoteFormError('')
    setQuoteSuccessMessage('')

    const subtotalCents = parseEuroToCents(quoteAmount)
    if (subtotalCents === null) {
      setQuoteFormError('Inserisci un importo valido, con massimo due cifre decimali.')
      return
    }

    const clientId = Number(quoteClientId)
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
      setQuoteFormError('Seleziona un cliente esistente.')
      return
    }

    setIsQuoteSubmitting(true)
    try {
      const response = await fetch(`${API_BASE_URL}/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          title: quoteTitle.trim(),
          ...(quoteDescription.trim() ? { description: quoteDescription.trim() } : {}),
          subtotal_cents: subtotalCents,
          vat_bps: Number(quoteVatBps),
          status: quoteStatus,
        }),
      })
      if (!response.ok) {
        throw new Error(await responseError(response, 'Salvataggio preventivo non riuscito'))
      }

      const created: unknown = await response.json()
      if (!isQuote(created)) {
        throw new Error('Il backend ha restituito un preventivo non valido.')
      }

      setQuoteTitle('')
      setQuoteDescription('')
      setQuoteAmount('')
      setQuoteSuccessMessage(`Preventivo “${created.title}” salvato in MySQL.`)
      await loadQuotes()
    } catch (error) {
      setQuoteFormError(readableError(error, 'Errore durante il salvataggio del preventivo.'))
    } finally {
      setIsQuoteSubmitting(false)
    }
  }

  const handleCreateInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setInvoiceFormError('')
    setInvoiceSuccessMessage('')

    const number = invoiceNumber.trim()
    if (!number) {
      setInvoiceFormError('Inserisci il numero della fattura.')
      return
    }

    const subtotalCents = parseEuroToCents(invoiceAmount)
    if (subtotalCents === null) {
      setInvoiceFormError('Inserisci un importo valido, con massimo due cifre decimali.')
      return
    }

    const clientId = Number(invoiceClientId)
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
      setInvoiceFormError('Seleziona un cliente esistente.')
      return
    }

    const quoteId = invoiceQuoteId ? Number(invoiceQuoteId) : null
    if (quoteId !== null && (!Number.isSafeInteger(quoteId) || quoteId <= 0)) {
      setInvoiceFormError('Seleziona un preventivo valido.')
      return
    }

    setIsInvoiceSubmitting(true)
    try {
      const response = await fetch(`${API_BASE_URL}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          ...(quoteId !== null ? { quote_id: quoteId } : {}),
          number,
          issued_at: invoiceIssuedAt,
          ...(invoiceDueDate ? { due_date: invoiceDueDate } : {}),
          status: invoiceStatus,
          subtotal_cents: subtotalCents,
          vat_bps: Number(invoiceVatBps),
          ...(invoiceNotes.trim() ? { notes: invoiceNotes.trim() } : {}),
        }),
      })
      if (!response.ok) {
        throw new Error(await responseError(response, 'Salvataggio fattura non riuscito'))
      }

      const created: unknown = await response.json()
      if (!isInvoice(created)) {
        throw new Error('Il backend ha restituito una fattura non valida.')
      }

      setInvoiceClientId('')
      setInvoiceQuoteId('')
      setInvoiceNumber('')
      setInvoiceIssuedAt('')
      setInvoiceDueDate('')
      setInvoiceStatus('bozza')
      setInvoiceAmount('')
      setInvoiceVatBps('2200')
      setInvoiceNotes('')
      setInvoiceSuccessMessage(`Fattura “${created.number}” salvata in MySQL.`)
      await loadInvoices()
    } catch (error) {
      setInvoiceFormError(readableError(error, 'Errore durante il salvataggio della fattura.'))
    } finally {
      setIsInvoiceSubmitting(false)
    }
  }

  const pageTitle = navigation.find((item) => item.id === activeView)?.label ?? 'Dashboard'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#dashboard"
          onClick={(event) => {
            event.preventDefault()
            setActiveView('dashboard')
          }}
          aria-label="NIO, vai alla dashboard"
        >
          <span className="brand-mark">N</span>
          <span className="brand-copy">
            <strong>NIO</strong>
            <small>STUDIO MANAGER</small>
          </span>
        </a>

        <p className="nav-caption">WORKSPACE</p>
        <nav className="main-nav" aria-label="Navigazione principale">
          {navigation.map((item) => (
            <button
              className={`nav-item ${activeView === item.id ? 'is-active' : ''}`}
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              aria-current={activeView === item.id ? 'page' : undefined}
            >
              <span className="nav-glyph" aria-hidden="true">{item.glyph}</span>
              <span>{item.label}</span>
              {item.id === 'clients' && clients.length > 0 && (
                <span className="nav-count">{clients.length}</span>
              )}
              {item.id === 'quotes' && (
                <span className="nav-count">{isQuotesLoading ? '…' : quotes.length}</span>
              )}
              {item.id === 'invoices' && (
                <span className="nav-count">{isInvoicesLoading ? '…' : invoices.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className={`connection-status status-${apiStatus}`}>
            <span className="status-dot" />
            <span>
              {apiStatus === 'connected'
                ? 'Backend collegato'
                : apiStatus === 'error'
                  ? 'Backend non raggiungibile'
                  : 'Connessione in corso'}
            </span>
          </div>
          <a className="docs-link" href={`${API_BASE_URL}/docs`} target="_blank" rel="noreferrer">
            Apri documentazione API <span aria-hidden="true">↗</span>
          </a>
          <div className="profile">
            <span className="profile-avatar">N</span>
            <span className="profile-copy">
              <strong>Il mio studio</strong>
              <small>Account demo</small>
            </span>
            <span className="profile-more" aria-hidden="true">···</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-actions">
            <span className="today-label">NIO · GESTIONE IMPRESA</span>
            <span className="topbar-avatar" aria-label="Account demo">N</span>
          </div>
        </header>

        {activeView === 'dashboard' && (
          <section className="page-content">
            <div className="page-heading dashboard-heading">
              <div>
                <p className="eyebrow">PANORAMICA · IL TUO STUDIO</p>
                <h1>Le cose, sotto controllo<span className="heading-period">.</span></h1>
                <p className="page-subtitle">Una vista chiara sul lavoro di oggi e sui numeri che contano.</p>
              </div>
              <button className="button button-dark" onClick={() => setActiveView('clients')} type="button">
                <span aria-hidden="true">＋</span> Nuovo cliente
              </button>
            </div>

            <div className="demo-banner">
              <span className="demo-banner-icon">i</span>
              <p><strong>KPI dimostrativi</strong> — valori d’esempio, non ancora collegati a fatture e incassi reali.</p>
              <span className="demo-tag">DEMO</span>
            </div>

            <div className="metrics-grid">
              {demoMetrics.map((metric, index) => (
                <article className={`metric-card metric-${metric.tone}`} key={metric.label}>
                  <div className="metric-topline">
                    <span className="metric-label">{metric.label}</span>
                    <span className={`metric-icon metric-icon-${metric.tone}`} aria-hidden="true">
                      {index === 0 ? '€' : index === 1 ? '↗' : '▤'}
                    </span>
                  </div>
                  <div className="metric-value">{metric.value}</div>
                  <div className="metric-bottomline">
                    <span>{metric.detail}</span>
                    <span className="mini-demo">DEMO</span>
                  </div>
                </article>
              ))}
              <article className="metric-card metric-clients">
                <div className="metric-topline">
                  <span className="metric-label">Clienti in archivio</span>
                  <span className="metric-icon metric-icon-clients" aria-hidden="true">◎</span>
                </div>
                <div className="metric-value">{isLoading ? '—' : String(clients.length).padStart(2, '0')}</div>
                <div className="metric-bottomline">
                  <span>Letti dal backend MySQL</span>
                  <span className="live-tag">LIVE</span>
                </div>
              </article>
            </div>

            <div className="dashboard-grid">
              <section className="panel revenue-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">ANDAMENTO</p>
                    <h2>Entrate nel tempo</h2>
                  </div>
                  <span className="panel-period">ULTIMI 6 MESI · DEMO</span>
                </div>
                <div className="chart-summary"><strong>€ 24.860</strong><span>valore dimostrativo</span></div>
                <div className="chart" role="img" aria-label="Grafico dimostrativo delle entrate degli ultimi sei mesi">
                  {[
                    { month: 'GEN', value: 40 },
                    { month: 'FEB', value: 57 },
                    { month: 'MAR', value: 45 },
                    { month: 'APR', value: 72 },
                    { month: 'MAG', value: 62 },
                    { month: 'GIU', value: 88 },
                  ].map((bar, index) => (
                    <div className="chart-column" key={bar.month}>
                      <div className="chart-track">
                        <div
                          className={`chart-bar ${index === 5 ? 'chart-bar-current' : ''}`}
                          style={{ height: `${bar.value}%` }}
                        />
                      </div>
                      <span>{bar.month}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel workflow-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">IL FLUSSO</p>
                    <h2>Dal contatto all’incasso</h2>
                  </div>
                  <span className="workflow-mark" aria-hidden="true">↗</span>
                </div>
                <div className="workflow-list">
                  <div className="workflow-row">
                    <span className="workflow-number">01</span><span>Cliente</span><span className="workflow-state state-ready">ATTIVO</span>
                  </div>
                  <div className="workflow-row">
                    <span className="workflow-number">02</span><span>Preventivo</span><span className="workflow-state state-demo">DEMO</span>
                  </div>
                  <div className="workflow-row">
                    <span className="workflow-number">03</span><span>Progetto & task</span><span className="workflow-state state-demo">DEMO</span>
                  </div>
                  <div className="workflow-row">
                    <span className="workflow-number">04</span><span>Fattura & incasso</span><span className="workflow-state state-demo">DEMO</span>
                  </div>
                </div>
                <p className="workflow-note">Un solo percorso, dalla prima richiesta al pagamento.</p>
              </section>
            </div>

            <section className="panel recent-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">CRM · LIVE</p>
                  <h2>Clienti recenti</h2>
                </div>
                <button className="text-button" type="button" onClick={() => setActiveView('clients')}>
                  Tutti i clienti <span aria-hidden="true">→</span>
                </button>
              </div>
              {listError ? (
                <p className="inline-error">{listError}</p>
              ) : isLoading ? (
                <p className="empty-state">Caricamento clienti…</p>
              ) : clients.length === 0 ? (
                <p className="empty-state">Nessun cliente ancora. Aggiungine uno per iniziare.</p>
              ) : (
                <div className="recent-clients">
                  {clients.slice(0, 3).map((client) => (
                    <div className="recent-client" key={client.id}>
                      <span className="client-avatar">{client.name.slice(0, 1).toUpperCase()}</span>
                      <span className="recent-client-copy">
                        <strong>{client.name}</strong>
                        <small>{client.email || 'Email non inserita'}</small>
                      </span>
                      <span className="client-record">#{String(client.id).padStart(4, '0')}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </section>
        )}

        {activeView === 'clients' && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <p className="eyebrow">CRM · DATABASE LIVE</p>
                <h1>Clienti<span className="heading-period">.</span></h1>
                <p className="page-subtitle">La tua rubrica di lavoro, collegata direttamente a MySQL.</p>
              </div>
              <button
                className="button button-light"
                onClick={() => {
                  setIsLoading(true)
                  void loadClients()
                }}
                disabled={isLoading}
                type="button"
              >
                <span aria-hidden="true">↻</span> Aggiorna elenco
              </button>
            </div>

            <div className="clients-layout">
              <section className="panel client-list-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">ARCHIVIO</p>
                    <h2>Elenco clienti <span className="count-pill">{clients.length}</span></h2>
                  </div>
                  <span className="live-tag">MYSQL · LIVE</span>
                </div>
                {listError ? (
                  <div className="message message-error" role="alert">{listError}</div>
                ) : isLoading ? (
                  <p className="empty-state">Caricamento clienti dal backend…</p>
                ) : clients.length === 0 ? (
                  <div className="empty-card">
                    <span className="empty-card-mark" aria-hidden="true">◎</span>
                    <strong>La rubrica è pronta per iniziare.</strong>
                    <span>Aggiungi il primo cliente con il modulo qui accanto.</span>
                  </div>
                ) : (
                  <>
                    <div className="client-table-wrap">
                      <table className="client-table">
                        <thead>
                          <tr><th>CLIENTE</th><th>EMAIL</th><th>PARTITA IVA</th><th>ID</th></tr>
                        </thead>
                        <tbody>
                          {clients.map((client) => (
                            <tr key={client.id}>
                              <td>
                                <span className="table-client-name">
                                  <span className="client-avatar">{client.name.slice(0, 1).toUpperCase()}</span>
                                  <strong>{client.name}</strong>
                                </span>
                              </td>
                              <td>{client.email || <span className="muted-cell">—</span>}</td>
                              <td>{client.vat_id || <span className="muted-cell">—</span>}</td>
                              <td><span className="client-record">#{String(client.id).padStart(4, '0')}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="client-cards">
                      {clients.map((client) => (
                        <article className="client-card" key={client.id}>
                          <div className="client-card-heading">
                            <span className="client-avatar">{client.name.slice(0, 1).toUpperCase()}</span>
                            <strong>{client.name}</strong>
                            <span className="client-record">#{String(client.id).padStart(4, '0')}</span>
                          </div>
                          <p>{client.email || 'Email non inserita'}</p>
                          <p>{client.vat_id || 'Partita IVA non inserita'}</p>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className="panel client-form-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">NUOVO CONTATTO</p>
                    <h2>Aggiungi cliente</h2>
                  </div>
                  <span className="form-mark" aria-hidden="true">＋</span>
                </div>
                <p className="form-intro">I dati vengono salvati nel database e restano disponibili dopo il refresh.</p>
                <form className="client-form" onSubmit={handleCreateClient}>
                  <label htmlFor="client-name">Nome cliente <span>*</span></label>
                  <input
                    autoComplete="organization"
                    id="client-name"
                    name="name"
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Es. Studio Rossi"
                    required
                    value={name}
                  />
                  <label htmlFor="client-email">Email</label>
                  <input
                    autoComplete="email"
                    id="client-email"
                    name="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="nome@azienda.it"
                    type="email"
                    value={email}
                  />
                  <label htmlFor="client-vat">Partita IVA</label>
                  <input
                    autoComplete="off"
                    id="client-vat"
                    name="vat_id"
                    onChange={(event) => setVatId(event.target.value)}
                    placeholder="IT 00000000000"
                    value={vatId}
                  />
                  {formError && <p className="message message-error" role="alert">{formError}</p>}
                  {successMessage && <p className="message message-success" role="status">{successMessage}</p>}
                  <button className="button button-dark submit-button" disabled={isSubmitting} type="submit">
                    {isSubmitting ? 'Salvataggio…' : 'Salva cliente'} <span aria-hidden="true">→</span>
                  </button>
                  <p className="form-footnote">* Campo obbligatorio · Tenant demo #1</p>
                </form>
              </section>
            </div>
          </section>
        )}

        {activeView === 'quotes' && (
          <section className="page-content quotes-page">
            <div className="page-heading">
              <div>
                <p className="eyebrow">COMMERCIALE · DATABASE LIVE</p>
                <h1>Preventivi<span className="heading-period">.</span></h1>
                <p className="page-subtitle">Importi, IVA e totali calcolati dal backend e salvati in MySQL.</p>
              </div>
              <button
                className="button button-light"
                onClick={() => {
                  setIsQuotesLoading(true)
                  void loadQuotes()
                }}
                disabled={isQuotesLoading}
                type="button"
              >
                <span aria-hidden="true">↻</span> Aggiorna elenco
              </button>
            </div>

            <div className="quotes-layout">
              <section className="panel quote-list-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">ARCHIVIO</p>
                    <h2>Elenco preventivi <span className="count-pill">{quotes.length}</span></h2>
                  </div>
                  <span className="live-tag">MYSQL · LIVE</span>
                </div>
                {quotesError ? (
                  <div className="message message-error" role="alert">{quotesError}</div>
                ) : isQuotesLoading ? (
                  <p className="empty-state">Caricamento preventivi dal backend…</p>
                ) : quotes.length === 0 ? (
                  <div className="empty-card">
                    <span className="empty-card-mark" aria-hidden="true">↗</span>
                    <strong>Nessun preventivo ancora.</strong>
                    <span>Usa il modulo qui accanto per crearne uno.</span>
                  </div>
                ) : (
                  <>
                    <div className="quotes-table-wrap">
                      <table className="quotes-table">
                        <thead>
                          <tr>
                            <th>CLIENTE</th>
                            <th>PREVENTIVO</th>
                            <th>STATO</th>
                            <th>IMPONIBILE</th>
                            <th>IVA</th>
                            <th>TOTALE</th>
                            <th>DATA</th>
                          </tr>
                        </thead>
                        <tbody>
                          {quotes.map((quote) => (
                            <tr key={quote.id}>
                              <td>{quote.client_name}</td>
                              <td>
                                <span className="quote-title-cell">
                                  <strong>{quote.title}</strong>
                                  {quote.description && <small>{quote.description}</small>}
                                </span>
                              </td>
                              <td><span className={`quote-status quote-status-${quote.status}`}>{quote.status}</span></td>
                              <td>{euroFormatter.format(quote.subtotal_cents / 100)}</td>
                              <td>
                                <span className="quote-amount-detail">
                                  {euroFormatter.format(quote.vat_cents / 100)}
                                  <small>{(quote.vat_bps / 100).toLocaleString('it-IT')}%</small>
                                </span>
                              </td>
                              <td><strong>{euroFormatter.format(quote.total_cents / 100)}</strong></td>
                              <td>{dateFormatter.format(new Date(quote.created_at))}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="quote-cards">
                      {quotes.map((quote) => (
                        <article className="quote-card" key={quote.id}>
                          <div className="quote-card-heading">
                            <div>
                              <strong>{quote.title}</strong>
                              <span>{quote.client_name}</span>
                            </div>
                            <span className={`quote-status quote-status-${quote.status}`}>{quote.status}</span>
                          </div>
                          {quote.description && <p className="quote-card-description">{quote.description}</p>}
                          <div className="quote-card-values">
                            <span>Imponibile<strong>{euroFormatter.format(quote.subtotal_cents / 100)}</strong></span>
                            <span>IVA · {(quote.vat_bps / 100).toLocaleString('it-IT')}%<strong>{euroFormatter.format(quote.vat_cents / 100)}</strong></span>
                            <span>Totale<strong>{euroFormatter.format(quote.total_cents / 100)}</strong></span>
                          </div>
                          <small className="quote-card-date">Creato il {dateFormatter.format(new Date(quote.created_at))}</small>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className="panel quote-form-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">NUOVA OFFERTA</p>
                    <h2>Crea preventivo</h2>
                  </div>
                  <span className="form-mark" aria-hidden="true">＋</span>
                </div>
                <p className="form-intro">L’imponibile viene inviato in centesimi; IVA e totale sono calcolati dal backend.</p>
                <form className="quote-form" onSubmit={handleCreateQuote}>
                  <label htmlFor="quote-client">Cliente <span>*</span></label>
                  <select
                    id="quote-client"
                    onChange={(event) => setQuoteClientId(event.target.value)}
                    required
                    value={quoteClientId}
                  >
                    <option value="">Seleziona un cliente</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.name}</option>
                    ))}
                  </select>
                  {listError && clients.length === 0 && (
                    <p className="form-hint message-error" role="alert">{listError}</p>
                  )}
                  {!listError && clients.length === 0 && (
                    <button className="text-button form-client-link" onClick={() => setActiveView('clients')} type="button">
                      Prima aggiungi un cliente <span aria-hidden="true">→</span>
                    </button>
                  )}

                  <label htmlFor="quote-title">Titolo <span>*</span></label>
                  <input
                    id="quote-title"
                    maxLength={200}
                    onChange={(event) => setQuoteTitle(event.target.value)}
                    placeholder="Es. Sito web aziendale"
                    required
                    value={quoteTitle}
                  />

                  <label htmlFor="quote-description">Descrizione</label>
                  <textarea
                    id="quote-description"
                    maxLength={4000}
                    onChange={(event) => setQuoteDescription(event.target.value)}
                    placeholder="Dettagli del lavoro (facoltativi)"
                    rows={3}
                    value={quoteDescription}
                  />

                  <label htmlFor="quote-subtotal">Imponibile in euro <span>*</span></label>
                  <input
                    id="quote-subtotal"
                    inputMode="decimal"
                    onChange={(event) => setQuoteAmount(event.target.value)}
                    placeholder="1000,00"
                    required
                    value={quoteAmount}
                  />

                  <div className="quote-form-row">
                    <div>
                      <label htmlFor="quote-vat">Aliquota IVA</label>
                      <select id="quote-vat" onChange={(event) => setQuoteVatBps(event.target.value)} value={quoteVatBps}>
                        <option value="0">0%</option>
                        <option value="400">4%</option>
                        <option value="1000">10%</option>
                        <option value="2200">22%</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="quote-status">Stato</label>
                      <select
                        id="quote-status"
                        onChange={(event) => {
                          if (isQuoteStatus(event.target.value)) setQuoteStatus(event.target.value)
                        }}
                        value={quoteStatus}
                      >
                        <option value="bozza">Bozza</option>
                        <option value="inviato">Inviato</option>
                        <option value="accettato">Accettato</option>
                        <option value="rifiutato">Rifiutato</option>
                      </select>
                    </div>
                  </div>

                  {quoteFormError && <p className="message message-error" role="alert">{quoteFormError}</p>}
                  {quoteSuccessMessage && <p className="message message-success" role="status">{quoteSuccessMessage}</p>}
                  <button
                    className="button button-dark submit-button"
                    disabled={isQuoteSubmitting || clients.length === 0}
                    type="submit"
                  >
                    {isQuoteSubmitting ? 'Salvataggio…' : 'Salva preventivo'} <span aria-hidden="true">→</span>
                  </button>
                  <p className="form-footnote">* Campo obbligatorio · Calcolo importi lato backend</p>
                </form>
              </section>
            </div>
          </section>
        )}

        {activeView === 'invoices' && (
          <section className="page-content quotes-page">
            <div className="page-heading">
              <div>
                <p className="eyebrow">AMMINISTRAZIONE · DATABASE LIVE</p>
                <h1>Fatture<span className="heading-period">.</span></h1>
                <p className="page-subtitle">Fatture, importi e scadenze collegati direttamente a MySQL.</p>
              </div>
              <button
                className="button button-light"
                onClick={() => {
                  setIsInvoicesLoading(true)
                  void loadInvoices()
                }}
                disabled={isInvoicesLoading}
                type="button"
              >
                <span aria-hidden="true">↻</span> Aggiorna elenco
              </button>
            </div>

            <div className="quotes-layout">
              <section className="panel quote-list-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">ARCHIVIO</p>
                    <h2>Elenco fatture <span className="count-pill">{invoices.length}</span></h2>
                  </div>
                  <span className="live-tag">MYSQL · LIVE</span>
                </div>
                {invoicesError ? (
                  <div className="message message-error" role="alert">{invoicesError}</div>
                ) : isInvoicesLoading ? (
                  <p className="empty-state">Caricamento fatture dal backend…</p>
                ) : invoices.length === 0 ? (
                  <div className="empty-card">
                    <span className="empty-card-mark" aria-hidden="true">€</span>
                    <strong>Nessuna fattura ancora.</strong>
                    <span>Usa il modulo qui accanto per crearne una.</span>
                  </div>
                ) : (
                  <>
                    <div className="quotes-table-wrap">
                      <table className="quotes-table">
                        <thead>
                          <tr>
                            <th>CLIENTE</th>
                            <th>NUMERO</th>
                            <th>STATO</th>
                            <th>IMPONIBILE</th>
                            <th>IVA</th>
                            <th>TOTALE</th>
                            <th>SCADENZA</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invoices.map((invoice) => (
                            <tr key={invoice.id}>
                              <td>{invoice.client_name}</td>
                              <td><strong>{invoice.number}</strong></td>
                              <td>
                                <span className={`quote-status quote-status-${invoiceStatusQuoteStyle[invoice.status]}`}>
                                  {invoice.status}
                                </span>
                              </td>
                              <td>{euroFormatter.format(invoice.subtotal_cents / 100)}</td>
                              <td>
                                <span className="quote-amount-detail">
                                  {euroFormatter.format(invoice.vat_cents / 100)}
                                  <small>{(invoice.vat_bps / 100).toLocaleString('it-IT')}%</small>
                                </span>
                              </td>
                              <td><strong>{euroFormatter.format(invoice.total_cents / 100)}</strong></td>
                              <td>{invoice.due_date ? dateFormatter.format(new Date(invoice.due_date)) : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="quote-cards">
                      {invoices.map((invoice) => (
                        <article className="quote-card" key={invoice.id}>
                          <div className="quote-card-heading">
                            <div>
                              <strong>{invoice.number}</strong>
                              <span>{invoice.client_name}</span>
                            </div>
                            <span className={`quote-status quote-status-${invoiceStatusQuoteStyle[invoice.status]}`}>
                              {invoice.status}
                            </span>
                          </div>
                          {invoice.notes && <p className="quote-card-description">{invoice.notes}</p>}
                          <div className="quote-card-values">
                            <span>Imponibile<strong>{euroFormatter.format(invoice.subtotal_cents / 100)}</strong></span>
                            <span>IVA · {(invoice.vat_bps / 100).toLocaleString('it-IT')}%<strong>{euroFormatter.format(invoice.vat_cents / 100)}</strong></span>
                            <span>Totale<strong>{euroFormatter.format(invoice.total_cents / 100)}</strong></span>
                          </div>
                          <small className="quote-card-date">
                            Emessa il {dateFormatter.format(new Date(invoice.issued_at))}
                            {' · Scadenza '}
                            {invoice.due_date ? dateFormatter.format(new Date(invoice.due_date)) : 'non indicata'}
                          </small>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className="panel quote-form-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">NUOVO DOCUMENTO</p>
                    <h2>Crea fattura</h2>
                  </div>
                  <span className="form-mark" aria-hidden="true">＋</span>
                </div>
                <p className="form-intro">L’imponibile viene inviato in centesimi; IVA e totale sono gestiti dal backend.</p>
                <form className="quote-form" onSubmit={handleCreateInvoice}>
                  <label htmlFor="invoice-client">Cliente <span>*</span></label>
                  <select
                    id="invoice-client"
                    onChange={(event) => {
                      setInvoiceClientId(event.target.value)
                      setInvoiceQuoteId('')
                    }}
                    required
                    value={invoiceClientId}
                  >
                    <option value="">Seleziona un cliente</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.name}</option>
                    ))}
                  </select>
                  {listError && clients.length === 0 && (
                    <p className="form-hint message-error" role="alert">{listError}</p>
                  )}
                  {!listError && clients.length === 0 && (
                    <button className="text-button form-client-link" onClick={() => setActiveView('clients')} type="button">
                      Prima aggiungi un cliente <span aria-hidden="true">→</span>
                    </button>
                  )}

                  <label htmlFor="invoice-quote">Preventivo collegato</label>
                  <select
                    id="invoice-quote"
                    disabled={!invoiceClientId}
                    onChange={(event) => setInvoiceQuoteId(event.target.value)}
                    value={invoiceQuoteId}
                  >
                    <option value="">{invoiceClientId ? 'Nessuno' : 'Seleziona prima un cliente'}</option>
                    {quotes
                      .filter((quote) => quote.client_id === Number(invoiceClientId))
                      .map((quote) => (
                        <option key={quote.id} value={quote.id}>#{quote.id} · {quote.title}</option>
                      ))}
                  </select>
                  {quotesError && <p className="form-hint message-error" role="alert">{quotesError}</p>}

                  <label htmlFor="invoice-number">Numero fattura <span>*</span></label>
                  <input
                    id="invoice-number"
                    maxLength={50}
                    onChange={(event) => setInvoiceNumber(event.target.value)}
                    placeholder="Es. 2026-002"
                    required
                    value={invoiceNumber}
                  />

                  <div className="quote-form-row">
                    <div>
                      <label htmlFor="invoice-issued-at">Data emissione <span>*</span></label>
                      <input
                        id="invoice-issued-at"
                        onChange={(event) => setInvoiceIssuedAt(event.target.value)}
                        required
                        type="date"
                        value={invoiceIssuedAt}
                      />
                    </div>
                    <div>
                      <label htmlFor="invoice-due-date">Scadenza</label>
                      <input
                        id="invoice-due-date"
                        onChange={(event) => setInvoiceDueDate(event.target.value)}
                        type="date"
                        value={invoiceDueDate}
                      />
                    </div>
                  </div>

                  <div className="quote-form-row">
                    <div>
                      <label htmlFor="invoice-status">Stato</label>
                      <select
                        id="invoice-status"
                        onChange={(event) => {
                          if (isInvoiceStatus(event.target.value)) setInvoiceStatus(event.target.value)
                        }}
                        value={invoiceStatus}
                      >
                        <option value="bozza">Bozza</option>
                        <option value="emessa">Emessa</option>
                        <option value="pagata">Pagata</option>
                        <option value="scaduta">Scaduta</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="invoice-vat">Aliquota IVA</label>
                      <select
                        id="invoice-vat"
                        onChange={(event) => setInvoiceVatBps(event.target.value)}
                        value={invoiceVatBps}
                      >
                        <option value="0">0%</option>
                        <option value="400">4%</option>
                        <option value="1000">10%</option>
                        <option value="2200">22%</option>
                      </select>
                    </div>
                  </div>

                  <label htmlFor="invoice-subtotal">Imponibile in euro <span>*</span></label>
                  <input
                    id="invoice-subtotal"
                    inputMode="decimal"
                    onChange={(event) => setInvoiceAmount(event.target.value)}
                    placeholder="1000,00"
                    required
                    value={invoiceAmount}
                  />

                  <label htmlFor="invoice-notes">Note</label>
                  <textarea
                    id="invoice-notes"
                    maxLength={4000}
                    onChange={(event) => setInvoiceNotes(event.target.value)}
                    placeholder="Note facoltative"
                    rows={3}
                    value={invoiceNotes}
                  />

                  {invoiceFormError && <p className="message message-error" role="alert">{invoiceFormError}</p>}
                  {invoiceSuccessMessage && <p className="message message-success" role="status">{invoiceSuccessMessage}</p>}
                  <button
                    className="button button-dark submit-button"
                    disabled={isInvoiceSubmitting || clients.length === 0}
                    type="submit"
                  >
                    {isInvoiceSubmitting ? 'Salvataggio…' : 'Salva fattura'} <span aria-hidden="true">→</span>
                  </button>
                  <p className="form-footnote">* Campo obbligatorio · Calcolo importi lato backend</p>
                </form>
              </section>
            </div>
          </section>
        )}

        {activeView === 'bi' && (
          <section className="page-content bi-page">
            <div className="page-heading">
              <div>
                <p className="eyebrow">ANALYTICS · DATI OPERATIVI</p>
                <h1>Business intelligence<span className="heading-period">.</span></h1>
                <p className="page-subtitle">Indicatori calcolati sui dati consolidati di fatture e preventivi.</p>
              </div>
              <button
                className="button button-dark"
                disabled={isBiLoading}
                onClick={() => {
                  setIsBiLoading(true)
                  void loadBiKpis()
                }}
                type="button"
              >
                {isBiLoading ? 'Aggiornamento…' : 'Aggiorna dati'} <span aria-hidden="true">↻</span>
              </button>
            </div>

            <div className="bi-source-note">
              <span className="bi-live-dot" aria-hidden="true" />
              Dati reali da MySQL · star schema ETL
            </div>

            {biError ? <p className="message message-error" role="alert">{biError}</p> : null}
            {isBiLoading && !biKpis ? (
              <section className="panel bi-empty-panel"><p>Caricamento KPI dal backend…</p></section>
            ) : biKpis ? (
              <>
                <div className="metrics-grid bi-metrics-grid">
                  <article className="metric-card metric-teal">
                    <div className="metric-topline">
                      <span className="metric-label">Totale fatturato</span>
                      <span className="metric-icon metric-icon-teal" aria-hidden="true">€</span>
                    </div>
                    <div className="metric-value">{formatBiCurrency(biKpis.total_revenue_cents)}</div>
                    <div className="metric-bottomline">Valore complessivo fatture ETL</div>
                  </article>
                  <article className="metric-card metric-violet">
                    <div className="metric-topline">
                      <span className="metric-label">Numero fatture</span>
                      <span className="metric-icon metric-icon-violet" aria-hidden="true">▤</span>
                    </div>
                    <div className="metric-value">{numberFormatter.format(biKpis.invoice_count)}</div>
                    <div className="metric-bottomline">Righe in fact_invoices</div>
                  </article>
                  <article className="metric-card metric-ink">
                    <div className="metric-topline">
                      <span className="metric-label">Ticket medio</span>
                      <span className="metric-icon metric-icon-ink" aria-hidden="true">↗</span>
                    </div>
                    <div className="metric-value">{formatBiCurrency(biKpis.average_ticket_cents)}</div>
                    <div className="metric-bottomline">Media arrotondata al centesimo</div>
                  </article>
                  <article className="metric-card metric-clients">
                    <div className="metric-topline">
                      <span className="metric-label">Totale preventivi</span>
                      <span className="metric-icon metric-icon-clients" aria-hidden="true">◷</span>
                    </div>
                    <div className="metric-value">{formatBiCurrency(biKpis.total_quotes_cents)}</div>
                    <div className="metric-bottomline">
                      {numberFormatter.format(biKpis.quote_count)} preventivi nel data mart
                    </div>
                  </article>
                </div>

                <div className="bi-conversion-note">
                  <strong>Conversione preventivi → fatture</strong>
                  <span>{formatBiRate(biKpis.conversion_rate_percent)}</span>
                  <p>{biKpis.conversion_rate_note}</p>
                </div>

                <div className="bi-charts-grid">
                  <section className="panel bi-panel">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow">CLIENTI · TOP 5</p>
                        <h2>Fatturato per cliente</h2>
                      </div>
                      <span className="bi-panel-icon bi-panel-icon-teal" aria-hidden="true">↗</span>
                    </div>
                    {biKpis.top_clients.length === 0 ? (
                      <p className="bi-empty">Dati insufficienti per mostrare il fatturato per cliente.</p>
                    ) : (
                      <div className="bi-bar-list">
                        {biKpis.top_clients.map((client) => {
                          const maximum = Math.max(...biKpis.top_clients.map((item) => item.total_cents))
                          const width = maximum > 0 ? (client.total_cents / maximum) * 100 : 0
                          return (
                            <div className="bi-bar-item" key={client.client_id}>
                              <div className="bi-bar-heading">
                                <span>{client.client_name}</span>
                                <strong>{formatBiCurrency(client.total_cents)}</strong>
                              </div>
                              <div
                                className="bi-bar-track"
                                role="img"
                                aria-label={`${client.client_name}: ${formatBiCurrency(client.total_cents)}`}
                              >
                                <span className="bi-bar-fill bi-bar-fill-teal" style={{ width: `${width}%` }} />
                              </div>
                              <small>{numberFormatter.format(client.invoice_count)} fatture</small>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </section>

                  <section className="panel bi-panel">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow">TEMPO · MENSILE</p>
                        <h2>Fatturato per mese</h2>
                      </div>
                      <span className="bi-panel-icon bi-panel-icon-violet" aria-hidden="true">▥</span>
                    </div>
                    {biKpis.revenue_by_month.length === 0 ? (
                      <p className="bi-empty">Dati insufficienti per mostrare l’andamento mensile.</p>
                    ) : (
                      <div className="bi-bar-list">
                        {biKpis.revenue_by_month.map((month) => {
                          const maximum = Math.max(...biKpis.revenue_by_month.map((item) => item.total_cents))
                          const width = maximum > 0 ? (month.total_cents / maximum) * 100 : 0
                          return (
                            <div className="bi-bar-item" key={`${month.year}-${month.month}`}>
                              <div className="bi-bar-heading">
                                <span>{month.month_name} {month.year}</span>
                                <strong>{formatBiCurrency(month.total_cents)}</strong>
                              </div>
                              <div
                                className="bi-bar-track"
                                role="img"
                                aria-label={`${month.month_name} ${month.year}: ${formatBiCurrency(month.total_cents)}`}
                              >
                                <span className="bi-bar-fill bi-bar-fill-violet" style={{ width: `${width}%` }} />
                              </div>
                              <small>{numberFormatter.format(month.invoice_count)} fatture</small>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </section>
                </div>

                <section className="panel bi-panel bi-status-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">FATTURE · DISTRIBUZIONE</p>
                      <h2>Fatture per stato</h2>
                    </div>
                    <span className="panel-period">DATI STAR SCHEMA</span>
                  </div>
                  {biKpis.invoices_by_status.length === 0 ? (
                    <p className="bi-empty">Dati insufficienti per mostrare gli stati delle fatture.</p>
                  ) : (
                    <div className="bi-status-list">
                      {biKpis.invoices_by_status.map((item) => (
                        <div className="bi-status-row" key={item.status}>
                          <span className={`status-badge status-${invoiceStatusQuoteStyle[item.status]}`}>
                            {item.status}
                          </span>
                          <span>{numberFormatter.format(item.count)} fatture</span>
                          <strong>{formatBiCurrency(item.total_cents)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            ) : !biError ? (
              <section className="panel bi-empty-panel"><p>Dati BI non disponibili.</p></section>
            ) : null}
          </section>
        )}

        {activeView !== 'dashboard' && activeView !== 'clients' && activeView !== 'quotes' && activeView !== 'invoices' && activeView !== 'bi' && (
          <section className="page-content placeholder-page">
            <div className="page-heading">
              <div>
                <p className="eyebrow">WORKSPACE · PROSSIMAMENTE</p>
                <h1>{pageTitle}<span className="heading-period">.</span></h1>
                <p className="page-subtitle">Questa sezione si collegherà al flusso operativo NIO.</p>
              </div>
              <span className="demo-tag">MODULO DEMO</span>
            </div>
            <section className="panel placeholder-panel">
              <span className="placeholder-number">{navigation.findIndex((item) => item.id === activeView) + 1}</span>
              <h2>Un unico flusso, sempre più semplice.</h2>
              <p>La sezione {pageTitle.toLowerCase()} è pronta per la prossima fase di sviluppo.</p>
              <button className="button button-dark" type="button" onClick={() => setActiveView('dashboard')}>
                Torna alla dashboard <span aria-hidden="true">→</span>
              </button>
            </section>
          </section>
        )}

        <footer className="page-footer">
          <span>NIO <span className="footer-dot">●</span> STUDIO MANAGER</span>
          <span>Fase 7 · BI da MySQL · star schema ETL</span>
        </footer>
      </main>
    </div>
  )
}

export default App
