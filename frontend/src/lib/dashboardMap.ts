import { mockInstruments } from '../data/mockPortfolio'
import { psxCatalogBySymbol } from '../data/psxCatalog'
import type { DashboardHolding, DashboardResponse } from './api'
import { ktradeFees } from './fees'
import { resolveNextDueDate } from './portfolio'
import type { HoldingRow, InstrumentType, ScheduleFrequency, Signal, TechSignal, Trade } from '../types'

const metaBySymbol = new Map(mockInstruments.map((row) => [row.symbol, row]))

function asSignal(value: string): Signal {
  if (value === 'BUY' || value === 'TRIM' || value === 'HOLD') return value
  return 'HOLD'
}

function asType(value: string): InstrumentType {
  return value === 'ETF' ? 'ETF' : 'Stock'
}

function asTechSignal(value: string | null | undefined): TechSignal | '' {
  if (value === 'Oversold' || value === 'Dip' || value === 'Overbought' || value === 'Neutral') return value
  return ''
}

function optionalNumber(value: number | string | null | undefined): number | null {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function asSchedule(value: string | undefined, symbol: string): ScheduleFrequency {
  if (value === 'DAILY' || value === '7_DAYS' || value === '15_DAYS' || value === 'MONTHLY') return value
  return metaBySymbol.get(symbol)?.schedule ?? 'MONTHLY'
}

export function mapHolding(row: DashboardHolding): HoldingRow {
  const meta = metaBySymbol.get(row.symbol)
  const catalog = psxCatalogBySymbol.get(row.symbol)
  const lastBuyRate = Number(row.last_buy_price) || 0
  const currentPrice = Number(row.current_price) || 0
  return {
    symbol: row.symbol,
    name: row.name || row.notes || catalog?.name || meta?.name || row.symbol,
    type: asType(row.type),
    category: row.category || catalog?.sector || meta?.category || 'Uncategorized',
    shares: Number(row.shares_held) || 0,
    avgPrice: Number(row.avg_price) || 0,
    lastBuyRate,
    lastBuyDate: String(row.last_buy_date || '').slice(0, 10),
    lastBuyDiffPct: lastBuyRate > 0 ? ((currentPrice - lastBuyRate) / lastBuyRate) * 100 : 0,
    currentPrice,
    marketValue: Number(row.market_value) || 0,
    invested: Number(row.invested) || 0,
    targetPct: Number(row.target_pct) || 0,
    currentPct: Number(row.current_pct) || 0,
    gapPkr: Number(row.gap_pkr) || 0,
    buyShares: Number(row.suggested_buy_shares) || 0,
    signal: asSignal(row.signal),
    schedule: asSchedule(row.schedule, row.symbol),
    nextDueDate: resolveNextDueDate(row.next_due_date, String(row.last_buy_date || '').slice(0, 10), asSchedule(row.schedule, row.symbol)),
    unrealizedPnl: (Number(row.market_value) || 0) - (Number(row.invested) || 0),
    rsi14: optionalNumber(row.rsi_14),
    ma50: optionalNumber(row.ma_50),
    techSignal: asTechSignal(row.tech_signal),
    priceUpdatedAt: String(row.price_updated_at || ''),
    priceDate: String(row.price_date || '').slice(0, 10),
    avgCostInclFee: (Number(row.shares_held) || 0) > 0 ? (Number(row.invested) || 0) / (Number(row.shares_held) || 1) : 0,
  }
}

export function mapDashboard(data: DashboardResponse) {
  return {
    holdings: data.holdings.map(mapHolding),
    kpis: data.kpis,
    pricesUpdatedAt: data.prices_last_synced || data.prices_updated_at || '',
  }
}

export function mapApiTrade(row: Record<string, unknown>): Trade {
  const qty = Number(row.quantity ?? row.qty) || 0
  const price = Number(row.price_pkr ?? row.price) || 0
  const fees = ktradeFees(qty, price)
  const tradeType = String(row.trade_type || row.side || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY'
  const gross = qty * price
  return {
    id: String(row.id || ''),
    symbol: String(row.symbol || ''),
    date: String(row.date || '').slice(0, 10),
    qty,
    price,
    commission: fees.commission,
    sst: fees.sst,
    totalCost: tradeType === 'SELL' ? gross - fees.totalFee : gross + fees.totalFee,
    tradeType,
    notes: String(row.notes || ''),
  }
}

export function mapApiDividend(row: Record<string, unknown>) {
  return {
    id: String(row.id || ''),
    symbol: String(row.symbol || ''),
    date: String(row.date || '').slice(0, 10),
    amountPerShare: 0,
    shares: 0,
    total: Number(row.net_amount_pkr ?? row.total) || 0,
    notes: String(row.notes || ''),
  }
}
