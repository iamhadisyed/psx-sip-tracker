import {
  MOCK_SIP_MONTHLY,
  mockDividends,
  mockInstruments,
  mockTrades,
} from '../data/mockPortfolio'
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
      })),
      prices_updated_at: state.pricesUpdatedAt,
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
          trade_type: 'BUY',
          quantity: trade.qty,
          price_pkr: trade.price,
          commission_pkr: trade.commission,
          sst_pkr: trade.sst,
          total_cost_pkr: trade.totalCost,
          broker: 'KTrade',
          notes: '',
        })),
      dividends: state.dividends
        .filter((row) => row.symbol === normalized)
        .map((row) => ({
          id: row.id,
          date: row.date,
          symbol: row.symbol,
          net_amount_pkr: row.total,
          notes: '',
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
    trade_type?: string
    quantity: number
    price_pkr: number
    date?: string
    notes?: string
  }) {
    const symbol = input.symbol.toUpperCase()
    const qty = input.quantity
    const price = input.price_pkr
    const fees = ktradeFees(qty, price)
    const tradeType = (input.trade_type || 'BUY').toUpperCase()
    const totalCost = tradeType === 'SELL' ? qty * price - fees.totalFee : qty * price + fees.totalFee
    const trade: Trade = {
      id: `local-${symbol}-${Date.now()}`,
      symbol,
      date: input.date || todayIso(),
      qty,
      price,
      commission: fees.commission,
      sst: fees.sst,
      totalCost,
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

  addDividend(input: { symbol: string; net_amount_pkr: number; date?: string; notes?: string }) {
    const dividend: Dividend = {
      id: `d-${input.symbol.toLowerCase()}-${Date.now()}`,
      symbol: input.symbol.toUpperCase(),
      date: input.date || todayIso(),
      amountPerShare: 0,
      shares: 0,
      total: input.net_amount_pkr,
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
}
