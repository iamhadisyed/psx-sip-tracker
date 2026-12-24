import { X } from 'lucide-react'
import { formatDate, formatNumber, formatPkr, formatQty, scheduleLabel } from '../lib/format'
import type { HoldingRow, Trade } from '../types'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'

interface StockDrawerProps {
  holding: HoldingRow | null
  trades: Trade[]
  onClose: () => void
}

export function StockDrawer({ holding, trades, onClose }: StockDrawerProps) {
  const open = holding !== null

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
                  <Badge tone={holding.signal === 'BUY' ? 'success' : holding.signal === 'TRIM' ? 'warning' : 'neutral'}>
                    {holding.signal}
                  </Badge>
                </div>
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
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Avg Price</p>
                <p className="tabular font-semibold text-fg">{formatNumber(holding.avgPrice)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Last Buy</p>
                <p className="tabular font-semibold text-fg">{formatNumber(holding.lastBuyRate)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Current</p>
                <p className="tabular font-semibold text-fg">{formatNumber(holding.currentPrice)}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <h3 className="mb-3 text-[17px] font-semibold text-fg">Buying history</h3>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {['Date', 'Qty', 'Price', 'Commission', 'SST', 'Total cost'].map((label) => (
                        <th
                          key={label}
                          className={`px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-subtle ${
                            label === 'Date' ? 'text-start' : 'text-end'
                          }`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((trade) => (
                      <tr key={trade.id} className="h-12 border-b border-border last:border-0">
                        <td className="px-3 py-2 text-fg">{formatDate(trade.date)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end text-fg">{formatQty(trade.qty)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end text-fg">{formatNumber(trade.price)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end text-fg">{formatPkr(trade.commission, true)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end text-fg">{formatPkr(trade.sst, true)}</td>
                        <td className="tabular whitespace-nowrap px-3 py-2 text-end font-semibold text-fg">{formatPkr(trade.totalCost, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-sm text-fg-muted">
                Schedule: {scheduleLabel(holding.schedule)}. Last fill {holding.lastBuyDate ? formatDate(holding.lastBuyDate) : '—'}.
                KTrade Classic fees use PKR 0.03/share at or below PKR 20, otherwise 0.15% of traded value, plus 15% SST.
              </p>
            </div>
          </>
        ) : null}
      </aside>
    </>
  )
}
