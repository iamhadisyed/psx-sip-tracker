import { RefreshCw } from 'lucide-react'
import { formatNumber, formatPct, formatPkr, formatQty, holdingAsOf } from '../lib/format'
import { rebalanceBadges, signalReason } from '../lib/portfolio'
import type { HoldingRow, RebalanceBadge, TechSignal } from '../types'
import { Badge } from './ui/Badge'

interface HoldingsTableProps {
  holdings: HoldingRow[]
  selectedSymbol: string | null
  loadingSymbol?: string | null
  onSelect: (symbol: string) => void
}

function badgeTone(badge: RebalanceBadge): 'success' | 'warning' | 'neutral' | 'accent' | 'teal' {
  if (badge === 'BUY NOW') return 'success'
  if (badge === 'UNDERWEIGHT') return 'accent'
  if (badge === 'BELOW AVG') return 'teal'
  if (badge === 'OVERWEIGHT') return 'warning'
  return 'neutral'
}

function techTone(signal: TechSignal): 'success' | 'warning' | 'neutral' | 'accent' | 'teal' {
  if (signal === 'Oversold') return 'teal'
  if (signal === 'Dip') return 'accent'
  if (signal === 'Overbought') return 'warning'
  return 'neutral'
}

function techTooltip(row: HoldingRow): string {
  const rsi = row.rsi14 != null ? row.rsi14.toFixed(1) : '—'
  const ma = row.ma50 != null ? row.ma50.toFixed(2) : '—'
  return `RSI: ${rsi} · MA50: ${ma}`
}

export function HoldingsTable({ holdings, selectedSymbol, loadingSymbol = null, onSelect }: HoldingsTableProps) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-highlight">
      <div className="flex flex-col gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[17px] font-semibold text-fg">Holdings & Rebalancing</h2>
          <p className="text-sm text-fg-muted">Click a row to open buying history and the SIP schedule.</p>
          <p className="text-xs text-fg-muted">Signals use recent PSX daily closes (RSI-14 and MA50) plus your target allocation rules.</p>
        </div>
        <p className="text-sm text-fg-muted">{holdings.length} names</p>
      </div>
      {holdings.length === 0 ? (
        <p className="px-5 py-8 text-sm text-fg-muted">No holdings yet — click Log Buy to add your first trade</p>
      ) : (
      <div className="overflow-x-auto">
        <table className="min-w-[1560px] w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-start">
              {[
                'Stock',
                'Type',
                'Category',
                'Shares',
                'Avg Price',
                'Last Buy Rate',
                'Current Price',
                'Total Invested (incl. fee)',
                'Avg Cost / Share (incl. fee)',
                'Market Value',
                'Target %',
                'Current %',
                'Gap (PKR)',
                'Buy Shares',
                'Signal',
              ].map((label) => (
                <th
                  key={label}
                  className={`px-3 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-subtle ${
                    ['Shares', 'Avg Price', 'Last Buy Rate', 'Current Price', 'Total Invested (incl. fee)', 'Avg Cost / Share (incl. fee)', 'Market Value', 'Target %', 'Current %', 'Gap (PKR)', 'Buy Shares'].includes(label)
                      ? 'text-end'
                      : 'text-start'
                  }`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {holdings.map((row) => {
              const selected = selectedSymbol === row.symbol
              const loading = loadingSymbol === row.symbol
              const diffUp = row.lastBuyDiffPct >= 0
              const badges = rebalanceBadges(row)
              const reason = signalReason(row)
              const asOf = holdingAsOf(row.priceDate, row.priceUpdatedAt)
              const avgCost = row.avgCostInclFee ?? (row.shares > 0 ? row.invested / row.shares : 0)
              return (
                <tr
                  key={row.symbol}
                  tabIndex={0}
                  onClick={() => onSelect(row.symbol)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelect(row.symbol)
                    }
                  }}
                  className={`h-14 cursor-pointer border-b border-border transition-colors duration-150 hover:bg-raised/60 focus-visible:outline-none focus-visible:shadow-ring ${
                    selected ? 'bg-accent-soft' : ''
                  }`}
                >
                  <td className="px-3 py-2">
                    <p className="flex items-center gap-2 font-semibold text-fg">
                      {row.symbol}
                      {loading ? <RefreshCw size={12} strokeWidth={1.75} className="animate-spin text-accent" /> : null}
                    </p>
                    <p className="max-w-[180px] truncate text-xs text-fg-muted">{row.name}</p>
                  </td>
                  <td className="px-3 py-2 text-fg">{row.type}</td>
                  <td className="px-3 py-2 text-fg-muted">{row.category}</td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatQty(row.shares)}</td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatNumber(row.avgPrice)}</td>
                  <td className="px-3 py-2 text-end">
                    <div className="flex flex-col items-end gap-1">
                      <span className="tabular text-fg">{formatNumber(row.lastBuyRate)}</span>
                      <Badge tone={diffUp ? 'success' : 'danger'}>{formatPct(row.lastBuyDiffPct)}</Badge>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-end" title={asOf || undefined}>
                    <div className="flex flex-col items-end">
                      <span className="tabular text-fg">{formatNumber(row.currentPrice)}</span>
                      {asOf ? <span className="text-[11px] text-fg-muted">{asOf}</span> : null}
                    </div>
                  </td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatPkr(row.invested, true)}</td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatPkr(avgCost, true)}</td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatPkr(row.marketValue)}</td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatNumber(row.targetPct, 1)}</td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatNumber(row.currentPct, 1)}</td>
                  <td className={`tabular px-3 py-2 text-end ${row.gapPkr >= 0 ? 'text-success' : 'text-danger'}`}>
                    {formatPkr(row.gapPkr)}
                  </td>
                  <td className="tabular px-3 py-2 text-end text-fg">{formatQty(row.buyShares)}</td>
                  <td className="px-3 py-2" title={reason}>
                    <div className="flex flex-wrap gap-1">
                      {badges.map((badge) => (
                        <span key={badge} title={reason}>
                          <Badge tone={badgeTone(badge)}>{badge}</Badge>
                        </span>
                      ))}
                      {row.techSignal ? (
                        <span title={`${reason} · ${techTooltip(row)}`}>
                          <Badge tone={techTone(row.techSignal)}>{row.techSignal}</Badge>
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 max-w-[240px] text-[11px] text-fg-muted">{reason}</p>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      )}
    </section>
  )
}
