import { ktradeFees } from './fees'
import { scheduleLabel } from './format'
import type {
  BuySignal,
  Dividend,
  HoldingRow,
  Instrument,
  PortfolioSnapshot,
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
      unrealizedPnl: row.marketValue - row.invested,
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
    .filter((row) => row.signal === 'BUY' && row.buyShares > 0)
    .sort((a, b) => b.gapPkr - a.gapPkr)
    .slice(0, limit)
    .map((row) => ({
      symbol: row.symbol,
      name: row.name,
      buyShares: row.buyShares,
      gapPkr: row.gapPkr,
      currentPrice: row.currentPrice,
      schedule: row.schedule,
      reason: `${scheduleLabel(row.schedule)} · ${row.currentPct.toFixed(1)}% vs ${row.targetPct.toFixed(0)}% target`,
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
