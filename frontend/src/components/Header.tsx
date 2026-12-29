import { LogOut, PencilLine, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react'
import { formatSyncedAt, isPriceStale } from '../lib/format'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { ThemeToggle } from './ThemeToggle'

interface HeaderProps {
  status: string
  fetching: boolean
  saving: boolean
  mockMode: boolean
  onFetchRates: () => void
  onQuickUpdatePrices: () => void
  onAddTrade: () => void
  onAddDividend: () => void
  onPreviewLogin?: () => void
  onLogout?: () => void
  onResetData?: () => void
  hasPortfolioData: boolean
  pricesLastSynced: string
}

export function Header({
  status,
  fetching,
  saving,
  mockMode,
  onFetchRates,
  onQuickUpdatePrices,
  onAddTrade,
  onAddDividend,
  onPreviewLogin,
  onLogout,
  onResetData,
  hasPortfolioData,
  pricesLastSynced,
}: HeaderProps) {
  const stale = isPriceStale(pricesLastSynced)
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-canvas/80 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
              KTrade Classic · {mockMode ? 'Local demo' : 'Live Sheets'}
            </p>
            <h1 className="text-[26px] font-bold tracking-[-0.02em] text-fg sm:text-[30px]">
              PSX SIP Tracker
            </h1>
            <p className="text-sm text-fg-muted">
              {mockMode
                ? 'Mock portfolio is loaded. Google Sheets stays disconnected until you review this UI.'
                : 'Live Apps Script is connected. Dashboard actions write through to Google Sheets.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <div className="text-end">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Rates</p>
              <p className="text-sm text-fg">{status}</p>
              <div className="mt-1 flex flex-wrap justify-end gap-1">
                <Badge tone="neutral">{formatSyncedAt(pricesLastSynced)}</Badge>
                {stale ? <Badge tone="warning">Price older than 1 business day</Badge> : null}
              </div>
            </div>
            <ThemeToggle />
            <Button
              variant="secondary"
              size="sm"
              onClick={onQuickUpdatePrices}
              disabled={saving || fetching}
              aria-label="Quick update prices"
              title="Quick update prices"
            >
              <PencilLine size={16} strokeWidth={1.75} />
            </Button>
            <Button onClick={onFetchRates} disabled={fetching} aria-busy={fetching}>
              <RefreshCw size={16} strokeWidth={1.75} className={fetching ? 'animate-spin' : ''} />
              Fetch Latest Rates
            </Button>
            {!mockMode && onLogout ? (
              <Button variant="secondary" onClick={onLogout}>
                <LogOut size={16} strokeWidth={1.75} />
                Logout
              </Button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onAddTrade} disabled={saving || fetching}>
            <Plus size={16} strokeWidth={1.75} />
            Add Trade
          </Button>
          <Button variant="secondary" size="sm" onClick={onAddDividend} disabled={saving || fetching}>
            <Wallet size={16} strokeWidth={1.75} />
            Add Dividend
          </Button>
          {mockMode && onPreviewLogin ? (
            <Button variant="ghost" size="sm" onClick={onPreviewLogin}>
              Preview login
            </Button>
          ) : null}
          {hasPortfolioData && onResetData ? (
            <Button variant="danger" size="sm" onClick={onResetData} disabled={saving} aria-busy={saving}>
              {saving ? <RefreshCw size={16} strokeWidth={1.75} className="animate-spin" /> : <Trash2 size={16} strokeWidth={1.75} />}
              Reset Data
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  )
}
