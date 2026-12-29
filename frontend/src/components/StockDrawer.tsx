import { Pencil, RefreshCw, Trash2, X } from 'lucide-react'
import { formatDate, formatNumber, formatPkr, formatQty, holdingAsOf, scheduleLabel } from '../lib/format'
import { rebalanceBadges, signalReason } from '../lib/portfolio'
import type { Dividend, HoldingRow, Trade } from '../types'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'

interface StockDrawerProps {
  holding: HoldingRow | null
  trades: Trade[]
  dividends: Dividend[]
  onClose: () => void
  busy?: boolean
  loading?: boolean
  onEditTrade: (trade: Trade) => void
  onDeleteTrade: (trade: Trade) => void
  onEditDividend: (dividend: Dividend) => void
  onDeleteDividend: (dividend: Dividend) => void
}

export function StockDrawer({
  holding,
  trades,
  dividends,
  onClose,
  busy = false,
  loading = false,
  onEditTrade,
  onDeleteTrade,
  onEditDividend,
  onDeleteDividend,
}: StockDrawerProps) {
  const open = holding !== null
  const locked = busy || loading

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/45 transition-opacity duration-200 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={`fixed inset-y-0 end-0 z-50 flex w-full max-w-xl flex-col border-s border-border bg-overlay shadow-float transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        aria-hidden={!open}
        aria-label={holding ? `${holding.symbol} buying history` : 'Stock details'}
      >
        {holding ? (
          <>
            <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
                  {holding.type} · {holding.category}
                </p>
                <h2 className="text-[22px] font-semibold text-fg">
                  {holding.symbol}{' '}
                  <span className="text-base font-medium text-fg-muted">{holding.name}</span>
                </h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone="accent">{scheduleLabel(holding.schedule)}</Badge>
                  {rebalanceBadges(holding).map((badge) => (
                    <Badge key={badge} tone={badge === 'OVERWEIGHT' ? 'warning' : badge === 'BUY NOW' ? 'success' : 'neutral'}>
                      {badge}
                    </Badge>
                  ))}
                  {holding.techSignal ? <Badge tone="accent">{holding.techSignal}</Badge> : null}
                </div>
                <p className="mt-2 text-xs text-fg-muted">{signalReason(holding)}</p>
                {holdingAsOf(holding.priceDate, holding.priceUpdatedAt) ? (
                  <p className="mt-1 text-xs text-fg-muted" title={holding.priceDate || holding.priceUpdatedAt}>
                    {holdingAsOf(holding.priceDate, holding.priceUpdatedAt)}
                  </p>
                ) : null}
              </div>
              <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close stock details">
                <X size={18} strokeWidth={1.75} />
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-border px-5 py-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Shares</p>
                <p className="tabular font-semibold text-fg">{formatQty(holding.shares)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Avg Cost / Share (incl. fee)</p>
                <p className="tabular font-semibold text-fg">{formatPkr(holding.avgCostInclFee ?? (holding.shares > 0 ? holding.invested / holding.shares : 0), true)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Last Buy</p>
                <p className="tabular font-semibold text-fg">{formatNumber(holding.lastBuyRate)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Current</p>
                <p className="tabular font-semibold text-fg">{formatNumber(holding.currentPrice)}</p>
                {holdingAsOf(holding.priceDate, holding.priceUpdatedAt) ? (
                  <p className="text-[11px] text-fg-muted">{holdingAsOf(holding.priceDate, holding.priceUpdatedAt)}</p>
                ) : null}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {loading || busy ? (
                <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center">
                  <RefreshCw size={24} strokeWidth={1.75} className="animate-spin text-accent" />
                  <p className="text-sm text-fg-muted">
                    {loading ? 'Loading trades & dividends...' : 'Saving changes...'}
                  </p>
                </div>
              ) : (
              <>
              <h3 className="mb-3 text-[17px] font-semibold text-fg">Buying history</h3>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {['Date', 'Qty × Price', 'Brokerage + SST', 'Total Cost', ''].map((label) => (
                        <th
                          key={label || 'actions'}
                          className={`px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-subtle ${
                            label === 'Date' || label === '' ? 'text-start' : 'text-end'
                          }`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {trades.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-sm text-fg-muted">No trades for this symbol.</td>
                      </tr>
                    ) : trades.map((trade) => {
                      const gross = trade.qty * trade.price
                      const feeTotal = trade.commission + trade.sst
                      return (
                      <tr key={trade.id} className="border-b border-border last:border-0">
                        <td className="px-3 py-2 text-fg">{formatDate(trade.date)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end text-fg">
                          {formatQty(trade.qty)} × {formatNumber(trade.price)} = {formatNumber(gross)}
                        </td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end text-fg">
                          {formatNumber(trade.commission)} + {formatNumber(trade.sst)} = {formatNumber(feeTotal)}
                        </td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end font-semibold text-fg">{formatPkr(trade.totalCost, true)}</td>
                        <td className="px-2 py-2">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" aria-label={`Edit trade ${trade.id}`} onClick={() => onEditTrade(trade)} disabled={locked}>
                              <Pencil size={14} strokeWidth={1.75} />
                            </Button>
                            <Button variant="ghost" size="sm" aria-label={`Delete trade ${trade.id}`} onClick={() => onDeleteTrade(trade)} disabled={locked}>
                              <Trash2 size={14} strokeWidth={1.75} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <h3 className="mb-3 mt-5 text-[17px] font-semibold text-fg">Dividends</h3>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {['Date', 'Net amount', ''].map((label) => (
                        <th
                          key={label || 'div-actions'}
                          className={`px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-subtle ${
                            label === 'Net amount' ? 'text-end' : 'text-start'
                          }`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dividends.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-sm text-fg-muted">No dividends for this symbol.</td>
                      </tr>
                    ) : dividends.map((dividend) => (
                      <tr key={dividend.id} className="h-12 border-b border-border last:border-0">
                        <td className="px-3 py-2 text-fg">{formatDate(dividend.date)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end font-semibold text-fg">{formatPkr(dividend.total, true)}</td>
                        <td className="px-2 py-2">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" aria-label={`Edit dividend ${dividend.id}`} onClick={() => onEditDividend(dividend)} disabled={locked}>
                              <Pencil size={14} strokeWidth={1.75} />
                            </Button>
                            <Button variant="ghost" size="sm" aria-label={`Delete dividend ${dividend.id}`} onClick={() => onDeleteDividend(dividend)} disabled={locked}>
                              <Trash2 size={14} strokeWidth={1.75} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mt-3 text-sm text-fg-muted">
                Schedule: {scheduleLabel(holding.schedule)}. Last fill {holding.lastBuyDate ? formatDate(holding.lastBuyDate) : '—'}.
                KTrade Classic fees use PKR 0.03/share at or below PKR 20, otherwise 0.15% of traded value, plus 15% SST.
              </p>
              </>
              )}
            </div>
          </>
        ) : null}
      </aside>
    </>
  )
}
