import {
  MOCK_SIP_MONTHLY,
  mockDividends,
  mockInstruments,
  mockTechSignals,
  mockTrades,
} from '../data/mockPortfolio'
import { catalogType, normalizeTicker, psxCatalogBySymbol } from '../data/psxCatalog'
import { ktradeFees } from './fees'
import { buildPortfolio } from './portfolio'
import type { Dividend, Instrument, ScheduleFrequency, Trade } from '../types'

export interface MockSchedule {
  symbol: string
  frequency: ScheduleFrequency
  next_due_date: string
  target_amount_pkr: number
  is_active: boolean
}

interface MockState {
  instruments: Instrument[]
  trades: Trade[]
  dividends: Dividend[]
  schedules: MockSchedule[]
  monthlySip: number
  installments: number
  passwordHash: string
  token: string
  pricesUpdatedAt: string
}

function nowIso(): string {
  return new Date().toISOString()
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function cloneState(): MockState {
  return {
    instruments: mockInstruments.map((row) => ({ ...row })),
    trades: mockTrades.map((row) => ({ ...row })),
    dividends: mockDividends.map((row) => ({ ...row })),
    schedules: mockInstruments.map((row) => ({
      symbol: row.symbol,
      frequency: row.schedule,
      next_due_date: todayIso(),
      target_amount_pkr: Math.round((MOCK_SIP_MONTHLY / 2) * (row.targetPct / 100)),
      is_active: true,
    })),
    monthlySip: MOCK_SIP_MONTHLY,
    installments: 2,
    passwordHash: '',
    token: '',
    pricesUpdatedAt: nowIso(),
  }
}

let state = cloneState()

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function snapshot() {
  return buildPortfolio(state.instruments, state.trades, state.dividends)
}

export const mockStore = {
  reset() {
    state = cloneState()
  },

  getDashboard() {
    const portfolio = snapshot()
    return {
      ok: true as const,
      kpis: {
        total_invested: portfolio.totalInvested,
        market_value: portfolio.marketValue,
        unrealized_pnl: portfolio.unrealizedPnl,
        total_dividends: portfolio.dividendsReceived,
        monthly_sip_pkr: state.monthlySip,
        installments_per_month: state.installments,
        installment_pkr: state.monthlySip / state.installments,
      },
      holdings: portfolio.holdings.map((row) => ({
        symbol: row.symbol,
        type: row.type,
        category: row.category,
        notes: row.name,
        shares_held: row.shares,
        avg_price: row.avgPrice,
        last_buy_price: row.lastBuyRate,
        last_buy_date: row.lastBuyDate,
        current_price: row.currentPrice,
        market_value: row.marketValue,
        invested: row.invested,
        target_pct: row.targetPct,
        current_pct: row.currentPct,
        gap_pkr: row.gapPkr,
        suggested_buy_shares: row.buyShares,
        est_buy_cost: 0,
        signal: row.signal,
        signal_reason: `${row.currentPct.toFixed(1)}% vs ${row.targetPct.toFixed(0)}% target`,
        schedule: row.schedule,
        name: row.name,
        next_due_date: state.schedules.find((item) => item.symbol === row.symbol)?.next_due_date || '',
        rsi_14: mockTechSignals[row.symbol]?.rsi_14 ?? '',
        ma_50: mockTechSignals[row.symbol]?.ma_50 ?? '',
        tech_signal: mockTechSignals[row.symbol]?.tech_signal ?? '',
        price_updated_at: state.pricesUpdatedAt,
        price_date: todayIso(),
      })),
      prices_updated_at: state.pricesUpdatedAt,
      prices_last_synced: state.pricesUpdatedAt,
    }
  },

  getStockDetails(symbol: string) {
    const normalized = symbol.toUpperCase()
    return {
      ok: true as const,
      symbol: normalized,
      trades: state.trades
        .filter((trade) => trade.symbol === normalized)
        .map((trade) => ({
          id: trade.id,
          date: trade.date,
          symbol: trade.symbol,
          trade_type: trade.tradeType || 'BUY',
          quantity: trade.qty,
          price_pkr: trade.price,
          commission_pkr: trade.commission,
          sst_pkr: trade.sst,
          total_cost_pkr: trade.totalCost,
          broker: 'KTrade',
          notes: trade.notes || '',
        })),
      dividends: state.dividends
        .filter((row) => row.symbol === normalized)
        .map((row) => ({
          id: row.id,
          date: row.date,
          symbol: row.symbol,
          net_amount_pkr: row.total,
          notes: row.notes || '',
        })),
      schedules: state.schedules.filter((row) => row.symbol === normalized),
    }
  },

  async setupPassword(password: string) {
    if (password.length < 6) throw new Error('Password must be at least 6 characters.')
    if (state.passwordHash) throw new Error('Password is already set.')
    state.passwordHash = await sha256Hex(password)
    return { ok: true as const, message: 'Password saved.' }
  },

  async login(password: string) {
    if (!state.passwordHash) throw new Error('Password is not set. Call setup_password first.')
    if ((await sha256Hex(password)) !== state.passwordHash) throw new Error('Invalid password.')
    state.token = `mock-${crypto.randomUUID()}`
    return { ok: true as const, token: state.token }
  },

  addTrade(input: {
    symbol: string
    name?: string
    sector?: string
    trade_type?: string
    quantity: number
    price_pkr: number
    date?: string
    notes?: string
  }) {
    const symbol = normalizeTicker(input.symbol)
    const qty = input.quantity
    const price = input.price_pkr
    const fees = ktradeFees(qty, price)
    const tradeType = (input.trade_type || 'BUY').toUpperCase()
    const totalCost = tradeType === 'SELL' ? qty * price - fees.totalFee : qty * price + fees.totalFee
    mockStore.upsertHolding({
      symbol,
      name: input.name,
      sector: input.sector,
      price,
    })
    const trade: Trade = {
      id: `local-${symbol}-${Date.now()}`,
      symbol,
      date: input.date || todayIso(),
      qty,
      price,
      commission: fees.commission,
      sst: fees.sst,
      totalCost,
      tradeType: tradeType === 'SELL' ? 'SELL' : 'BUY',
      notes: input.notes || '',
    }
    state.trades = [...state.trades, trade]
    const schedule = state.schedules.find((row) => row.symbol === symbol)
    if (schedule && tradeType === 'BUY') {
      schedule.next_due_date = trade.date
    }
    return {
      ok: true as const,
      trade: {
        id: trade.id,
        date: trade.date,
        symbol,
        trade_type: tradeType,
        quantity: qty,
        price_pkr: price,
        commission_pkr: fees.commission,
        sst_pkr: fees.sst,
        total_cost_pkr: totalCost,
        broker: 'KTrade',
        notes: input.notes || '',
      },
      next_due_date: schedule?.next_due_date || '',
    }
  },

  addDividend(input: { symbol: string; name?: string; sector?: string; net_amount_pkr: number; date?: string; notes?: string }) {
    const symbol = normalizeTicker(input.symbol)
    mockStore.upsertHolding({ symbol, name: input.name, sector: input.sector })
    const dividend: Dividend = {
      id: `d-${symbol.toLowerCase()}-${Date.now()}`,
      symbol,
      date: input.date || todayIso(),
      amountPerShare: 0,
      shares: 0,
      total: input.net_amount_pkr,
      notes: input.notes || '',
    }
    state.dividends = [...state.dividends, dividend]
    return {
      ok: true as const,
      dividend: {
        id: dividend.id,
        date: dividend.date,
        symbol: dividend.symbol,
        net_amount_pkr: dividend.total,
        notes: input.notes || '',
      },
    }
  },

  updateConfig(input: { monthly_sip_pkr?: number; installments_per_month?: number }) {
    if (input.monthly_sip_pkr !== undefined) state.monthlySip = input.monthly_sip_pkr
    if (input.installments_per_month !== undefined) state.installments = input.installments_per_month
    return {
      ok: true as const,
      config: {
        monthly_sip_pkr: state.monthlySip,
        installments_per_month: state.installments,
      },
    }
  },

  updatePrices(prices: Array<{ symbol: string; current_price: number; day_change_pct?: number }>) {
    const now = nowIso()
    for (const item of prices) {
      const instrument = state.instruments.find((row) => row.symbol === item.symbol.toUpperCase())
      if (instrument && Number.isFinite(item.current_price)) {
        instrument.currentPrice = item.current_price
      }
    }
    state.pricesUpdatedAt = now
    return { ok: true as const, updated: prices.length, updated_at: now }
  },

  heartbeat() {
    return {
      ok: true as const,
      last_price_update: state.pricesUpdatedAt,
      stale: Date.now() - Date.parse(state.pricesUpdatedAt) > 15 * 60 * 1000,
      stale_after_minutes: 15,
      last_sync_trigger: '',
      cooldown_remaining_seconds: 0,
    }
  },

  triggerPriceRefresh() {
    state.pricesUpdatedAt = nowIso()
    return { ok: true as const, triggered_at: state.pricesUpdatedAt, github_status: 204 }
  },

  updateTrade(input: {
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
    const index = state.trades.findIndex((trade) => trade.id === input.id)
    if (index === -1) throw new Error('Trade not found.')
    const symbol = normalizeTicker(input.symbol)
    mockStore.upsertHolding({ symbol, name: input.name, sector: input.sector, price: input.price })
    const fees = ktradeFees(input.qty, input.price)
    const totalCost = input.side === 'SELL' ? input.qty * input.price - fees.totalFee : input.qty * input.price + fees.totalFee
    const next: Trade = {
      ...state.trades[index],
      date: input.date,
      symbol,
      qty: input.qty,
      price: input.price,
      commission: fees.commission,
      sst: fees.sst,
      totalCost,
      tradeType: input.side,
      notes: input.notes || '',
    }
    state.trades = state.trades.map((trade, i) => (i === index ? next : trade))
    return { ok: true as const, trade: next }
  },

  deleteTrade(id: string) {
    const before = state.trades.length
    state.trades = state.trades.filter((trade) => trade.id !== id)
    if (state.trades.length === before) throw new Error('Trade not found.')
    return { ok: true as const, deleted: id }
  },

  updateDividend(input: {
    id: string
    date: string
    symbol: string
    net_amount_pkr: number
    notes?: string
  }) {
    const index = state.dividends.findIndex((row) => row.id === input.id)
    if (index === -1) throw new Error('Dividend not found.')
    const next: Dividend = {
      ...state.dividends[index],
      date: input.date,
      symbol: input.symbol.toUpperCase(),
      total: input.net_amount_pkr,
      notes: input.notes || '',
    }
    state.dividends = state.dividends.map((row, i) => (i === index ? next : row))
    return { ok: true as const, dividend: next }
  },

  deleteDividend(id: string) {
    const before = state.dividends.length
    state.dividends = state.dividends.filter((row) => row.id !== id)
    if (state.dividends.length === before) throw new Error('Dividend not found.')
    return { ok: true as const, deleted: id }
  },

  resetPortfolio() {
    state.instruments = []
    state.trades = []
    state.dividends = []
    state.schedules = []
    state.pricesUpdatedAt = nowIso()
    return { ok: true as const, message: 'Portfolio data cleared. Config was left unchanged.' }
  },

  upsertHolding(input: { symbol: string; name?: string; sector?: string; target_pct?: number; price?: number }) {
    const symbol = normalizeTicker(input.symbol)
    const catalog = psxCatalogBySymbol.get(symbol)
    const name = (input.name || catalog?.name || symbol).trim()
    const sector = (input.sector || catalog?.sector || 'Uncategorized').trim()
    const existing = state.instruments.find((row) => row.symbol === symbol)
    if (existing) {
      existing.name = name || existing.name
      existing.category = sector || existing.category
      existing.type = catalogType(existing.category)
      if (input.target_pct !== undefined) existing.targetPct = input.target_pct
      if (input.price && input.price > 0) existing.currentPrice = input.price
    } else {
      state.instruments = [
        ...state.instruments,
        {
          symbol,
          name,
          type: catalogType(sector),
          category: sector,
          targetPct: input.target_pct ?? 0,
          currentPrice: input.price && input.price > 0 ? input.price : 0,
          schedule: 'MONTHLY',
        },
      ]
    }
    return { ok: true as const, symbol }
  },
}
