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

export function formatAsOf(iso: string): string {
  if (!iso) return ''
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso.trim())
  const date = dateOnly ? new Date(`${iso.trim()}T12:00:00+05:00`) : new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `As of ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Karachi' })}`
}

export function holdingAsOf(priceDate?: string, priceUpdatedAt?: string): string {
  return formatAsOf((priceDate || '').trim() || (priceUpdatedAt || '').trim())
}

export function formatSyncedAt(iso: string): string {
  if (!iso) return 'Not synced yet'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Not synced yet'
  const day = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Karachi',
  })
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Karachi',
  })
  return `Prices synced: ${day} · ${time} PKT`
}

function pktDateParts(date: Date): { year: number; month: number; day: number; weekday: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).formatToParts(date)
  const read = (type: string) => parts.find((part) => part.type === type)?.value || ''
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  return {
    year: Number(read('year')),
    month: Number(read('month')),
    day: Number(read('day')),
    weekday: weekdayMap[read('weekday')] ?? 0,
  }
}

function shiftPktDays(parts: { year: number; month: number; day: number }, days: number) {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

export function isPriceStale(iso: string, now = new Date()): boolean {
  if (!iso) return false
  const synced = new Date(iso)
  if (Number.isNaN(synced.getTime())) return false
  const today = pktDateParts(now)
  let cursor = { year: today.year, month: today.month, day: today.day }
  let weekday = today.weekday
  let remaining = 1
  while (remaining > 0) {
    cursor = shiftPktDays(cursor, -1)
    weekday = (weekday + 6) % 7
    if (weekday !== 0 && weekday !== 6) remaining -= 1
  }
  const syncedParts = pktDateParts(synced)
  const syncedKey = syncedParts.year * 10000 + syncedParts.month * 100 + syncedParts.day
  const cutoffKey = cursor.year * 10000 + cursor.month * 100 + cursor.day
  return syncedKey < cutoffKey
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
