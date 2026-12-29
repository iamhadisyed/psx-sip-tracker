import { RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { catalogType, normalizeTicker, psxCatalogBySymbol } from '../data/psxCatalog'
import { ktradeFees } from '../lib/fees'
import { formatNumber, formatPkr } from '../lib/format'
import type { HoldingRow } from '../types'
import { Modal } from './Modal'
import { SymbolPicker } from './SymbolPicker'
import { Button } from './ui/Button'

export interface TradeDraft {
  id?: string
  symbol: string
  quantity: number
  price: number
  date?: string
  tradeType?: 'BUY' | 'SELL'
  notes?: string
}

interface AddTradeModalProps {
  open: boolean
  holdings: HoldingRow[]
  draft?: TradeDraft | null
  busy: boolean
  onClose: () => void
  onSubmit: (input: {
    id?: string
    symbol: string
    name: string
    sector: string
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
  const editing = Boolean(draft?.id)
  const [symbol, setSymbol] = useState(holdings[0]?.symbol ?? '')
  const [name, setName] = useState('')
  const [sector, setSector] = useState('')
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY')
  const [quantity, setQuantity] = useState(0)
  const [price, setPrice] = useState(0)
  const [date, setDate] = useState(todayIso())
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const nextSymbol = normalizeTicker(draft?.symbol || holdings[0]?.symbol || '')
    const holding = holdings.find((row) => row.symbol === nextSymbol)
    const catalog = psxCatalogBySymbol.get(nextSymbol)
    setSymbol(nextSymbol)
    setName(holding?.name || catalog?.name || nextSymbol)
    setSector(holding?.category || catalog?.sector || '')
    setTradeType(draft?.tradeType || 'BUY')
    setQuantity(draft?.quantity || holding?.buyShares || 0)
    setPrice(draft?.price || holding?.currentPrice || 0)
    setDate(draft?.date || todayIso())
    setNotes(draft?.notes || '')
    setError(null)
  }, [open, draft, holdings])

  const fees = useMemo(() => ktradeFees(quantity || 0, price || 0), [quantity, price])
  const gross = (quantity || 0) * (price || 0)
  const totalCost = tradeType === 'SELL' ? gross - fees.totalFee : gross + fees.totalFee

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const ticker = normalizeTicker(symbol)
    if (!ticker) {
      setError('Enter a ticker symbol.')
      return
    }
    try {
      await onSubmit({
        id: draft?.id,
        symbol: ticker,
        name: name.trim() || ticker,
        sector: sector.trim() || 'Uncategorized',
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
    <Modal open={open} title={editing ? 'Edit Trade' : 'Add Trade'} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" required />
          </label>
          <div className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Symbol</span>
            <SymbolPicker
              key={`${open}-${draft?.id ?? 'new'}-${draft?.symbol ?? ''}`}
              holdings={holdings}
              value={symbol}
              name={name}
              sector={sector}
              onChange={(choice) => {
                setSymbol(choice.symbol)
                setName(choice.name)
                setSector(choice.sector)
                const holding = holdings.find((row) => row.symbol === choice.symbol)
                if (holding && !editing) setPrice(holding.currentPrice)
              }}
            />
            {sector ? <span className="sr-only">{catalogType(sector)}</span> : null}
          </div>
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
          <p className="tabular mt-1 text-fg">Qty × Price {formatNumber(quantity || 0, 0)} × {formatPkr(price || 0, true).replace('PKR ', '')} = {formatPkr(gross, true)}</p>
          <p className="tabular text-fg">Brokerage + SST {formatNumber(fees.commission)} + {formatNumber(fees.sst)} = {formatNumber(fees.totalFee)}</p>
          <p className="tabular font-semibold text-fg">
            Total {tradeType === 'SELL' ? 'proceeds' : 'cost'} {formatPkr(totalCost, true)}
          </p>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy ? <RefreshCw size={14} strokeWidth={1.75} className="animate-spin" /> : null}
            {busy ? 'Saving…' : editing ? 'Update trade' : 'Save trade'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
