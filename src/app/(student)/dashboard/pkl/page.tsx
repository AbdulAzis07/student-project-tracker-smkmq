import Link from 'next/link'
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  PlusCircle,
} from 'lucide-react'
import { requireGrade12Student } from '@/lib/auth/session'
import { formatDurationCompact, formatDurationMinutes } from '@/lib/constants/pkl'
import {
  fetchPklLogbooksWithEvidence,
  fetchPklProfile,
} from '@/lib/queries/pkl'
import { PklProfileCard } from '@/components/pkl/pkl-profile-card'
import { PklStudentDashboardClient } from '@/components/pkl/pkl-student-dashboard-client'

export default async function StudentPklDashboardPage() {
  const { user, profile } = await requireGrade12Student()

  const [pklProfile, logbooks] = await Promise.all([
    fetchPklProfile(user.id),
    fetchPklLogbooksWithEvidence({ studentId: user.id }),
  ])

  const totalMinutes = logbooks.reduce((acc, l) => acc + l.duration_minutes, 0)
  const approvedCount = logbooks.filter((l) => l.review_status === 'approved').length
  const pendingOrRevisionCount = logbooks.filter(
    (l) => l.review_status !== 'approved'
  ).length
  const revisionCount = logbooks.filter(
    (l) => l.review_status === 'revision_requested'
  ).length

  return (
    <div className="space-y-6">
      {/* Banner PKL */}
      <div className="rounded-2xl bg-[#23a455] text-white p-6 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            Logbook PKL Kelas XII · {profile.class_name}
          </span>
          <h2 className="mt-2.5 text-xl sm:text-2xl font-bold">
            Dashboard Pelaporan PKL
          </h2>
          <p className="mt-1 text-sm text-white/90 max-w-2xl">
            Catat jam kerja harian, unggah foto dokumentasi kegiatan, dan export laporan PKL berformat Word (.docx) dengan mudah.
          </p>
        </div>

        <Link
          href="/dashboard/pkl/new"
          className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#23a455] shadow-xs hover:bg-slate-50 transition-colors shrink-0 self-start sm:self-auto"
        >
          <PlusCircle className="h-4 w-4" />
          Isi Logbook Hari Ini
        </Link>
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Hari Logbook</span>
            <CalendarCheck2 className="h-4 w-4 text-[#23a455]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{logbooks.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Catatan kegiatan harian</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Jam Kerja</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatDurationCompact(totalMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {formatDurationMinutes(totalMinutes)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Terverifikasi Guru</span>
            <CheckCircle2 className="h-4 w-4 text-[#23a455]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{approvedCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Siap masuk laporan resmi</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Menunggu / Revisi</span>
            <AlertTriangle
              className={`h-4 w-4 ${revisionCount > 0 ? 'text-orange-500' : 'text-amber-500'}`}
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {pendingOrRevisionCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {revisionCount > 0
              ? `${revisionCount} perlu revisi segera`
              : 'Menunggu pemeriksaan guru'}
          </p>
        </div>
      </div>

      {/* Info Tempat PKL */}
      <PklProfileCard profile={pklProfile} />

      {/* Daftar & Filter Logbook */}
      <PklStudentDashboardClient logbooks={logbooks} />
    </div>
  )
}
