import { mockStore } from './mockStore'

const TOKEN_KEY = 'psx-sip-token'
const SCRIPT_URL = (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim()
export const isMockMode = import.meta.env.VITE_USE_MOCK_DATA === 'true' || !SCRIPT_URL

export class ApiError extends Error {
  unauthorized: boolean

  constructor(message: string, unauthorized = false) {
    super(message)
    this.name = 'ApiError'
    this.unauthorized = unauthorized
  }
}

export interface DashboardKpis {
  total_invested: number
  market_value: number
  unrealized_pnl: number
  total_dividends: number
  monthly_sip_pkr: number
  installments_per_month: number
  installment_pkr: number
}

export interface DashboardHolding {
  symbol: string
  type: string
  category: string
  notes?: string
  name?: string
  shares_held: number
  avg_price: number
  last_buy_price: number
  last_buy_date: string
  current_price: number
  market_value: number
  invested: number
  target_pct: number
  current_pct: number
  gap_pkr: number
  suggested_buy_shares: number
  est_buy_cost: number
  signal: string
  signal_reason: string
  schedule?: string
  next_due_date?: string
  rsi_14?: number | string | null
  ma_50?: number | string | null
  tech_signal?: string | null
  price_updated_at?: string
  price_date?: string
}

export interface DashboardResponse {
  ok: true
  kpis: DashboardKpis
  holdings: DashboardHolding[]
  prices_updated_at?: string
  prices_last_synced?: string
}

export interface StockDetailsResponse {
  ok: true
  symbol: string
  trades: Array<Record<string, unknown>>
  dividends: Array<Record<string, unknown>>
  schedules: Array<Record<string, unknown>>
}

export interface HeartbeatResponse {
  ok: true
  last_price_update: string
  stale: boolean
  stale_after_minutes: number
  last_sync_trigger: string
  cooldown_remaining_seconds: number
}

type JsonMap = Record<string, unknown>

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY)
}

function isUnauthorized(message: string): boolean {
  return /token required|unauthorized|sync_token required/i.test(message)
}

async function liveRequest<T>(payload: JsonMap, auth: 'none' | 'session' | 'sync' = 'session'): Promise<T> {
  if (!SCRIPT_URL) {
    throw new ApiError('Apps Script URL is not configured.')
  }

  const body: JsonMap = { ...payload }
  if (auth === 'session') {
    body.token = getStoredToken()
  }

  const response = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(body),
    redirect: 'follow',
  })

  const data = (await response.json()) as JsonMap
  if (data.ok === false) {
    const message = String(data.error || 'Request failed.')
    const unauthorized = isUnauthorized(message)
    if (unauthorized && auth === 'session') clearStoredToken()
    throw new ApiError(message, unauthorized)
  }
  return data as T
}

export async function setupPassword(password: string) {
  if (isMockMode) return mockStore.setupPassword(password)
  return liveRequest<{ ok: true; message: string }>({ action: 'setup_password', password }, 'none')
}

export async function login(password: string) {
  const result = isMockMode
    ? await mockStore.login(password)
    : await liveRequest<{ ok: true; token: string }>({ action: 'login', password }, 'none')
  setStoredToken(result.token)
  return result
}

export async function getDashboard() {
  if (isMockMode) return mockStore.getDashboard()
  return liveRequest<DashboardResponse>({ action: 'dashboard' })
}

export async function getStockDetails(symbol: string) {
  if (isMockMode) return mockStore.getStockDetails(symbol)
  return liveRequest<StockDetailsResponse>({ action: 'stock_details', symbol })
}

export async function addTrade(input: {
  symbol: string
  name?: string
  sector?: string
  quantity: number
  price_pkr: number
  trade_type?: 'BUY' | 'SELL'
  date?: string
  notes?: string
}) {
  if (isMockMode) return mockStore.addTrade(input)
  return liveRequest<{ ok: true }>({ action: 'add_trade', ...input })
}

export async function addDividend(input: {
  symbol: string
  net_amount_pkr: number
  date?: string
  notes?: string
}) {
  if (isMockMode) return mockStore.addDividend(input)
  return liveRequest<{ ok: true }>({ action: 'add_dividend', ...input })
}

export async function updateConfig(input: {
  monthly_sip_pkr?: number
  installments_per_month?: number
  symbol?: string
  target_pct?: number
}) {
  if (isMockMode) return mockStore.updateConfig(input)
  return liveRequest<{ ok: true }>({ action: 'update_config', ...input })
}

export async function updatePrices(
  prices: Array<{ symbol: string; current_price: number; day_change_pct?: number }>,
  syncToken?: string,
) {
  if (isMockMode) return mockStore.updatePrices(prices)
  return liveRequest<{ ok: true; updated: number; updated_at: string }>(
    { action: 'update_prices', prices, sync_token: syncToken || '' },
    'sync',
  )
}

export async function heartbeat() {
  if (isMockMode) return mockStore.heartbeat()
  return liveRequest<HeartbeatResponse>({ action: 'heartbeat' })
}

export async function triggerPriceRefresh() {
  if (isMockMode) return mockStore.triggerPriceRefresh()
  return liveRequest<{ ok: true; triggered_at: string }>({ action: 'trigger_price_refresh' })
}

export async function updateTrade(input: {
  id: string
  date: string
  symbol: string
  name?: string
  sector?: string
  side: 'BUY' | 'SELL'
  qty: number
  price: number
  notes?: string
}) {
  if (isMockMode) return mockStore.updateTrade(input)
  return liveRequest<{ ok: true }>({ action: 'update_trade', ...input })
}

export async function deleteTrade(id: string) {
  if (isMockMode) return mockStore.deleteTrade(id)
  return liveRequest<{ ok: true }>({ action: 'delete_trade', id })
}

export async function updateDividend(input: {
  id: string
  date: string
  symbol: string
  net_amount_pkr: number
  notes?: string
}) {
  if (isMockMode) return mockStore.updateDividend(input)
  return liveRequest<{ ok: true }>({ action: 'update_dividend', ...input })
}

export async function deleteDividend(id: string) {
  if (isMockMode) return mockStore.deleteDividend(id)
  return liveRequest<{ ok: true }>({ action: 'delete_dividend', id })
}

export async function resetPortfolio() {
  if (isMockMode) return mockStore.resetPortfolio()
  return liveRequest<{ ok: true }>({ action: 'reset_portfolio' })
}

export async function upsertHolding(input: {
  symbol: string
  name?: string
  sector?: string
  target_pct?: number
}) {
  if (isMockMode) return mockStore.upsertHolding(input)
  return liveRequest<{ ok: true }>({ action: 'upsert_holding', ...input })
}
