import { PencilLine, Plus, RefreshCw, Wallet } from 'lucide-react'
import { Button } from './ui/Button'
import { ThemeToggle } from './ThemeToggle'

interface HeaderProps {
  status: string
  fetching: boolean
  mockMode: boolean
  onFetchRates: () => void
  onQuickUpdatePrices: () => void
  onAddTrade: () => void
  onAddDividend: () => void
  onPreviewLogin?: () => void
  onLogout?: () => void
}

export function Header({
  status,
  fetching,
  mockMode,
  onFetchRates,
  onQuickUpdatePrices,
  onAddTrade,
  onAddDividend,
  onPreviewLogin,
  onLogout,
}: HeaderProps) {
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
            </div>
            <ThemeToggle />
            <Button
              variant="secondary"
              size="sm"
              onClick={onQuickUpdatePrices}
              aria-label="Quick update prices"
              title="Quick update prices"
            >
              <PencilLine size={16} strokeWidth={1.75} />
            </Button>
            <Button onClick={onFetchRates} disabled={fetching} aria-busy={fetching}>
              <RefreshCw size={16} strokeWidth={1.75} className={fetching ? 'animate-spin' : ''} />
              Fetch Latest Rates
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onAddTrade}>
            <Plus size={16} strokeWidth={1.75} />
            Add Trade
          </Button>
          <Button variant="secondary" size="sm" onClick={onAddDividend}>
            <Wallet size={16} strokeWidth={1.75} />
            Add Dividend
          </Button>
          {mockMode && onPreviewLogin ? (
            <Button variant="ghost" size="sm" onClick={onPreviewLogin}>
              Preview login
            </Button>
          ) : null}
          {!mockMode && onLogout ? (
            <Button variant="ghost" size="sm" onClick={onLogout}>
              Sign out
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  )
}
