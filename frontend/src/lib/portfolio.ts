import { ktradeFees } from './fees'
import type {
  BuySignal,
  Dividend,
  HoldingRow,
  Instrument,
  PortfolioSnapshot,
  RebalanceBadge,
  ScheduleFrequency,
  Signal,
  Trade,
} from '../types'

function lastTrade(trades: Trade[]): Trade | undefined {
  return [...trades].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).at(-1)
}

function signalFor(gapPkr: number, currentPrice: number, currentPct: number, targetPct: number): Signal {
  const drift = currentPct - targetPct
  if (gapPkr >= currentPrice && drift <= -1) return 'BUY'
  if (drift >= 2) return 'TRIM'
  return 'HOLD'
}

function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function addSchedule(iso: string, schedule: ScheduleFrequency): string {
  const date = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(date.getTime())) return todayIso()
  if (schedule === 'DAILY') date.setDate(date.getDate() + 1)
  else if (schedule === '7_DAYS') date.setDate(date.getDate() + 7)
  else if (schedule === '15_DAYS') date.setDate(date.getDate() + 15)
  else date.setMonth(date.getMonth() + 1)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function resolveNextDueDate(nextDueDate: string | undefined, lastBuyDate: string, schedule: ScheduleFrequency): string {
  const explicit = String(nextDueDate || '').slice(0, 10)
  if (explicit) return explicit
  if (lastBuyDate) return addSchedule(lastBuyDate, schedule)
  return todayIso()
}

export function isSipDue(nextDueDate: string, today = todayIso()): boolean {
  return Boolean(nextDueDate) && nextDueDate <= today
}

export function allocationDrift(currentPct: number, targetPct: number): number {
  const current = Number.isFinite(currentPct) ? currentPct : 0
  const target = Number.isFinite(targetPct) ? targetPct : 0
  return current - target
}

export function rebalanceBadges(row: HoldingRow): RebalanceBadge[] {
  const badges: RebalanceBadge[] = []
  const drift = allocationDrift(row.currentPct, row.targetPct)
  const due = isSipDue(row.nextDueDate)
  const underweight = row.targetPct > 0 && drift <= -1
  const overweight = drift > 3

  if (overweight) badges.push('OVERWEIGHT')
  else if (due) badges.push('BUY NOW')
  else if (underweight) badges.push('UNDERWEIGHT')
  else badges.push('ON TARGET')

  if (row.avgPrice > 0 && row.currentPrice > 0 && row.currentPrice < row.avgPrice) {
    badges.push('BELOW AVG')
  }
  return badges
}

export function signalReason(row: HoldingRow): string {
  const parts: string[] = []
  if (row.rsi14 != null && row.techSignal) {
    parts.push(`RSI ${row.rsi14.toFixed(1)} (${row.techSignal})`)
  }
  if (row.ma50 != null && row.currentPrice > 0) {
    parts.push(`${row.currentPrice < row.ma50 ? 'Below' : 'Above'} MA50 (${row.ma50.toFixed(2)})`)
  }
  const badges = rebalanceBadges(row)
  if (badges.includes('OVERWEIGHT')) {
    parts.push(`Overweight by PKR ${Math.abs(row.gapPkr).toFixed(0)}`)
  } else if (row.gapPkr > 0) {
    parts.push(`Underweight by PKR ${row.gapPkr.toFixed(0)}`)
  } else if (badges[0]) {
    parts.push(badges[0])
  }
  return parts.join(' · ') || 'No signal data yet'
}

export function nextSuggestedBuy(holdings: HoldingRow[]): HoldingRow | null {
  const ranked = holdings
    .filter((row) => {
      const badges = rebalanceBadges(row)
      return badges.includes('BUY NOW') || badges.includes('UNDERWEIGHT')
    })
    .sort((a, b) => {
      const aDue = isSipDue(a.nextDueDate) ? 1 : 0
      const bDue = isSipDue(b.nextDueDate) ? 1 : 0
      if (aDue !== bDue) return bDue - aDue
      return (b.gapPkr || 0) - (a.gapPkr || 0)
    })
  return ranked[0] ?? null
}

