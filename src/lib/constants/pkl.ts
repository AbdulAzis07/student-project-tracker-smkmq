import type { ProgressReviewStatus } from '@/types/database.types'

export const PKL_EVIDENCE_BUCKET = 'pkl-evidence'

export const PKL_REVIEW_STATUS_META: Record<
  ProgressReviewStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Menunggu Verifikasi',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Terverifikasi Guru',
    badgeClass: 'bg-[#eaf8ef] text-[#145e30] border-[#23a455]/30',
  },
  revision_requested: {
    label: 'Perlu Revisi',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
}

export const PKL_DURATION_PRESETS = [
  { label: '2 jam', hours: 2, minutes: 0 },
  { label: '4 jam', hours: 4, minutes: 0 },
  { label: '6 jam', hours: 6, minutes: 0 },
  { label: '8 jam', hours: 8, minutes: 0 },
] as const

export function formatDurationMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '0 menit'
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} menit`
  if (minutes === 0) return `${hours} jam`
  return `${hours} jam ${minutes} menit`
}

export function formatDurationCompact(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '0j'
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes}m`
  if (minutes === 0) return `${hours}j`
  return `${hours}j ${minutes}m`
}
