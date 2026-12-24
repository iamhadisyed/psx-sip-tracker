const pkr = new Intl.NumberFormat('en-PK', {
  maximumFractionDigits: 0,
})

const pkrPrecise = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const qtyFmt = new Intl.NumberFormat('en-PK', {
  maximumFractionDigits: 0,
})

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0
}

export function formatPkr(value: number, precise = false): string {
  const safe = finite(value)
  const n = precise ? pkrPrecise.format(safe) : pkr.format(Math.round(safe))
  return `PKR ${n}`
}

export function formatNumber(value: number, digits = 2): string {
  return finite(value).toLocaleString('en-PK', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function formatQty(value: number): string {
  return qtyFmt.format(finite(value))
}

export function formatPct(value: number, digits = 1): string {
  const safe = finite(value)
  const sign = safe > 0 ? '+' : ''
  return `${sign}${safe.toFixed(digits)}%`
}

export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function scheduleLabel(freq: string): string {
  switch (freq) {
    case 'DAILY':
      return 'Daily'
    case '7_DAYS':
      return 'Every 7 days'
    case '15_DAYS':
      return 'Every 15 days'
    case 'MONTHLY':
      return 'Monthly'
    default:
      return freq
  }
}
