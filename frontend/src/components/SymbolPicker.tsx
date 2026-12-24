import { useMemo, useState } from 'react'
import { catalogType, normalizeTicker, psxCatalog, type PsxCatalogEntry } from '../data/psxCatalog'
import type { HoldingRow } from '../types'

export interface SymbolChoice {
  symbol: string
  name: string
  sector: string
}

interface SymbolPickerProps {
  holdings: HoldingRow[]
  value: string
  name: string
  sector: string
  onChange: (choice: SymbolChoice) => void
}

function mergeOptions(holdings: HoldingRow[]): PsxCatalogEntry[] {
  const map = new Map<string, PsxCatalogEntry>()
  for (const row of psxCatalog) map.set(row.symbol, row)
  for (const holding of holdings) {
    if (!map.has(holding.symbol)) {
      map.set(holding.symbol, {
        symbol: holding.symbol,
        name: holding.name,
        sector: holding.category,
        board: 'Main',
      })
    }
  }
  return [...map.values()].sort((a, b) => a.symbol.localeCompare(b.symbol))
}

export function SymbolPicker({ holdings, value, name, sector, onChange }: SymbolPickerProps) {
  const [query, setQuery] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const display = query ?? value
  const options = useMemo(() => mergeOptions(holdings), [holdings])
  const ticker = normalizeTicker(display)
  const needle = display.trim().toLowerCase()
  const filtered = options.filter((row) => {
    const haystack = `${row.symbol} ${row.name} ${row.sector}`.toLowerCase()
    return !needle || haystack.includes(needle)
  }).slice(0, 25)
  const exact = options.find((row) => row.symbol === ticker)
  const showCustom = ticker.length > 0 && !exact

  function choose(entry: PsxCatalogEntry) {
    setQuery(entry.symbol)
    setOpen(false)
    onChange({ symbol: entry.symbol, name: entry.name, sector: entry.sector })
  }

  function chooseCustom() {
    setQuery(ticker)
    setOpen(false)
    onChange({
      symbol: ticker,
      name: ticker,
      sector: 'Uncategorized',
    })
  }

  return (
    <div className="relative">
      <input
        value={display}
        onChange={(event) => {
          const next = event.target.value
          setQuery(next)
          setOpen(true)
          const normalized = normalizeTicker(next)
          const match = options.find((row) => row.symbol === normalized)
          if (match && normalized === next.trim().toUpperCase()) {
            onChange({ symbol: match.symbol, name: match.name, sector: match.sector })
          } else {
            onChange({
              symbol: normalized,
              name: normalized,
              sector: 'Uncategorized',
            })
          }
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search ticker or company"
        className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring"
        autoComplete="off"
        required
      />
      {open ? (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-border bg-overlay shadow-float">
          {filtered.map((row) => (
            <li key={row.symbol}>
              <button
                type="button"
                className="flex w-full flex-col items-start px-3 py-2 text-start hover:bg-raised"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(row)}
              >
                <span className="flex items-center gap-2 font-semibold text-fg">
                  {row.symbol}
                  {row.board === 'GEM' ? (
                    <span className="rounded-sm border border-border-strong px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
                      GEM
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-fg-muted">{row.name} · {row.sector}</span>
              </button>
            </li>
          ))}
          {showCustom ? (
            <li>
              <button
                type="button"
                className="w-full px-3 py-2 text-start text-sm font-semibold text-accent hover:bg-raised"
                onMouseDown={(event) => event.preventDefault()}
                onClick={chooseCustom}
              >
                Use custom ticker "{ticker}"
              </button>
            </li>
          ) : null}
          {filtered.length === 0 && !showCustom ? (
            <li className="px-3 py-2 text-sm text-fg-muted">No matching companies.</li>
          ) : null}
        </ul>
      ) : null}
      {showCustom ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input
            value={name}
            onChange={(event) => onChange({ symbol: ticker || value, name: event.target.value, sector })}
            placeholder="Company name"
            className="h-10 w-full rounded-sm border border-border-strong bg-raised px-3 text-sm text-fg outline-none focus:shadow-ring"
          />
          <input
            value={sector}
            onChange={(event) => onChange({ symbol: ticker || value, name, sector: event.target.value })}
            placeholder="Sector"
            className="h-10 w-full rounded-sm border border-border-strong bg-raised px-3 text-sm text-fg outline-none focus:shadow-ring"
          />
        </div>
      ) : null}
      <p className="mt-1 text-xs text-fg-muted">
        {value ? `${value}${name ? ` · ${name}` : ''}${sector ? ` · ${sector}` : ''}` : 'Pick a catalog ticker or add a custom one.'}
        {sector ? ` · ${catalogType(sector)}` : ''}
      </p>
    </div>
  )
}
