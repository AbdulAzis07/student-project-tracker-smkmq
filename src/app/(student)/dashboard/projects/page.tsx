import Link from 'next/link'
import {
  FolderKanban,
  PlusCircle,
  Search,
  Users,
  User,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  APPROVAL_STATUS_META,
  PLATFORM_OPTIONS,
  PROJECT_TYPE_LABELS,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type {
  Project,
  ProjectApprovalStatus,
  ProjectType,
  ProjectWorkStatus,
} from '@/types/database.types'

interface StudentProjectsPageProps {
  searchParams: Promise<{
    q?: string
    project_type?: string
    platform?: string
    approval_status?: string
    status?: string
  }>
}

export default async function StudentProjectsPage({
  searchParams,
}: StudentProjectsPageProps) {
  const { user } = await requireRole('student')
  const filters = await searchParams

  const q = (filters.q ?? '').trim()
  const typeFilter = (filters.project_type ?? '').trim()
  const platformFilter = (filters.platform ?? '').trim()
  const approvalFilter = (filters.approval_status ?? '').trim()
  const statusFilter = (filters.status ?? '').trim()

  const adminSupabase = createAdminClient()

  // Ambil daftar project_id di mana siswa adalah Ketua (leader) atau Anggota yang sudah menerima (accepted)
  const { data: myMemberships } = await adminSupabase
    .from('project_members')
    .select('project_id, member_role, invitation_status')
    .eq('user_id', user.id)
    .eq('invitation_status', 'accepted')

  const allowedProjectIds = Array.from(
    new Set((myMemberships ?? []).map((m) => m.project_id as string))
  )

  let projectList: Project[] = []

  if (allowedProjectIds.length > 0) {
    let query = adminSupabase
      .from('projects')
      .select('*')
      .in('id', allowedProjectIds)
      .order('created_at', { ascending: false })

    if (q) {
      query = query.ilike('name', `%${q}%`)
    }
    if (typeFilter === 'school' || typeFilter === 'personal') {
      query = query.eq('project_type', typeFilter as ProjectType)
    }
    if (platformFilter) {
      query = query.ilike('platform', `%${platformFilter}%`)
    }
    if (approvalFilter) {
      query = query.eq(
        'approval_status',
        approvalFilter as ProjectApprovalStatus
      )
    }
    if (statusFilter) {
      query = query.eq('status', statusFilter as ProjectWorkStatus)
    }

    const { data: projects } = await query.returns<Project[]>()
    projectList = projects ?? []
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <FolderKanban className="h-6 w-6 text-[#23a455]" />
            Project Saya & Kelompok
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Daftar seluruh project yang Anda ajukan sebagai Ketua maupun yang telah Anda terima sebagai Anggota Kelompok.
          </p>
        </div>

        <Link
          href="/dashboard/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#23a455] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1c8745] transition-colors"
        >
          <PlusCircle className="h-4 w-4" />
          Ajukan Project Baru
        </Link>
      </div>

      {/* Filter & Pencarian Siswa (Bab 12.1) */}
      <form
        method="GET"
        className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <div className="lg:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Cari nama project..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        <select
          name="project_type"
          defaultValue={typeFilter}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
        >
          <option value="">Semua Jenis</option>
          <option value="school">Project Sekolah</option>
          <option value="personal">Project Pribadi</option>
        </select>

        <select
          name="platform"
          defaultValue={platformFilter}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
        >
          <option value="">Semua Platform</option>
          {PLATFORM_OPTIONS.slice(0, -1).map((plt) => (
            <option key={plt} value={plt}>
              {plt}
            </option>
          ))}
        </select>

        <select
          name="approval_status"
          defaultValue={approvalFilter}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
        >
          <option value="">Status Persetujuan</option>
          <option value="pending_members">Menunggu Anggota</option>
          <option value="pending_admin">Menunggu Guru</option>
          <option value="revision_requested">Perlu Revisi</option>
          <option value="approved">Disetujui (Aktif)</option>
          <option value="rejected">Ditolak</option>
        </select>

        <div className="flex items-center gap-2">
          <select
            name="status"
            defaultValue={statusFilter}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          >
            <option value="">Status Kerja</option>
            <option value="planned">Direncanakan</option>
            <option value="in_progress">Dikerjakan</option>
            <option value="completed">Selesai</option>
            <option value="on_hold">Ditunda</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#23a455] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1c8745] transition-colors shrink-0 cursor-pointer"
          >
            Cari
          </button>
        </div>
      </form>

      {/* Daftar Card Project */}
      {projectList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#eaf8ef] flex items-center justify-center mb-3">
            <FolderKanban className="h-6 w-6 text-[#23a455]" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Belum ada project yang ditemukan
          </h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Mulai ajukan project sekolah atau project pribadi Anda untuk didokumentasikan progres pengerjaannya.
          </p>
          <Link
            href="/dashboard/projects/new"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            Ajukan Project Sekarang
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projectList.map((project) => {
            const approvalMeta = APPROVAL_STATUS_META[project.approval_status]
            const workMeta = WORK_STATUS_META[project.status]
            const isOwner = project.owner_id === user.id

            return (
              <div
                key={project.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-[#23a455]/60 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {project.is_group ? (
                          <>
                            <Users className="h-3.5 w-3.5 text-[#23a455]" />
                            Kelompok
                          </>
                        ) : (
                          <>
                            <User className="h-3.5 w-3.5 text-[#23a455]" />
                            Individu
                          </>
                        )}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {PROJECT_TYPE_LABELS[project.project_type]} ·{' '}
                        {project.platform}
                      </span>
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalMeta.badgeClass}`}
                    >
                      {approvalMeta.label}
                    </span>
                  </div>

                  <div>
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="text-base font-bold text-slate-900 hover:text-[#23a455] transition-colors"
                    >
                      {project.name}
                    </Link>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {project.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${workMeta.badgeClass}`}
                    >
                      Status: {workMeta.label}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      ({isOwner ? 'Ketua / Pemilik' : 'Anggota'})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {project.result_url && (
                      <a
                        href={project.result_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#23a455]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Demo
                      </a>
                    )}
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#eaf8ef] px-3 py-1.5 text-xs font-semibold text-[#145e30] hover:bg-[#23a455] hover:text-white transition-colors"
                    >
                      Detail
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
