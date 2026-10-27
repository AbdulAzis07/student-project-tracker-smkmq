import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  FolderKanban,
  UserCheck,
  ExternalLink,
} from 'lucide-react'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { EditStudentForm } from '@/components/students/edit-student-form'
import {
  APPROVAL_STATUS_META,
  INVITATION_STATUS_META,
  PROJECT_TYPE_LABELS,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type {
  InvitationStatus,
  MemberRole,
  Profile,
  Project,
} from '@/types/database.types'

interface StudentDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function TeacherStudentDetailPage({
  params,
}: StudentDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()
  const adminSupabase = createAdminClient()

  const { data: student } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .eq('role', 'student')
    .single<Profile>()

  if (!student) {
    notFound()
  }

  const [{ data: authUserData }, { data: memberships }] = await Promise.all([
    adminSupabase.auth.admin.getUserById(student.id),
    supabase
      .from('project_members')
      .select(
        `
        id,
        member_role,
        invitation_status,
        projects (*)
      `
      )
      .eq('user_id', student.id)
      .order('created_at', { ascending: false }),
  ])

  const email = authUserData?.user?.email ?? '-'

  const studentProjects = (memberships ?? [])
    .map((m) => {
      const proj = Array.isArray(m.projects) ? m.projects[0] : m.projects
      if (!proj) return null
      return {
        project: proj as Project,
        member_role: m.member_role as MemberRole,
        invitation_status: m.invitation_status as InvitationStatus,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/teacher/students"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Daftar Siswa
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {student.full_name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Kelas: <span className="font-semibold">{student.class_name}</span>{' '}
              · Jurusan: <span className="font-semibold">{student.major}</span>{' '}
              · Email: <span className="font-mono text-xs">{email}</span>
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf8ef] border border-[#23a455]/30 px-3 py-1 text-xs font-semibold text-[#145e30]">
            <UserCheck className="h-3.5 w-3.5 text-[#23a455]" />
            Role: Student
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <EditStudentForm student={student} email={email} />
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-[#23a455]" />
                Daftar Project Siswa ({studentProjects.length})
              </h3>
            </div>

            {studentProjects.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
                <p className="text-sm text-slate-500">
                  Siswa ini belum mengajukan atau tergabung dalam project apa pun.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {studentProjects.map(
                  ({ project, member_role, invitation_status }) => {
                    const approvalMeta =
                      APPROVAL_STATUS_META[project.approval_status]
                    const workMeta = WORK_STATUS_META[project.status]
                    const inviteMeta =
                      INVITATION_STATUS_META[invitation_status]

                    return (
                      <div
                        key={project.id}
                        className="rounded-xl border border-slate-200 p-4 hover:border-[#23a455]/50 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <Link
                              href={`/teacher/projects/${project.id}`}
                              className="text-sm font-bold text-slate-900 hover:text-[#23a455] inline-flex items-center gap-1.5"
                            >
                              {project.name}
                              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {PROJECT_TYPE_LABELS[project.project_type]} ·{' '}
                              {project.platform} ·{' '}
                              {project.is_group
                                ? 'Project Kelompok'
                                : 'Project Individu'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              Peran:{' '}
                              {member_role === 'leader' ? 'Ketua' : 'Anggota'}
                            </span>
                            {member_role === 'member' && (
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${inviteMeta.badgeClass}`}
                              >
                                Undangan: {inviteMeta.label}
                              </span>
                            )}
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

                        <p className="mt-2 text-xs text-slate-600 line-clamp-2">
                          {project.description}
                        </p>
                      </div>
                    )
                  }
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
