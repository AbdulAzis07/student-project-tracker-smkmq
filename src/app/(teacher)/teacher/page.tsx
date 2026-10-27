import Link from 'next/link'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  APPROVAL_STATUS_META,
  PROJECT_TYPE_LABELS,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type { Profile, Project } from '@/types/database.types'
import {
  Users,
  FolderKanban,
  CheckCircle2,
  ClipboardCheck,
  UserPlus,
  ChevronRight,
} from 'lucide-react'

export default async function TeacherDashboardPage() {
  const { profile } = await requireRole('teacher')
  const supabase = createAdminClient()

  const [
    { count: studentCount },
    { count: totalProjectsCount },
    { count: pendingApprovalsCount },
    { count: pendingReviewsCount },
    { data: recentStudents },
    { data: recentProjects },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'student'),
    supabase.from('projects').select('*', { count: 'exact', head: true }),
    supabase
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('approval_status', 'pending_admin'),
    supabase
      .from('progress_updates')
      .select('*', { count: 'exact', head: true })
      .eq('review_status', 'pending'),
    supabase
      .from('profiles')
      .select('*')
      .eq('role', 'student')
      .order('created_at', { ascending: false })
      .limit(5)
      .returns<Profile[]>(),
    supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5)
      .returns<Project[]>(),
  ])

  return (
    <div className="space-y-6">
      {/* Banner Utama #23a455 */}
      <div className="rounded-2xl bg-[#23a455] text-white p-6 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            Dashboard Pengelola · SMK Madinatul Quran
          </span>
          <h2 className="mt-2.5 text-xl sm:text-2xl font-bold">
            Selamat datang, {profile.full_name}!
          </h2>
          <p className="mt-1 text-sm text-white/90 max-w-xl">
            Kelola akun siswa, periksa pengajuan project baru, dan pantau perkembangan karya siswa secara terpusat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/teacher/students/new"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#23a455] shadow-xs hover:bg-slate-50 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Tambah Akun Siswa
          </Link>
          <Link
            href="/teacher/projects"
            className="inline-flex items-center gap-2 rounded-xl bg-[#145e30] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#0f4724] transition-colors"
          >
            <FolderKanban className="h-4 w-4" />
            Lihat Semua Project
          </Link>
        </div>
      </div>

      {/* Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/teacher/students"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Siswa
            </span>
            <Users className="h-5 w-5 text-[#23a455]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {studentCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Akun siswa terdaftar</p>
        </Link>

        <Link
          href="/teacher/projects"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Project
            </span>
            <FolderKanban className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {totalProjectsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Seluruh pengajuan siswa</p>
        </Link>

        <Link
          href="/teacher/approvals"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Antrean Persetujuan
            </span>
            <CheckCircle2 className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {pendingApprovalsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Project siap diperiksa guru
          </p>
        </Link>

        <Link
          href="/teacher/reviews"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Verifikasi Progres
            </span>
            <ClipboardCheck className="h-5 w-5 text-[#23a455]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {pendingReviewsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Laporan menunggu verifikasi
          </p>
        </Link>
      </div>

      {/* Ringkasan 2 Kolom: Project Terbaru & Siswa Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Project Terbaru */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">
              Pengajuan Project Terbaru
            </h3>
            <Link
              href="/teacher/projects"
              className="text-xs font-semibold text-[#23a455] hover:underline inline-flex items-center gap-1"
            >
              Semua Project
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!recentProjects || recentProjects.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl">
              <p className="text-xs text-slate-500">
                Belum ada pengajuan project dari siswa.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentProjects.map((proj) => {
                const approvalMeta =
                  APPROVAL_STATUS_META[proj.approval_status]
                const workMeta = WORK_STATUS_META[proj.status]
                return (
                  <div
                    key={proj.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div>
                      <Link
                        href={`/teacher/projects/${proj.id}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#23a455]"
                      >
                        {proj.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {PROJECT_TYPE_LABELS[proj.project_type]} ·{' '}
                        {proj.platform}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${approvalMeta.badgeClass}`}
                      >
                        {approvalMeta.label}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${workMeta.badgeClass}`}
                      >
                        {workMeta.label}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Siswa Terdaftar Terbaru */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">
              Akun Siswa Terbaru
            </h3>
            <Link
              href="/teacher/students"
              className="text-xs font-semibold text-[#23a455] hover:underline inline-flex items-center gap-1"
            >
              Kelola Siswa
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!recentStudents || recentStudents.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl">
              <p className="text-xs text-slate-500">
                Belum ada akun siswa yang dibuat.
              </p>
              <Link
                href="/teacher/students/new"
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1c8745]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Buat Akun Siswa Pertama
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      href={`/teacher/students/${stu.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-[#23a455]"
                    >
                      {stu.full_name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Kelas: {stu.class_name || '-'} · Jurusan:{' '}
                      {stu.major || '-'}
                    </p>
                  </div>
                  <Link
                    href={`/teacher/students/${stu.id}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455]"
                  >
                    Detail
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
