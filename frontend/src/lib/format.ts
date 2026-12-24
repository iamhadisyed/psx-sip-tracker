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

export function formatPkr(value: number, precise = false): string {
  const n = precise ? pkrPrecise.format(value) : pkr.format(Math.round(value))
  return `PKR ${n}`
}

export function formatNumber(value: number, digits = 2): string {
  return value.toLocaleString('en-PK', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function formatQty(value: number): string {
  return qtyFmt.format(value)
}

export function formatPct(value: number, digits = 1): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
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
