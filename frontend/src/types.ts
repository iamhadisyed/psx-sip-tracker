export type ScheduleFrequency = 'DAILY' | '7_DAYS' | '15_DAYS' | 'MONTHLY'
export type InstrumentType = 'Stock' | 'ETF'
export type Signal = 'BUY' | 'HOLD' | 'TRIM'

export interface Trade {
  id: string
  symbol: string
  date: string
  qty: number
  price: number
  commission: number
  sst: number
  totalCost: number
  tradeType?: 'BUY' | 'SELL'
  notes?: string
}

export interface Instrument {
  symbol: string
  name: string
  type: InstrumentType
  category: string
  targetPct: number
  currentPrice: number
  schedule: ScheduleFrequency
}

export interface Dividend {
  id: string
  symbol: string
  date: string
  amountPerShare: number
  shares: number
  total: number
  notes?: string
}

export interface HoldingRow {
  symbol: string
  name: string
  type: InstrumentType
  category: string
  shares: number
  avgPrice: number
  lastBuyRate: number
  lastBuyDate: string
  lastBuyDiffPct: number
  currentPrice: number
  marketValue: number
  invested: number
  targetPct: number
  currentPct: number
  gapPkr: number
  buyShares: number
  signal: Signal
  schedule: ScheduleFrequency
  unrealizedPnl: number
}

export interface PortfolioSnapshot {
  holdings: HoldingRow[]
  trades: Trade[]
  dividends: Dividend[]
  totalInvested: number
  marketValue: number
  unrealizedPnl: number
  dividendsReceived: number
}

export interface BuySignal {
  symbol: string
  name: string
  buyShares: number
  gapPkr: number
  currentPrice: number
  schedule: ScheduleFrequency
  reason: string
}
