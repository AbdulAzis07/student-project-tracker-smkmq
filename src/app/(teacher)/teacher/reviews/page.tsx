import Link from 'next/link'
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  RotateCcw,
  Search,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { CLASS_SUGGESTIONS, MAJOR_SUGGESTIONS } from '@/lib/constants/project'
import { toWIBDateKey } from '@/lib/utils/date'
import {
  computeProgressFingerprint,
  unpackProgressDescription,
} from '@/lib/utils/progress-revision'
import {
  ReviewsQueueClient,
  type QueueReviewItem,
} from '@/components/reviews/reviews-queue-client'
import type {
  Profile,
  ProgressReviewStatus,
  ProjectWorkStatus,
} from '@/types/database.types'

const ITEMS_PER_PAGE = 20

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
  searchParams: Promise<{
    status?: string
    q?: string
    class_name?: string
    major?: string
    date_from?: string
    date_to?: string
    page?: string
  }>
}

function buildReviewsUrl(
  params: Record<string, string | number | undefined | null>
): string {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      sp.set(key, String(val))
    }
  })
  const qs = sp.toString()
  return qs ? `/teacher/reviews?${qs}` : '/teacher/reviews'
}

export default async function TeacherReviewsQueuePage({
  searchParams,
}: TeacherReviewsQueuePageProps) {
  await requireRole('teacher')
  const params = await searchParams

  // Default tampilan awal adalah "Menunggu Verifikasi" (pending), bukan "Semua"
  const activeTab =
    params.status === 'all' ||
    params.status === 'pending' ||
    params.status === 'approved' ||
    params.status === 'revision_requested'
      ? params.status
      : 'pending'

  const q = (params.q ?? '').trim()
  const classFilter = (params.class_name ?? '').trim()
  const majorFilter = (params.major ?? '').trim()
  const dateFrom = (params.date_from ?? '').trim()
  const dateTo = (params.date_to ?? '').trim()
  const rawPage = Number.parseInt(params.page ?? '1', 10)
  const requestedPage = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage

  const hasActiveFilters = Boolean(
    q || classFilter || majorFilter || dateFrom || dateTo
  )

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

  // Transformasi & ekstrak metadata revisi + fingerprint
  const mappedAll: QueueReviewItem[] = allUpdates.map((u) => {
    const proj = Array.isArray(u.projects) ? u.projects[0] : u.projects
    const submitter = Array.isArray(u.profiles) ? u.profiles[0] : u.profiles
    const evidenceCount = Array.isArray(u.progress_evidence)
      ? u.progress_evidence.length
      : 0
    const { cleanDescription, revisionMeta } = unpackProgressDescription(
      u.description
    )
    const fingerprint = computeProgressFingerprint(
      u.title,
      u.description,
      u.status
    )

    return {
      id: u.id,
      project_id: u.project_id,
      project_name: proj?.name ?? 'Project',
      project_platform: proj?.platform ?? '-',
      project_is_group: Boolean(proj?.is_group),
      title: u.title,
      clean_description: cleanDescription,
      revision_meta: revisionMeta,
      fingerprint,
      status: u.status,
      review_status: u.review_status,
      created_at: u.created_at,
      evidence_count: evidenceCount,
      student_name: submitter?.full_name ?? 'Siswa',
      student_class: submitter?.class_name ?? '-',
      student_major: submitter?.major ?? '-',
    }
  })

  // Terapkan filter pencarian, kelas, jurusan, dan rentang tanggal (berbasis kalender WIB)
  const matchingCriteria = mappedAll.filter((item) => {
    if (classFilter && item.student_class !== classFilter) return false
    if (majorFilter && item.student_major !== majorFilter) return false
    if (q) {
      const lowerQ = q.toLowerCase()
      const hitStudent = item.student_name.toLowerCase().includes(lowerQ)
      const hitProject = item.project_name.toLowerCase().includes(lowerQ)
      const hitTitle = item.title.toLowerCase().includes(lowerQ)
      if (!hitStudent && !hitProject && !hitTitle) return false
    }
    if (dateFrom || dateTo) {
      const itemWibDate = toWIBDateKey(item.created_at)
      if (dateFrom && itemWibDate < dateFrom) return false
      if (dateTo && itemWibDate > dateTo) return false
    }
    return true
  })

  // Hitung badge tab berdasarkan kriteria filter saat ini
  const counts = {
    pending: matchingCriteria.filter((u) => u.review_status === 'pending')
      .length,
    revision_requested: matchingCriteria.filter(
      (u) => u.review_status === 'revision_requested'
    ).length,
    approved: matchingCriteria.filter((u) => u.review_status === 'approved')
      .length,
    all: matchingCriteria.length,
  }

  const filteredByTab =
    activeTab === 'all'
      ? matchingCriteria
      : matchingCriteria.filter((u) => u.review_status === activeTab)

  // Paginasi 20 laporan per halaman
  const totalFiltered = filteredByTab.length
  const totalPages = Math.max(1, Math.ceil(totalFiltered / ITEMS_PER_PAGE))
  const currentPage = Math.min(requestedPage, totalPages)
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE
  const paginatedItems = filteredByTab.slice(
    startIdx,
    startIdx + ITEMS_PER_PAGE
  )

  // Hitung daftar laporan pending yang memenuhi syarat Setujui Massal (punya bukti gambar & keterangan lengkap)
  const pendingInFilter = matchingCriteria.filter(
    (u) => u.review_status === 'pending'
  )
  const eligibleBulkItems = pendingInFilter
    .filter(
      (u) => u.evidence_count >= 1 && u.clean_description.trim().length >= 10
    )
    .slice(0, 100)
    .map((u) => ({
      progress_id: u.id,
      project_id: u.project_id,
      expected_fingerprint: u.fingerprint,
      student_name: u.student_name,
      project_name: u.project_name,
      title: u.title,
      evidence_count: u.evidence_count,
    }))

  const sharedFilterParams = {
    q: q || undefined,
    class_name: classFilter || undefined,
    major: majorFilter || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <ClipboardCheck className="h-6 w-6 text-brand" />
            Verifikasi Laporan Progres Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Periksa antrean laporan progres beserta bukti gambar privat secara
            langsung dan cepat (zona waktu seragam WIB).
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl bg-brand-light border border-brand/20 px-4 py-2 text-xs font-semibold text-brand-dark shrink-0">
          Total Arsip Laporan: {allUpdates.length}
        </div>
      </div>

      {/* Tab Filter Status (Urutan dimulai dari Menunggu Verifikasi) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Link
          href={buildReviewsUrl({ ...sharedFilterParams, status: 'pending' })}
          aria-current={activeTab === 'pending' ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'pending'
              ? 'bg-amber-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-amber-500'
          }`}
        >
          Menunggu Verifikasi ({counts.pending})
        </Link>
        <Link
          href={buildReviewsUrl({
            ...sharedFilterParams,
            status: 'revision_requested',
          })}
          aria-current={activeTab === 'revision_requested' ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'revision_requested'
              ? 'bg-orange-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-orange-500'
          }`}
        >
          Diminta Revisi ({counts.revision_requested})
        </Link>
        <Link
          href={buildReviewsUrl({ ...sharedFilterParams, status: 'approved' })}
          aria-current={activeTab === 'approved' ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'approved'
              ? 'bg-brand text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-brand'
          }`}
        >
          Disetujui ({counts.approved})
        </Link>
        <Link
          href={buildReviewsUrl({ ...sharedFilterParams, status: 'all' })}
          aria-current={activeTab === 'all' ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'all'
              ? 'bg-slate-800 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-500'
          }`}
        >
          Semua ({counts.all})
        </Link>
      </div>

      {/* Form Pencarian & Filter (Nama/Project, Kelas, Jurusan, Rentang Tanggal, & Reset) */}
      <form
        method="GET"
        action="/teacher/reviews"
        className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3"
      >
        <input type="hidden" name="status" value={activeTab} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="lg:col-span-2 relative">
            <Search aria-hidden="true" className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              name="q"
              aria-label="Cari laporan progres"
              defaultValue={q}
              placeholder="Cari nama siswa, nama project, atau judul laporan..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <select
            name="class_name"
            aria-label="Filter kelas"
            defaultValue={classFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Kelas</option>
            {CLASS_SUGGESTIONS.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <select
            name="major"
            aria-label="Filter jurusan"
            defaultValue={majorFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Jurusan</option>
            {MAJOR_SUGGESTIONS.map((mjr) => (
              <option key={mjr} value={mjr}>
                {mjr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-700">Tanggal (WIB):</span>
            <input
              type="date"
              name="date_from"
              defaultValue={dateFrom}
              aria-label="Dari tanggal"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
            <span className="text-slate-500">s/d</span>
            <input
              type="date"
              name="date_to"
              defaultValue={dateTo}
              aria-label="Sampai tanggal"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <Link
                href={buildReviewsUrl({ status: activeTab })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filter
              </Link>
            )}
            <button
              type="submit"
              className="rounded-xl bg-brand px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-brand-hover transition-colors cursor-pointer"
            >
              Terapkan Filter
            </button>
          </div>
        </div>
      </form>

      {/* Daftar Antrean + Drawer Verifikasi Langsung + Setujui Massal */}
      <ReviewsQueueClient
        items={paginatedItems}
        activeTab={activeTab}
        eligibleBulkItems={eligibleBulkItems}
        totalPendingInFilter={pendingInFilter.length}
      />

      {/* Kontrol Paginasi (20 Laporan per Halaman) */}
      {totalFiltered > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 px-5 py-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <p className="text-slate-600">
            Menampilkan{' '}
            <strong className="text-slate-900">
              {startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, totalFiltered)}
            </strong>{' '}
            dari <strong className="text-slate-900">{totalFiltered}</strong>{' '}
            laporan · Halaman{' '}
            <strong className="text-slate-900">{currentPage}</strong> dari{' '}
            <strong className="text-slate-900">{totalPages}</strong>
          </p>

          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildReviewsUrl({
                  ...sharedFilterParams,
                  status: activeTab,
                  page: currentPage - 1,
                })}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-brand hover:text-brand transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 font-semibold text-slate-500 cursor-not-allowed">
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </span>
            )}

            {currentPage < totalPages ? (
              <Link
                href={buildReviewsUrl({
                  ...sharedFilterParams,
                  status: activeTab,
                  page: currentPage + 1,
                })}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-brand hover:text-brand transition-colors"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 font-semibold text-slate-500 cursor-not-allowed">
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
