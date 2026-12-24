import { RefreshCw } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { HoldingRow } from '../types'
import { Modal } from './Modal'
import { Button } from './ui/Button'

export interface DividendDraft {
  id?: string
  symbol: string
  amount: number
  date?: string
  notes?: string
}

interface AddDividendModalProps {
  open: boolean
  holdings: HoldingRow[]
  draft?: DividendDraft | null
  busy: boolean
  onClose: () => void
  onSubmit: (input: { id?: string; symbol: string; net_amount_pkr: number; date: string; notes: string }) => Promise<void>
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function AddDividendModal({ open, holdings, draft, busy, onClose, onSubmit }: AddDividendModalProps) {
  const editing = Boolean(draft?.id)
  const [symbol, setSymbol] = useState(holdings[0]?.symbol ?? '')
  const [amount, setAmount] = useState(0)
  const [date, setDate] = useState(todayIso())
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setSymbol(draft?.symbol || holdings[0]?.symbol || '')
    setAmount(draft?.amount || 0)
    setDate(draft?.date || todayIso())
    setNotes(draft?.notes || '')
    setError(null)
  }, [open, holdings, draft])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSubmit({
        id: draft?.id,
        symbol: symbol.trim().toUpperCase(),
        net_amount_pkr: amount,
        date,
        notes,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save dividend.')
    }
  }

  return (
    <Modal open={open} title={editing ? 'Edit Dividend' : 'Add Dividend'} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Symbol</span>
          {holdings.length > 0 ? (
            <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring">
              {holdings.map((row) => (
                <option key={row.symbol} value={row.symbol}>{row.symbol}</option>
              ))}
            </select>
          ) : (
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring"
              required
            />
          )}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Net amount (PKR)</span>
          <input type="number" min={0.01} step={0.01} value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} className="tabular h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Notes</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring" />
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy ? <RefreshCw size={14} strokeWidth={1.75} className="animate-spin" /> : null}
            {busy ? 'Saving…' : editing ? 'Update dividend' : 'Save dividend'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
