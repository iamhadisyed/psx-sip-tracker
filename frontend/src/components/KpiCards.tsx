import { formatPkr } from '../lib/format'

interface KpiCardsProps {
  totalInvested: number
  marketValue: number
  unrealizedPnl: number
  dividendsReceived: number
}

export function KpiCards({ totalInvested, marketValue, unrealizedPnl, dividendsReceived }: KpiCardsProps) {
  const pnlPositive = unrealizedPnl >= 0
  const cards = [
    { label: 'Total Invested', value: formatPkr(totalInvested), hint: 'Buys including KTrade fees + SST' },
    { label: 'Market Value', value: formatPkr(marketValue), hint: 'Shares × current price' },
    {
      label: 'Unrealized P&L',
      value: formatPkr(unrealizedPnl),
      hint: pnlPositive ? 'Market value above cost' : 'Market value below cost',
      tone: pnlPositive ? 'text-success' : 'text-danger',
    },
    { label: 'Dividends Received', value: formatPkr(dividendsReceived), hint: 'Cash credited on holdings' },
  ]

  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <article key={card.label} className="rounded-lg border border-border bg-surface p-5 shadow-highlight">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">{card.label}</p>
          <p className={`tabular mt-2 text-[28px] font-bold leading-none ${card.tone ?? 'text-fg'}`}>{card.value}</p>
          <p className="mt-2 text-sm text-fg-muted">{card.hint}</p>
        </article>
      ))}
    </section>
  )
}
