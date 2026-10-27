import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Users, Trash2, Lock } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { removeProjectMemberAction } from '@/lib/actions/projects'
import { AddMemberForm } from '@/components/projects/add-member-form'
import { INVITATION_STATUS_META } from '@/lib/constants/project'
import type {
  InvitationStatus,
  MemberRole,
  Profile,
  Project,
} from '@/types/database.types'

interface ProjectMembersPageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectMembersPage({
  params,
}: ProjectMembersPageProps) {
  const { user } = await requireRole('student')
  const { id } = await params
  const adminSupabase = createAdminClient()

  const { data: project } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single<Project>()

  if (!project) {
    notFound()
  }

  const [{ data: rawMembers }, { data: allStudents }] = await Promise.all([
    adminSupabase
      .from('project_members')
      .select(
        `
        id,
        user_id,
        member_role,
        invitation_status,
        profiles (*)
      `
      )
      .eq('project_id', project.id)
      .order('member_role', { ascending: true }),
    adminSupabase
      .from('profiles')
      .select('id, full_name, class_name, major')
      .eq('role', 'student')
      .order('full_name', { ascending: true })
      .returns<Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>[]>(),
  ])

  const members = (rawMembers ?? []).map((m) => {
    const prof = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
    return {
      id: m.id as string,
      user_id: m.user_id as string,
      member_role: m.member_role as MemberRole,
      invitation_status: m.invitation_status as InvitationStatus,
      profile: (prof as Profile | null) ?? null,
    }
  })

  const isOwner = project.owner_id === user.id
  const myMembership = members.find((m) => m.user_id === user.id)
  if (
    !isOwner &&
    (!myMembership ||
      (myMembership.invitation_status !== 'accepted' &&
        myMembership.invitation_status !== 'pending'))
  ) {
    notFound()
  }

  const existingMemberUserIds = new Set(members.map((m) => m.user_id))
  const candidates = (allStudents ?? []).filter(
    (s) => !existingMemberUserIds.has(s.id)
  )

  const canModifyMembers =
    isOwner &&
    (project.approval_status === 'pending_members' ||
      project.approval_status === 'revision_requested')

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href={`/dashboard/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Detail Project
        </Link>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <Users className="h-6 w-6 text-[#23a455]" />
          Anggota Kelompok: {project.name}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Daftar ketua dan seluruh anggota yang terhubung pada project ini beserta status konfirmasi undangannya.
        </p>
      </div>

      {canModifyMembers ? (
        <AddMemberForm projectId={project.id} candidates={candidates} />
      ) : (
        <div className="rounded-2xl bg-slate-100 border border-slate-200 p-4 flex items-center gap-3 text-xs text-slate-600">
          <Lock className="h-4 w-4 text-slate-500 shrink-0" />
          <span>
            Perubahan daftar anggota hanya diizinkan bagi Ketua saat project masih berstatus{' '}
            <strong>Menunggu Anggota (`pending_members`)</strong> atau{' '}
            <strong>Perlu Revisi (`revision_requested`)</strong>.
          </span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">
            Daftar Keanggotaan ({members.length} Siswa)
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {members.map((m) => {
            const invMeta = INVITATION_STATUS_META[m.invitation_status]
            return (
              <div
                key={m.id}
                className="px-6 py-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {m.profile?.full_name ?? 'Siswa'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Kelas: {m.profile?.class_name || '-'} · Jurusan:{' '}
                    {m.profile?.major || '-'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      m.member_role === 'leader'
                        ? 'bg-[#23a455] text-white'
                        : `border ${invMeta.badgeClass}`
                    }`}
                  >
                    {m.member_role === 'leader'
                      ? 'Ketua Kelompok'
                      : `Anggota · ${invMeta.label}`}
                  </span>

                  {canModifyMembers && m.member_role === 'member' && (
                    <form action={removeProjectMemberAction}>
                      <input
                        type="hidden"
                        name="project_id"
                        value={project.id}
                      />
                      <input
                        type="hidden"
                        name="member_record_id"
                        value={m.id}
                      />
                      <button
                        type="submit"
                        title="Hapus dari daftar undangan"
                        className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
