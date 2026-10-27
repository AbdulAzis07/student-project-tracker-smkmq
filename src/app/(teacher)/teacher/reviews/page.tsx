import Link from 'next/link'
import {
  ArrowRight,
  Calendar,
  ClipboardCheck,
  Image as ImageIcon,
  User,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  PROGRESS_REVIEW_STATUS_META,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type {
  Profile,
  ProgressReviewStatus,
  ProjectWorkStatus,
} from '@/types/database.types'

interface ProgressQueueRow {
  id: string
  project_id: string
  submitted_by: string
  title: string
  description: string
  status: ProjectWorkStatus
  review_status: ProgressReviewStatus
  created_at: string
  projects:
    | { id: string; name: string; is_group: boolean; platform: string }
    | { id: string; name: string; is_group: boolean; platform: string }[]
    | null
  profiles:
    | Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>
    | Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>[]
    | null
  progress_evidence: { id: string }[]
}

interface TeacherReviewsQueuePageProps {
  searchParams: Promise<{ status?: string }>
}

export default async function TeacherReviewsQueuePage({
  searchParams,
}: TeacherReviewsQueuePageProps) {
  await requireRole('teacher')
  const { status: activeTab = 'all' } = await searchParams
  const adminSupabase = createAdminClient()

  const { data: rawUpdates } = await adminSupabase
    .from('progress_updates')
    .select(
      `
      id,
      project_id,
      submitted_by,
      title,
      description,
      status,
      review_status,
      created_at,
      projects:project_id (
        id,
        name,
        is_group,
        platform
      ),
      profiles:submitted_by (
        id,
        full_name,
        class_name,
        major
      ),
      progress_evidence (
        id
      )
    `
    )
    .order('created_at', { ascending: false })

  const allUpdates = (rawUpdates ?? []) as unknown as ProgressQueueRow[]

  const counts = {
    all: allUpdates.length,
    pending: allUpdates.filter((u) => u.review_status === 'pending').length,
    approved: allUpdates.filter((u) => u.review_status === 'approved').length,
    revision_requested: allUpdates.filter(
      (u) => u.review_status === 'revision_requested'
    ).length,
  }

  const filteredUpdates =
    activeTab === 'all'
      ? allUpdates
      : allUpdates.filter((u) => u.review_status === activeTab)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <ClipboardCheck className="h-6 w-6 text-[#23a455]" />
            Antrean & Riwayat Laporan Progres Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Daftar laporan progres beserta bukti gambar privat dari siswa untuk dipantau dan diverifikasi Guru Pengelola.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl bg-[#eaf8ef] border border-[#23a455]/20 px-4 py-2 text-xs font-semibold text-[#145e30]">
          Total Laporan Masuk: {allUpdates.length}
        </div>
      </div>

      {/* Tab Filter Status */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Link
          href="/teacher/reviews"
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'all'
              ? 'bg-[#23a455] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#23a455]'
          }`}
        >
          Semua ({counts.all})
        </Link>
        <Link
          href="/teacher/reviews?status=pending"
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'pending'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-amber-500'
          }`}
        >
          Menunggu Verifikasi ({counts.pending})
        </Link>
        <Link
          href="/teacher/reviews?status=approved"
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'approved'
              ? 'bg-[#23a455] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#23a455]'
          }`}
        >
          Disetujui ({counts.approved})
        </Link>
        <Link
          href="/teacher/reviews?status=revision_requested"
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'revision_requested'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-orange-500'
          }`}
        >
          Diminta Revisi ({counts.revision_requested})
        </Link>
      </div>

      {filteredUpdates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada laporan progres pada kategori ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeTab === 'pending'
              ? 'Semua laporan progres siswa telah selesai diverifikasi oleh Guru.'
              : 'Laporan progres siswa yang sesuai filter akan tampil di sini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredUpdates.map((u) => {
            const proj = Array.isArray(u.projects) ? u.projects[0] : u.projects
            const submitter = Array.isArray(u.profiles)
              ? u.profiles[0]
              : u.profiles
            const evidenceCount = Array.isArray(u.progress_evidence)
              ? u.progress_evidence.length
              : 0
            const workMeta = WORK_STATUS_META[u.status]
            const reviewMeta = PROGRESS_REVIEW_STATUS_META[u.review_status]

            return (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs hover:border-[#23a455]/40 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/teacher/projects/${u.project_id}`}
                      className="text-base font-bold text-slate-900 hover:text-[#23a455] transition-colors"
                    >
                      {proj?.name ?? 'Project'}
                    </Link>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${reviewMeta.badgeClass}`}
                    >
                      {reviewMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${workMeta.badgeClass}`}
                    >
                      Status Kerja: {workMeta.label}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {u.title}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 mt-0.5">
                      {u.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <User className="h-3.5 w-3.5 text-[#23a455]" />
                      {submitter?.full_name ?? 'Siswa'} (
                      {submitter?.class_name || '-'} · {submitter?.major || '-'}
                      )
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-[#23a455]" />
                      {evidenceCount} Bukti Gambar
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {new Date(u.created_at).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  <Link
                    href={`/teacher/projects/${u.project_id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors shadow-xs"
                  >
                    Buka Timeline & Verifikasi
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
