import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ktradeFees } from '../lib/fees'
import { formatPkr } from '../lib/format'
import type { HoldingRow } from '../types'
import { Modal } from './Modal'
import { Button } from './ui/Button'

export interface TradeDraft {
  symbol: string
  quantity: number
  price: number
}

interface AddTradeModalProps {
  open: boolean
  holdings: HoldingRow[]
  draft?: TradeDraft | null
  busy: boolean
  onClose: () => void
  onSubmit: (input: {
    symbol: string
    quantity: number
    price_pkr: number
    trade_type: 'BUY' | 'SELL'
    date: string
    notes: string
  }) => Promise<void>
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function AddTradeModal({ open, holdings, draft, busy, onClose, onSubmit }: AddTradeModalProps) {
  const [symbol, setSymbol] = useState(holdings[0]?.symbol ?? '')
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY')
  const [quantity, setQuantity] = useState(0)
  const [price, setPrice] = useState(0)
  const [date, setDate] = useState(todayIso())
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const nextSymbol = draft?.symbol || holdings[0]?.symbol || ''
    const holding = holdings.find((row) => row.symbol === nextSymbol)
    setSymbol(nextSymbol)
    setTradeType('BUY')
    setQuantity(draft?.quantity || holding?.buyShares || 0)
    setPrice(draft?.price || holding?.currentPrice || 0)
    setDate(todayIso())
    setNotes('')
    setError(null)
  }, [open, draft, holdings])

  const fees = useMemo(() => ktradeFees(quantity || 0, price || 0), [quantity, price])
  const gross = (quantity || 0) * (price || 0)
  const totalCost = tradeType === 'SELL' ? gross - fees.totalFee : gross + fees.totalFee

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSubmit({
        symbol,
        quantity,
        price_pkr: price,
        trade_type: tradeType,
        date,
        notes,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save trade.')
    }
  }

  return (
    <Modal open={open} title="Add Trade" onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Symbol</span>
            <select
              value={symbol}
              onChange={(e) => {
                const next = e.target.value
                const holding = holdings.find((row) => row.symbol === next)
                setSymbol(next)
                if (holding) setPrice(holding.currentPrice)
              }}
              className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring"
            >
              {holdings.map((row) => (
                <option key={row.symbol} value={row.symbol}>{row.symbol}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Type</span>
            <select value={tradeType} onChange={(e) => setTradeType(e.target.value as 'BUY' | 'SELL')} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring">
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Quantity</span>
            <input type="number" min={1} step={1} value={quantity || ''} onChange={(e) => setQuantity(Number(e.target.value))} className="tabular h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" required />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Price (PKR)</span>
            <input type="number" min={0.01} step={0.01} value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} className="tabular h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" required />
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Notes</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" />
        </label>
        <div className="rounded-md border border-border bg-raised p-3 text-sm">
          <p className="text-fg-muted">KTrade Classic fee preview</p>
          <p className="tabular mt-1 text-fg">Commission {formatPkr(fees.commission, true)}</p>
          <p className="tabular text-fg">SST {formatPkr(fees.sst, true)}</p>
          <p className="tabular font-semibold text-fg">
            Total {tradeType === 'SELL' ? 'proceeds' : 'cost'} {formatPkr(totalCost, true)}
          </p>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save trade'}</Button>
        </div>
      </form>
    </Modal>
  )
}
