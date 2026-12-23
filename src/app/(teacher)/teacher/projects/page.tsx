import Link from 'next/link'
import {
  FolderKanban,
  RotateCcw,
  Search,
  Users,
  User,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import {
  clampPage,
  DEFAULT_PAGE_SIZE,
  Pagination,
} from '@/components/ui/pagination'
import { createAdminClient } from '@/lib/supabase/server'
import {
  APPROVAL_STATUS_META,
  CLASS_SUGGESTIONS,
  MAJOR_SUGGESTIONS,
  PLATFORM_OPTIONS,
  PROJECT_TYPE_LABELS,
  unpackProjectNotes,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type {
  Profile,
  Project,
  ProjectApprovalStatus,
  ProjectType,
  ProjectWorkStatus,
} from '@/types/database.types'

interface TeacherProjectsPageProps {
  searchParams: Promise<{
    q?: string
    class_name?: string
    major?: string
    project_type?: string
    platform?: string
    approval_status?: string
    status?: string
    page?: string
  }>
}

export default async function TeacherProjectsPage({
  searchParams,
}: TeacherProjectsPageProps) {
  await requireRole('teacher')
  const filters = await searchParams
  const q = (filters.q ?? '').trim()
  const classFilter = (filters.class_name ?? '').trim()
  const majorFilter = (filters.major ?? '').trim()
  const typeFilter = (filters.project_type ?? '').trim()
  const platformFilter = (filters.platform ?? '').trim()
  const approvalFilter = (filters.approval_status ?? '').trim()
  const statusFilter = (filters.status ?? '').trim()

  const supabase = createAdminClient()

  // Query projects
  let query = supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false })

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

  // Ambil daftar profil siswa, daftar project, dan anggota secara PARALEL
  const [
    { data: studentProfiles },
    { data: rawProjects },
    { data: rawMembers },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('role', 'student')
      .returns<Profile[]>(),
    query.returns<Project[]>(),
    supabase
      .from('project_members')
      .select('project_id, user_id, member_role, invitation_status')
      .eq('invitation_status', 'accepted'),
  ])

  const profileMap = new Map<string, Profile>()
  studentProfiles?.forEach((p) => profileMap.set(p.id, p))

  const projectMembersMap = new Map<string, Profile[]>()
  rawMembers?.forEach((m) => {
    const prof = profileMap.get(m.user_id as string)
    if (!prof) return
    const list = projectMembersMap.get(m.project_id as string) ?? []
    if (!list.some((item) => item.id === prof.id)) {
      list.push(prof)
    }
    projectMembersMap.set(m.project_id as string, list)
  })

  const uniqueClasses = CLASS_SUGGESTIONS
  const uniqueMajors = MAJOR_SUGGESTIONS

  // Filter tambahan berdasarkan nama project / nama ketua atau anggota / kelas / jurusan
  const filteredProjects = (rawProjects ?? []).filter((proj) => {
    const owner = profileMap.get(proj.owner_id)
    const teamProfiles = projectMembersMap.get(proj.id) ?? (owner ? [owner] : [])

    if (
      classFilter &&
      owner?.class_name !== classFilter &&
      !teamProfiles.some((m) => m.class_name === classFilter)
    ) {
      return false
    }
    if (
      majorFilter &&
      owner?.major !== majorFilter &&
      !teamProfiles.some((m) => m.major === majorFilter)
    ) {
      return false
    }
    if (q) {
      const lowerQ = q.toLowerCase()
      const matchName = proj.name.toLowerCase().includes(lowerQ)
      const matchOwner = (owner?.full_name ?? '').toLowerCase().includes(lowerQ)
      const matchMember = teamProfiles.some((m) =>
        m.full_name.toLowerCase().includes(lowerQ)
      )
      if (!matchName && !matchOwner && !matchMember) return false
    }
    return true
  })

  // Paginasi: render maksimal DEFAULT_PAGE_SIZE project per halaman
  const totalPages = Math.max(
    1,
    Math.ceil(filteredProjects.length / DEFAULT_PAGE_SIZE)
  )
  const currentPage = clampPage(filters.page, totalPages)
  const pagedProjects = filteredProjects.slice(
    (currentPage - 1) * DEFAULT_PAGE_SIZE,
    currentPage * DEFAULT_PAGE_SIZE
  )
  const buildPageHref = (pg: number) => {
    const params = new URLSearchParams()
    const active: Record<string, string> = {
      q,
      class_name: classFilter,
      major: majorFilter,
      project_type: typeFilter,
      platform: platformFilter,
      approval_status: approvalFilter,
      status: statusFilter,
    }
    for (const [k, v] of Object.entries(active)) if (v) params.set(k, v)
    if (pg > 1) params.set('page', String(pg))
    const qs = params.toString()
    return qs ? `/teacher/projects?${qs}` : '/teacher/projects'
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <FolderKanban className="h-6 w-6 text-brand" />
            Semua Project Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau dan cari project berdasarkan nama karya, nama ketua, kelas, jurusan, jenis project, platform, dan status.
          </p>
        </div>
      </div>

      {/* Filter Guru (Bab 12.2) */}
      <form
        method="GET"
        className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="lg:col-span-2 relative">
            <Search aria-hidden="true" className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              name="q"
              aria-label="Cari project, siswa, atau ketua"
              defaultValue={q}
              placeholder="Cari nama project atau nama siswa/ketua..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <select
            name="class_name"
            aria-label="Filter kelas"
            defaultValue={classFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Kelas</option>
            {uniqueClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <select
            name="major"
            aria-label="Filter jurusan"
            defaultValue={majorFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Jurusan</option>
            {uniqueMajors.map((mjr) => (
              <option key={mjr} value={mjr}>
                {mjr}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            name="project_type"
            aria-label="Filter jenis project"
            defaultValue={typeFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Jenis Project</option>
            <option value="school">Project Sekolah</option>
            <option value="personal">Project Pribadi</option>
          </select>

          <select
            name="platform"
            aria-label="Filter platform"
            defaultValue={platformFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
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
            aria-label="Filter status persetujuan"
            defaultValue={approvalFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Status Persetujuan</option>
            <option value="pending_members">Menunggu Anggota</option>
            <option value="pending_admin">Menunggu Guru</option>
            <option value="revision_requested">Perlu Revisi</option>
            <option value="approved">Disetujui (Aktif)</option>
            <option value="rejected">Ditolak</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              name="status"
              aria-label="Filter status pengerjaan"
              defaultValue={statusFilter}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              <option value="">Semua Status Kerja</option>
              <option value="planned">Direncanakan</option>
              <option value="in_progress">Dikerjakan</option>
              <option value="completed">Selesai</option>
              <option value="on_hold">Ditunda</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover transition-colors shrink-0 cursor-pointer"
            >
              Terapkan
            </button>
            {(q ||
              classFilter ||
              majorFilter ||
              typeFilter ||
              platformFilter ||
              approvalFilter ||
              statusFilter) && (
              <Link
                href="/teacher/projects"
                title="Reset semua filter"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Link>
            )}
          </div>
        </div>
      </form>

      {/* Tabel Semua Project */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {filteredProjects.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-light flex items-center justify-center mb-3">
              <FolderKanban className="h-6 w-6 text-brand" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Tidak ada project yang ditemukan
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Belum ada pengajuan project siswa atau tidak ada yang cocok dengan kriteria pencarian.
            </p>
          </div>
        ) : (
          <>
          {/* Tampilan kartu untuk layar kecil (<640px) */}
          <ul className="divide-y divide-slate-100 sm:hidden">
            {pagedProjects.map((project) => {
              const owner = profileMap.get(project.owner_id)
              const otherMembers = (
                projectMembersMap.get(project.id) ?? []
              ).filter((m) => m.id !== project.owner_id)
              const approvalMeta = APPROVAL_STATUS_META[project.approval_status]
              const workMeta = WORK_STATUS_META[project.status]

              return (
                <li key={project.id} className="space-y-2.5 p-4">
                  <div>
                    <Link
                      href={`/teacher/projects/${project.id}?from=projects`}
                      className="-my-2.5 inline-block py-2.5 font-bold text-slate-900 hover:text-brand"
                    >
                      {project.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {PROJECT_TYPE_LABELS[project.project_type]} ·{' '}
                      {project.platform} ·{' '}
                      {project.is_group ? 'Kelompok' : 'Individu'}
                    </p>
                  </div>
                  <p className="text-sm text-slate-800">
                    <span className="font-semibold">
                      {owner?.full_name ?? 'Siswa'}
                    </span>
                    <span className="text-xs text-slate-600">
                      {' '}
                      · {owner?.class_name || '-'} · {owner?.major || '-'}
                    </span>
                  </p>
                  {otherMembers.length > 0 && (
                    <p className="text-xs text-slate-600">
                      Anggota: {otherMembers.map((m) => m.full_name).join(', ')}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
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
                  </div>
                  <Link
                    href={`/teacher/projects/${project.id}?from=projects`}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-brand hover:text-brand"
                  >
                    Lihat Detail
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50/80">
                <tr>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Nama Project & Platform
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Ketua / Anggota Tim
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Tipe
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Persetujuan
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pengerjaan
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {pagedProjects.map((project) => {
                  const owner = profileMap.get(project.owner_id)
                  const otherMembers = (
                    projectMembersMap.get(project.id) ?? []
                  ).filter((m) => m.id !== project.owner_id)
                  const approvalMeta =
                    APPROVAL_STATUS_META[project.approval_status]
                  const workMeta = WORK_STATUS_META[project.status]
                  const { sourceUrl } = unpackProjectNotes(project.notes)

                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/teacher/projects/${project.id}?from=projects`}
                          className="font-bold text-slate-900 hover:text-brand transition-colors"
                        >
                          {project.name}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>
                            {PROJECT_TYPE_LABELS[project.project_type]} ·{' '}
                            {project.platform}
                          </span>
                          {sourceUrl && (
                            <a
                              href={sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-brand-dark bg-brand-light px-2 py-0.5 rounded-md hover:underline font-semibold"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Sumber Lomba
                            </a>
                          )}
                          {project.result_url && (
                            <a
                              href={project.result_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-brand hover:underline font-medium"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Link Hasil
                            </a>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-800">
                          {owner?.full_name ?? 'Siswa'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {owner?.class_name || '-'} · {owner?.major || '-'}
                        </div>
                        {otherMembers.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {otherMembers.map((member) => (
                              <span
                                key={member.id}
                                className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                              >
                                + {member.full_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {project.is_group ? (
                            <>
                              <Users className="h-3.5 w-3.5 text-brand" />
                              Kelompok
                            </>
                          ) : (
                            <>
                              <User className="h-3.5 w-3.5 text-brand" />
                              Individu
                            </>
                          )}
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalMeta.badgeClass}`}
                        >
                          {approvalMeta.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${workMeta.badgeClass}`}
                        >
                          {workMeta.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <Link
                          href={`/teacher/projects/${project.id}?from=projects`}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand transition-colors"
                        >
                          Detail
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filteredProjects.length}
            buildHref={buildPageHref}
            itemLabel="project"
          />
          </>
        )}
      </div>
    </div>
  )
}
