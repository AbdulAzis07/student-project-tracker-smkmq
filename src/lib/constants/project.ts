import type {
  InvitationStatus,
  ProgressReviewStatus,
  ProjectApprovalStatus,
  ProjectType,
  ProjectWorkStatus,
} from '@/types/database.types'

export const PLATFORM_OPTIONS = [
  'Website',
  'Mobile',
  'Roblox',
  'Modul',
  'Desktop',
  'IoT / Perangkat Keras',
  'Lainnya',
] as const

export const CLASS_SUGGESTIONS = ['X', 'XI', 'XII'] as const

export const MAJOR_SUGGESTIONS = ['TKJ/TKJT', 'RPL/PPLG'] as const

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  school: 'Project Sekolah',
  personal: 'Project Pribadi',
}

export const APPROVAL_STATUS_META: Record<
  ProjectApprovalStatus,
  { label: string; description: string; badgeClass: string }
> = {
  pending_members: {
    label: 'Menunggu Anggota',
    description: 'Menunggu seluruh anggota kelompok menyetujui undangan.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  pending_admin: {
    label: 'Menunggu Guru',
    description: 'Siap diperiksa dan disetujui oleh Guru Pengelola.',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  revision_requested: {
    label: 'Perlu Revisi',
    description: 'Guru meminta perbaikan pada pengajuan project ini.',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  approved: {
    label: 'Disetujui (Aktif)',
    description: 'Project telah disetujui Guru dan siap menerima progres.',
    badgeClass: 'bg-[#eaf8ef] text-[#145e30] border-[#23a455]/30',
  },
  rejected: {
    label: 'Ditolak',
    description: 'Pengajuan project tidak disetujui untuk dijalankan.',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
}

export const WORK_STATUS_META: Record<
  ProjectWorkStatus,
  { label: string; badgeClass: string }
> = {
  planned: {
    label: 'Direncanakan',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  in_progress: {
    label: 'Sedang Dikerjakan',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  completed: {
    label: 'Selesai',
    badgeClass: 'bg-[#eaf8ef] text-[#145e30] border-[#23a455]/30',
  },
  on_hold: {
    label: 'Ditunda',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
}

export const INVITATION_STATUS_META: Record<
  InvitationStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Menunggu Konfirmasi',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  accepted: {
    label: 'Disetujui',
    badgeClass: 'bg-[#eaf8ef] text-[#145e30] border-[#23a455]/30',
  },
  declined: {
    label: 'Ditolak',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
}

export const PROGRESS_REVIEW_STATUS_META: Record<
  ProgressReviewStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Menunggu Verifikasi Guru',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Terverifikasi Guru',
    badgeClass: 'bg-[#eaf8ef] text-[#145e30] border-[#23a455]/30',
  },
  revision_requested: {
    label: 'Perlu Revisi Laporan',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
}

const SOURCE_URL_PREFIX = '[SUMBER_URL:'

/**
 * Menggabungkan Link Petunjuk / Sumber Lomba dan Keterangan Tambahan
 * agar tersimpan aman di kolom notes tanpa merusak skema database yang sudah berjalan.
 */
export function packProjectNotes(
  sourceUrl: string,
  notes?: string | null
): string | null {
  const cleanSource = sourceUrl.trim()
  const cleanNotes = (notes ?? '').trim()
  if (!cleanSource && !cleanNotes) return null
  if (!cleanSource) return cleanNotes
  return cleanNotes
    ? `${SOURCE_URL_PREFIX}${cleanSource}]\n${cleanNotes}`
    : `${SOURCE_URL_PREFIX}${cleanSource}]`
}

/**
 * Memisahkan kembali Link Petunjuk / Sumber Lomba dan Keterangan Tambahan dari kolom notes.
 */
export function unpackProjectNotes(rawNotes?: string | null): {
  sourceUrl: string
  cleanNotes: string
} {
  if (!rawNotes) return { sourceUrl: '', cleanNotes: '' }
  const match = rawNotes.match(
    /^\[SUMBER_URL:(https?:\/\/[^\]]+)\]\r?\n?([\s\S]*)$/i
  )
  if (match) {
    return {
      sourceUrl: match[1].trim(),
      cleanNotes: (match[2] ?? '').trim(),
    }
  }
  return { sourceUrl: '', cleanNotes: rawNotes }
}

