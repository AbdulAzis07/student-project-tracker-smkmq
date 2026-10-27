import Link from 'next/link'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  APPROVAL_STATUS_META,
  PROJECT_TYPE_LABELS,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type { Project } from '@/types/database.types'
import {
  FolderKanban,
  MailCheck,
  CheckCircle2,
  PlusCircle,
  ChevronRight,
  Users,
  User,
} from 'lucide-react'

export default async function StudentDashboardPage() {
  const { user, profile } = await requireRole('student')
  const adminSupabase = createAdminClient()

  const [{ data: myMemberships }, { count: pendingInvitesCount }] =
    await Promise.all([
      adminSupabase
        .from('project_members')
        .select('project_id')
        .eq('user_id', user.id)
        .eq('invitation_status', 'accepted'),
      adminSupabase
        .from('project_members')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('invitation_status', 'pending'),
    ])

  const allowedProjectIds = Array.from(
    new Set((myMemberships ?? []).map((m) => m.project_id as string))
  )

  let projects: Project[] = []
  if (allowedProjectIds.length > 0) {
    const { data: myProjects } = await adminSupabase
      .from('projects')
      .select('*')
      .in('id', allowedProjectIds)
      .order('created_at', { ascending: false })
      .returns<Project[]>()

    projects = myProjects ?? []
  }

  const approvedCount = projects.filter(
    (p) => p.approval_status === 'approved'
  ).length

  return (
    <div className="space-y-6">
      {/* Banner Siswa #23a455 */}
      <div className="rounded-2xl bg-[#23a455] text-white p-6 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            Kelas: {profile.class_name || '-'} · Jurusan:{' '}
            {profile.major || '-'}
          </span>
          <h2 className="mt-2.5 text-xl sm:text-2xl font-bold">
            Halo, {profile.full_name}!
          </h2>
          <p className="mt-1 text-sm text-white/90 max-w-xl">
            Kelola pengajuan project individu atau kelompok Anda, dan dokumentasikan perkembangan karya secara terstruktur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#23a455] shadow-xs hover:bg-slate-50 transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            Ajukan Project Baru
          </Link>
        </div>
      </div>

      {/* Statistik Ringkas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          href="/dashboard/projects"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Project Saya
            </span>
            <FolderKanban className="h-5 w-5 text-[#23a455]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {projects.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Project yang diajukan atau diikuti
          </p>
        </Link>

        <Link
          href="/dashboard/projects?approval_status=approved"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Project Aktif (Disetujui)
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#23a455]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {approvedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Siap menerima laporan progres
          </p>
        </Link>

        <Link
          href="/dashboard/invitations"
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-[#23a455] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Undangan Kelompok
            </span>
            <MailCheck className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {pendingInvitesCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Menunggu konfirmasi Anda
          </p>
        </Link>
      </div>

      {/* Daftar Project Terbaru */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">
            Project Terbaru Anda
          </h3>
          <Link
            href="/dashboard/projects"
            className="text-xs font-semibold text-[#23a455] hover:underline inline-flex items-center gap-1"
          >
            Lihat Semua
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
            <p className="text-sm font-semibold text-slate-800">
              Anda belum memiliki project
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ajukan project individu atau kelompok pertama Anda untuk mendapatkan persetujuan guru.
            </p>
            <Link
              href="/dashboard/projects/new"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745]"
            >
              <PlusCircle className="h-4 w-4" />
              Ajukan Project Pertama
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {projects.slice(0, 5).map((project) => {
              const approvalMeta =
                APPROVAL_STATUS_META[project.approval_status]
              const workMeta = WORK_STATUS_META[project.status]

              return (
                <div
                  key={project.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/projects/${project.id}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#23a455]"
                      >
                        {project.name}
                      </Link>
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {project.is_group ? (
                          <>
                            <Users className="h-3 w-3 text-[#23a455]" />
                            Kelompok
                          </>
                        ) : (
                          <>
                            <User className="h-3 w-3 text-[#23a455]" />
                            Individu
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {PROJECT_TYPE_LABELS[project.project_type]} ·{' '}
                      {project.platform}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalMeta.badgeClass}`}
                    >
                      {approvalMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${workMeta.badgeClass}`}
                    >
                      {workMeta.label}
                    </span>
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455]"
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
