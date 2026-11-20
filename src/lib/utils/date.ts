const WIB_TIME_ZONE = 'Asia/Jakarta'

/**
 * Format tanggal dan jam secara seragam dalam zona waktu WIB (Asia/Jakarta),
 * baik saat dirender di Server Component (UTC di Vercel) maupun Client Component.
 */
export function formatDateTimeWIB(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  if (Number.isNaN(date.getTime())) return '-'

  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)

  return `${formatted} WIB`
}

/**
 * Format tanggal saja (tanpa jam) dalam zona waktu WIB (Asia/Jakarta).
 */
export function formatDateWIB(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  if (Number.isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Menghasilkan kunci tanggal YYYY-MM-DD sesuai kalender WIB (Asia/Jakarta)
 * untuk kebutuhan filter rentang tanggal yang konsisten.
 */
export function toWIBDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  if (Number.isNaN(date.getTime())) return ''

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  const day = parts.find((p) => p.type === 'day')?.value ?? ''

  return `${year}-${month}-${day}`
}
