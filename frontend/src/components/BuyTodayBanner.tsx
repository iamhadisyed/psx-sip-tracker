import { BellRing, RefreshCw } from 'lucide-react'
import { formatPkr, formatQty, scheduleLabel } from '../lib/format'
import type { BuySignal, HoldingRow } from '../types'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'

interface BuyTodayBannerProps {
  signals: BuySignal[]
  nextBuy: HoldingRow | null
  emptyHoldings?: boolean
  busy?: boolean
  onLogBuy: (signal: BuySignal) => void
  onAddTrade?: () => void
}

export function BuyTodayBanner({
  signals,
  nextBuy,
  emptyHoldings = false,
  busy = false,
  onLogBuy,
  onAddTrade,
}: BuyTodayBannerProps) {
  if (emptyHoldings) {
    return (
      <section className="rounded-lg border border-border bg-surface p-5 shadow-highlight">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-soft text-accent">
              <BellRing size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold text-fg">Buy Today</h2>
              <p className="text-sm text-fg-muted">No holdings yet — click Log Buy to add your first trade</p>
            </div>
          </div>
          {onAddTrade ? (
            <Button size="sm" onClick={onAddTrade} disabled={busy}>
              {busy ? <RefreshCw size={14} strokeWidth={1.75} className="animate-spin" /> : null}
              Log Buy
            </Button>
          ) : null}
        </div>
      </section>
    )
  }

  const callout = nextBuy ? (
    <p className="text-sm text-fg">
      Next suggested buy: <span className="font-semibold">{nextBuy.symbol}</span>
      {' '}· {formatPkr(Math.max(nextBuy.gapPkr, 0))} gap to target
    </p>
  ) : (
    <p className="text-sm text-fg-muted">No underweight or overdue names need a buy on this book.</p>
  )

  if (signals.length === 0) {
    return (
      <section className="rounded-lg border border-border bg-surface p-5 shadow-highlight">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-success-soft text-success">
            <BellRing size={18} strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-[17px] font-semibold text-fg">Buy Today</h2>
            {callout}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-highlight">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-soft text-accent">
          <BellRing size={18} strokeWidth={1.75} />
        </div>
        <div>
          <h2 className="text-[17px] font-semibold text-fg">Buy Today</h2>
          {callout}
          <p className="mt-1 text-xs text-fg-muted">Signals use recent PSX daily closes (RSI-14 and MA50) plus your target allocation rules.</p>
        </div>
      </div>
      <ul className="grid gap-3 lg:grid-cols-3">
        {signals.map((signal) => (
          <li key={signal.symbol} className="flex flex-col gap-3 rounded-md border border-border bg-raised p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-fg">{signal.symbol}</p>
                <p className="text-sm text-fg-muted">{signal.name}</p>
              </div>
              <Badge tone="accent">{scheduleLabel(signal.schedule)}</Badge>
            </div>
            <p className="text-sm text-fg-muted">{signal.reason}</p>
            <div className="mt-auto flex items-end justify-between gap-3">
              <div>
                <p className="tabular text-sm font-semibold text-fg">
                  Buy {formatQty(signal.buyShares)} sh
                </p>
                <p className="tabular text-xs text-fg-muted">{formatPkr(signal.gapPkr)} gap</p>
              </div>
              <Button size="sm" onClick={() => onLogBuy(signal)} disabled={busy}>
                {busy ? <RefreshCw size={14} strokeWidth={1.75} className="animate-spin" /> : null}
                Log Buy
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
