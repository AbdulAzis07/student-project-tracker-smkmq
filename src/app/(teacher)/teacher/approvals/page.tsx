import Link from 'next/link'
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  RotateCcw,
  User,
  Users,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  APPROVAL_STATUS_META,
  INVITATION_STATUS_META,
  PROJECT_TYPE_LABELS,
  unpackProjectNotes,
} from '@/lib/constants/project'
import type {
  InvitationStatus,
  MemberRole,
  Profile,
  Project,
} from '@/types/database.types'

interface ApprovalsPageProps {
  searchParams: Promise<{
    tab?: string
  }>
}

export default async function TeacherApprovalsQueuePage({
  searchParams,
}: ApprovalsPageProps) {
  await requireRole('teacher')
  const params = await searchParams
  const activeTab = params.tab ?? 'ready'

  const adminSupabase = createAdminClient()

  const [{ data: allProjects }, { data: profiles }, { data: allMembers }] =
    await Promise.all([
      adminSupabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false })
        .returns<Project[]>(),
      adminSupabase
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .returns<Profile[]>(),
      adminSupabase.from('project_members').select('*'),
    ])

  const profileMap = new Map<string, Profile>()
  profiles?.forEach((p) => profileMap.set(p.id, p))

  const membersByProject = new Map<
    string,
    Array<{
      user_id: string
      member_role: MemberRole
      invitation_status: InvitationStatus
    }>
  >()

  ;(allMembers ?? []).forEach((m) => {
    const list = membersByProject.get(m.project_id) ?? []
    list.push({
      user_id: m.user_id,
      member_role: m.member_role,
      invitation_status: m.invitation_status,
    })
    membersByProject.set(m.project_id, list)
  })

  const projects = allProjects ?? []
  const readyForTeacher = projects.filter(
    (p) => p.approval_status === 'pending_admin'
  )
  const waitingForMembers = projects.filter(
    (p) => p.approval_status === 'pending_members'
  )
  const waitingForRevision = projects.filter(
    (p) => p.approval_status === 'revision_requested'
  )

  const displayedProjects =
    activeTab === 'members'
      ? waitingForMembers
      : activeTab === 'revision'
        ? waitingForRevision
        : readyForTeacher

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <CheckCircle2 className="h-6 w-6 text-[#23a455]" />
          Antrean Persetujuan Pengajuan Project
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Project individu langsung masuk ke antrean siap diperiksa. Project kelompok wajib disetujui seluruh anggota terlebih dahulu sebelum dapat disetujui Guru.
        </p>
      </div>

      {/* Tab Kategori Antrean */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Link
          href="/teacher/approvals?tab=ready"
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'ready'
              ? 'bg-[#23a455] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Siap Diperiksa Guru (`pending_admin`)</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              activeTab === 'ready'
                ? 'bg-white text-[#23a455]'
                : 'bg-[#eaf8ef] text-[#145e30]'
            }`}
          >
            {readyForTeacher.length}
          </span>
        </Link>

        <Link
          href="/teacher/approvals?tab=members"
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'members'
              ? 'bg-[#23a455] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>Menunggu Anggota Kelompok (`pending_members`)</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              activeTab === 'members'
                ? 'bg-white text-[#23a455]'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {waitingForMembers.length}
          </span>
        </Link>

        <Link
          href="/teacher/approvals?tab=revision"
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'revision'
              ? 'bg-[#23a455] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <RotateCcw className="h-4 w-4" />
          <span>Diminta Revisi (`revision_requested`)</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              activeTab === 'revision'
                ? 'bg-white text-[#23a455]'
                : 'bg-orange-100 text-orange-800'
            }`}
          >
            {waitingForRevision.length}
          </span>
        </Link>
      </div>

      {/* Daftar Pengajuan */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {displayedProjects.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Tidak ada pengajuan project pada tab ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pilih tab lain di atas untuk melihat status pengajuan project lainnya.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayedProjects.map((proj) => {
              const owner = profileMap.get(proj.owner_id)
              const meta = APPROVAL_STATUS_META[proj.approval_status]
              const projectMembers =
                membersByProject.get(proj.id)?.filter(
                  (m) => m.member_role === 'member'
                ) ?? []
              const acceptedCount = projectMembers.filter(
                (m) => m.invitation_status === 'accepted'
              ).length
              const { sourceUrl } = unpackProjectNotes(proj.notes)

              return (
                <div
                  key={proj.id}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {proj.is_group ? (
                          <>
                            <Users className="h-3.5 w-3.5 text-[#23a455]" />
                            Kelompok ({acceptedCount}/{projectMembers.length}{' '}
                            Anggota Setuju)
                          </>
                        ) : (
                          <>
                            <User className="h-3.5 w-3.5 text-[#23a455]" />
                            Individu
                          </>
                        )}
                      </span>
                      <span className="text-xs text-slate-500">
                        {PROJECT_TYPE_LABELS[proj.project_type]} ·{' '}
                        {proj.platform}
                      </span>
                    </div>

                    <div>
                      <Link
                        href={`/teacher/projects/${proj.id}`}
                        className="text-base font-bold text-slate-900 hover:text-[#23a455]"
                      >
                        {proj.name}
                      </Link>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Ketua / Pengaju:{' '}
                        <span className="font-semibold text-slate-900">
                          {owner?.full_name ?? 'Siswa'}
                        </span>{' '}
                        ({owner?.class_name || '-'} · {owner?.major || '-'})
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 max-w-3xl">
                      {proj.description}
                    </p>

                    {(sourceUrl || proj.result_url) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {sourceUrl && (
                          <a
                            href={sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#eaf8ef] border border-[#23a455]/30 px-2.5 py-1 text-[11px] font-bold text-[#145e30] hover:bg-[#23a455] hover:text-white transition-colors"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Link Petunjuk / Sumber Lomba
                          </a>
                        )}
                        {proj.result_url && (
                          <a
                            href={proj.result_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Link Hasil / Demo
                          </a>
                        )}
                      </div>
                    )}

                    {/* Tampilkan daftar anggota singkat jika project kelompok */}
                    {proj.is_group && projectMembers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Anggota:
                        </span>
                        {projectMembers.map((m) => {
                          const mProf = profileMap.get(m.user_id)
                          const invMeta =
                            INVITATION_STATUS_META[m.invitation_status]
                          return (
                            <span
                              key={m.user_id}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${invMeta.badgeClass}`}
                            >
                              {mProf?.full_name ?? 'Siswa'} ({invMeta.label})
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/teacher/projects/${proj.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors"
                    >
                      Periksa & Beri Keputusan
                      <ChevronRight className="h-4 w-4" />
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
