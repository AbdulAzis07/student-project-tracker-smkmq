import Link from 'next/link'
import {
  MailCheck,
  Check,
  X,
  Users,
  ExternalLink,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { respondInvitationAction } from '@/lib/actions/projects'
import {
  APPROVAL_STATUS_META,
  INVITATION_STATUS_META,
  PROJECT_TYPE_LABELS,
} from '@/lib/constants/project'
import type {
  InvitationStatus,
  Profile,
  Project,
} from '@/types/database.types'

export default async function StudentInvitationsPage() {
  const { user } = await requireRole('student')
  const adminSupabase = createAdminClient()

  const { data: invitations } = await adminSupabase
    .from('project_members')
    .select(
      `
      id,
      project_id,
      invitation_status,
      responded_at,
      created_at,
      projects (*)
    `
    )
    .eq('user_id', user.id)
    .eq('member_role', 'member')
    .order('created_at', { ascending: false })

  const items = (invitations ?? [])
    .map((inv) => {
      const proj = Array.isArray(inv.projects) ? inv.projects[0] : inv.projects
      if (!proj) return null
      return {
        id: inv.id as string,
        invitation_status: inv.invitation_status as InvitationStatus,
        created_at: inv.created_at as string,
        project: proj as Project,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  const ownerIds = Array.from(new Set(items.map((i) => i.project.owner_id)))
  const ownerMap = new Map<string, Profile>()

  if (ownerIds.length > 0) {
    const { data: owners } = await adminSupabase
      .from('profiles')
      .select('*')
      .in('id', ownerIds)
      .returns<Profile[]>()

    owners?.forEach((o) => ownerMap.set(o.id, o))
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <MailCheck className="h-6 w-6 text-[#23a455]" />
          Undangan Project Kelompok
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Konfirmasi keikutsertaan Anda pada project kelompok yang diajukan oleh rekan siswa lain. Project kelompok baru masuk ke antrean Guru setelah seluruh anggota menerima undangan.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#eaf8ef] flex items-center justify-center mb-3">
            <Users className="h-6 w-6 text-[#23a455]" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Tidak ada undangan kelompok
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Saat siswa lain mengundang Anda sebagai anggota project kelompok, undangan tersebut akan muncul di halaman ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map(({ id, invitation_status, project }) => {
            const owner = ownerMap.get(project.owner_id)
            const inviteMeta = INVITATION_STATUS_META[invitation_status]
            const approvalMeta = APPROVAL_STATUS_META[project.approval_status]
            const canStillRespond =
              project.approval_status === 'pending_members' ||
              project.approval_status === 'revision_requested'

            return (
              <div
                key={id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${inviteMeta.badgeClass}`}
                    >
                      Undangan Anda: {inviteMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalMeta.badgeClass}`}
                    >
                      Status Project: {approvalMeta.label}
                    </span>
                    <span className="text-xs text-slate-500">
                      {PROJECT_TYPE_LABELS[project.project_type]} ·{' '}
                      {project.platform}
                    </span>
                  </div>

                  <div>
                    {invitation_status !== 'declined' ? (
                      <Link
                        href={`/dashboard/projects/${project.id}`}
                        className="text-base font-bold text-slate-900 hover:text-[#23a455] inline-flex items-center gap-1.5"
                      >
                        {project.name}
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                      </Link>
                    ) : (
                      <span className="text-base font-bold text-slate-700">
                        {project.name}
                      </span>
                    )}
                    <p className="text-xs text-slate-600 mt-1">
                      Diundang oleh Ketua:{' '}
                      <span className="font-semibold text-slate-900">
                        {owner?.full_name ?? 'Siswa'}
                      </span>{' '}
                      ({owner?.class_name ?? '-'} · {owner?.major ?? '-'})
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 max-w-2xl">
                    {project.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {invitation_status === 'pending' && canStillRespond ? (
                    <>
                      <form action={respondInvitationAction}>
                        <input
                          type="hidden"
                          name="project_id"
                          value={project.id}
                        />
                        <input
                          type="hidden"
                          name="decision"
                          value="accepted"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                          Terima Undangan
                        </button>
                      </form>

                      <form action={respondInvitationAction}>
                        <input
                          type="hidden"
                          name="project_id"
                          value={project.id}
                        />
                        <input
                          type="hidden"
                          name="decision"
                          value="declined"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                          Tolak
                        </button>
                      </form>
                    </>
                  ) : invitation_status === 'declined' && canStillRespond ? (
                    <form action={respondInvitationAction}>
                      <input
                        type="hidden"
                        name="project_id"
                        value={project.id}
                      />
                      <input type="hidden" name="decision" value="accepted" />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#23a455] bg-[#eaf8ef] px-3.5 py-2 text-xs font-semibold text-[#145e30] hover:bg-[#23a455] hover:text-white transition-colors cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                        Ubah Jadi Terima
                      </button>
                    </form>
                  ) : invitation_status === 'accepted' ? (
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
                    >
                      Buka Detail Project
                    </Link>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