export function buildPortfolio(
  instruments: Instrument[],
  trades: Trade[],
  dividends: Dividend[],
): PortfolioSnapshot {
  const bySymbol = new Map<string, Trade[]>()
  for (const trade of trades) {
    const list = bySymbol.get(trade.symbol) ?? []
    list.push(trade)
    bySymbol.set(trade.symbol, list)
  }

  const draft = instruments.map((instrument) => {
    const symbolTrades = bySymbol.get(instrument.symbol) ?? []
    const shares = symbolTrades.reduce((sum, t) => sum + t.qty, 0)
    const invested = symbolTrades.reduce((sum, t) => sum + t.totalCost, 0)
    const notional = symbolTrades.reduce((sum, t) => sum + t.qty * t.price, 0)
    const avgPrice = shares > 0 ? notional / shares : 0
    const latest = lastTrade(symbolTrades)
    const lastBuyRate = latest?.price ?? 0
    const lastBuyDate = latest?.date ?? ''
    const lastBuyDiffPct = lastBuyRate > 0 ? ((instrument.currentPrice - lastBuyRate) / lastBuyRate) * 100 : 0
    const marketValue = shares * instrument.currentPrice
    return {
      instrument,
      shares,
      invested,
      avgPrice,
      lastBuyRate,
      lastBuyDate,
      lastBuyDiffPct,
      marketValue,
    }
  })

  const marketValue = draft.reduce((sum, row) => sum + row.marketValue, 0)
  const totalInvested = draft.reduce((sum, row) => sum + row.invested, 0)
  const dividendsReceived = dividends.reduce((sum, d) => sum + d.total, 0)

  const holdings: HoldingRow[] = draft.map((row) => {
    const currentPct = marketValue > 0 ? (row.marketValue / marketValue) * 100 : 0
    const gapPkr = ((row.instrument.targetPct - currentPct) / 100) * marketValue
    const buyShares = gapPkr > 0 && row.instrument.currentPrice > 0
      ? Math.floor(gapPkr / row.instrument.currentPrice)
      : 0
    return {
      symbol: row.instrument.symbol,
      name: row.instrument.name,
      type: row.instrument.type,
      category: row.instrument.category,
      shares: row.shares,
      avgPrice: row.avgPrice,
      lastBuyRate: row.lastBuyRate,
      lastBuyDate: row.lastBuyDate,
      lastBuyDiffPct: row.lastBuyDiffPct,
      currentPrice: row.instrument.currentPrice,
      marketValue: row.marketValue,
      invested: row.invested,
      targetPct: row.instrument.targetPct,
      currentPct,
      gapPkr,
      buyShares,
      signal: signalFor(gapPkr, row.instrument.currentPrice, currentPct, row.instrument.targetPct),
      schedule: row.instrument.schedule,
      nextDueDate: resolveNextDueDate('', row.lastBuyDate, row.instrument.schedule),
      unrealizedPnl: row.marketValue - row.invested,
      rsi14: null,
      ma50: null,
      techSignal: '',
      priceUpdatedAt: '',
      priceDate: '',
      avgCostInclFee: row.shares > 0 ? row.invested / row.shares : 0,
    }
  })

  return {
    holdings,
    trades,
    dividends,
    totalInvested,
    marketValue,
    unrealizedPnl: marketValue - totalInvested,
    dividendsReceived,
  }
}

export function topBuySignals(holdings: HoldingRow[], limit = 3): BuySignal[] {
  return holdings
    .filter((row) => {
      const badges = rebalanceBadges(row)
      return (badges.includes('BUY NOW') || badges.includes('UNDERWEIGHT') || row.signal === 'BUY') && row.buyShares > 0
    })
    .sort((a, b) => b.gapPkr - a.gapPkr)
    .slice(0, limit)
    .map((row) => ({
      symbol: row.symbol,
      name: row.name,
      buyShares: row.buyShares,
      gapPkr: row.gapPkr,
      currentPrice: row.currentPrice,
      schedule: row.schedule,
      reason: signalReason(row),
    }))
}

export function tradesForSymbol(trades: Trade[], symbol: string): Trade[] {
  return trades
    .filter((trade) => trade.symbol === symbol)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}

export function createBuyTrade(symbol: string, qty: number, price: number, date: string): Trade {
  const { commission, sst, totalFee } = ktradeFees(qty, price)
  return {
    id: `local-${symbol}-${date}-${qty}-${Math.round(price * 100)}`,
    symbol,
    date,
    qty,
    price,
    commission,
    sst,
    totalCost: qty * price + totalFee,
  }
}
