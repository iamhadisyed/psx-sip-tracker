import { RefreshCw } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { HoldingRow } from '../types'
import { Modal } from './Modal'
import { Button } from './ui/Button'

interface UpdatePricesModalProps {
  open: boolean
  holdings: HoldingRow[]
  liveMode: boolean
  busy: boolean
  onClose: () => void
  onSubmit: (prices: Array<{ symbol: string; current_price: number }>, syncToken?: string) => Promise<void>
}

export function UpdatePricesModal({ open, holdings, liveMode, busy, onClose, onSubmit }: UpdatePricesModalProps) {
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [syncToken, setSyncToken] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const next: Record<string, string> = {}
    holdings.forEach((row) => {
      next[row.symbol] = String(row.currentPrice)
    })
    setPrices(next)
    setSyncToken('')
    setError(null)
  }, [open, holdings])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSubmit(
        holdings.map((row) => ({
          symbol: row.symbol,
          current_price: Number(prices[row.symbol]),
        })),
        liveMode ? syncToken : undefined,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update prices.')
    }
  }

  return (
    <Modal open={open} title="Quick Update Prices" onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <p className="text-sm text-fg-muted">
          Manual fallback when a live PSX refresh is unavailable. Saving writes the current price for each holding.
        </p>
        <div className="max-h-72 overflow-y-auto rounded-md border border-border">
          {holdings.map((row) => (
            <label key={row.symbol} className="flex items-center justify-between gap-3 border-b border-border px-3 py-2 last:border-0">
              <span className="font-semibold text-fg">{row.symbol}</span>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={prices[row.symbol] ?? ''}
                onChange={(e) => setPrices((current) => ({ ...current, [row.symbol]: e.target.value }))}
                className="tabular h-10 w-32 rounded-sm border border-border-strong bg-raised px-3 text-end text-fg outline-none focus:shadow-ring"
                required
              />
            </label>
          ))}
        </div>
        {liveMode ? (
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
              Sync token
            </span>
            <input
              type="password"
              value={syncToken}
              onChange={(e) => setSyncToken(e.target.value)}
              className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring"
              required
            />
            <span className="mt-1 block text-xs text-fg-muted">
              Live price writes use the Apps Script SYNC_TOKEN. It is not stored in source code.
            </span>
          </label>
        ) : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy ? <RefreshCw size={14} strokeWidth={1.75} className="animate-spin" /> : null}
            {busy ? 'Saving…' : 'Save prices'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
