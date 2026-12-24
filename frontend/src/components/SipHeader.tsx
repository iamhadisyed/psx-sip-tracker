import { RefreshCw } from 'lucide-react'
import { formatPkr } from '../lib/format'

interface SipHeaderProps {
  monthlySip: number
  installments: number
  saving?: boolean
  onMonthlySipChange: (value: number) => void
}

export function SipHeader({ monthlySip, installments, saving = false, onMonthlySipChange }: SipHeaderProps) {
  const divisor = installments > 0 ? installments : 2
  const installment = monthlySip / divisor

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-highlight">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">Monthly SIP</p>
          <h2 className="mt-1 text-[22px] font-semibold text-fg">
            {divisor === 1 ? '1 installment' : `${divisor} installments`} each month
          </h2>
          <p className="mt-1 max-w-xl text-sm text-fg-muted">
            Edit the monthly budget. Each installment is the monthly amount divided by {divisor}.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
              Monthly amount
              {saving ? <RefreshCw size={12} strokeWidth={1.75} className="animate-spin text-accent" /> : null}
            </span>
            <div className="flex h-11 items-center rounded-sm border border-border-strong bg-raised px-3 focus-within:shadow-ring">
              <span className="me-2 text-sm text-fg-muted">PKR</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={Number.isFinite(monthlySip) ? monthlySip : 0}
                onChange={(event) => onMonthlySipChange(Number(event.target.value))}
                className="tabular w-36 bg-transparent text-end text-fg outline-none"
                aria-label="Monthly SIP amount in PKR"
              />
            </div>
          </label>
          <div className="rounded-md border border-border bg-raised px-4 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
              ÷ {divisor} installment
            </p>
            <p className="tabular text-lg font-bold text-fg">{formatPkr(installment)}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
