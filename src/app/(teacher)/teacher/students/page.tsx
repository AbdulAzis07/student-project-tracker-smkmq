import Link from 'next/link'
import {
  Users,
  UserPlus,
  RotateCcw,
  Search,
  FolderKanban,
  ChevronRight,
  GraduationCap,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { CLASS_SUGGESTIONS, MAJOR_SUGGESTIONS } from '@/lib/constants/project'
import { DeleteStudentButton } from '@/components/students/delete-student-button'
import type { Profile } from '@/types/database.types'

interface StudentsPageProps {
  searchParams: Promise<{
    q?: string
    class_name?: string
    major?: string
  }>
}

export default async function TeacherStudentsPage({
  searchParams,
}: StudentsPageProps) {
  await requireRole('teacher')
  const filters = await searchParams
  const q = (filters.q ?? '').trim()
  const classFilter = (filters.class_name ?? '').trim()
  const majorFilter = (filters.major ?? '').trim()

  const adminSupabase = createAdminClient()

  const uniqueClasses = CLASS_SUGGESTIONS
  const uniqueMajors = MAJOR_SUGGESTIONS

  // Query profil siswa dengan filter database
  let query = adminSupabase
    .from('profiles')
    .select('*')
    .eq('role', 'student')
    .order('full_name', { ascending: true })

  if (q) {
    query = query.ilike('full_name', `%${q}%`)
  }
  if (classFilter) {
    query = query.eq('class_name', classFilter)
  }
  if (majorFilter) {
    query = query.eq('major', majorFilter)
  }

  const [{ data: students }, { data: authUsersData }, { data: memberships }] =
    await Promise.all([
      query.returns<Profile[]>(),
      adminSupabase.auth.admin.listUsers({ perPage: 1000 }),
      adminSupabase
        .from('project_members')
        .select('user_id, invitation_status')
        .eq('invitation_status', 'accepted'),
    ])

  const emailMap = new Map<string, string>()
  authUsersData?.users?.forEach((u) => {
    if (u.email) emailMap.set(u.id, u.email)
  })

  const projectCountMap = new Map<string, number>()
  memberships?.forEach((m) => {
    projectCountMap.set(m.user_id, (projectCountMap.get(m.user_id) ?? 0) + 1)
  })

  const studentList = students ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Users className="h-6 w-6 text-[#23a455]" />
            Manajemen Akun Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola identitas akun siswa, kelas, jurusan, dan pantau keterlibatan project mereka.
          </p>
        </div>

        <Link
          href="/teacher/students/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#23a455] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1c8745] transition-colors"
        >
          <UserPlus className="h-4 w-4" />
          Tambah Akun Siswa
        </Link>
      </div>

      {/* Filter & Pencarian */}
      <form
        method="GET"
        className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3"
      >
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Cari nama lengkap siswa..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        <div>
          <select
            name="class_name"
            defaultValue={classFilter}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          >
            <option value="">Semua Kelas</option>
            {uniqueClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            name="major"
            defaultValue={majorFilter}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          >
            <option value="">Semua Jurusan</option>
            {uniqueMajors.map((mjr) => (
              <option key={mjr} value={mjr}>
                {mjr}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#23a455] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1c8745] transition-colors shrink-0 cursor-pointer"
          >
            Filter
          </button>
          {(q || classFilter || majorFilter) && (
            <Link
              href="/teacher/students"
              title="Reset filter"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Link>
          )}
        </div>
      </form>

      {/* Tabel Daftar Siswa */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {studentList.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-[#eaf8ef] flex items-center justify-center mb-3">
              <GraduationCap className="h-6 w-6 text-[#23a455]" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Belum ada data siswa yang cocok
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Tambahkan akun siswa baru agar siswa dapat mulai login dan mengajukan project individu maupun kelompok.
            </p>
            <Link
              href="/teacher/students/new"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              Buat Akun Siswa Pertama
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Nama Siswa & Email
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Kelas
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Jurusan
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Project Diikuti
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {studentList.map((student) => {
                  const email = emailMap.get(student.id) ?? '-'
                  const count = projectCountMap.get(student.id) ?? 0
                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">
                          {student.full_name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {email}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {student.class_name || '-'}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                        {student.major || '-'}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf8ef] px-2.5 py-1 text-xs font-semibold text-[#145e30]">
                          <FolderKanban className="h-3.5 w-3.5 text-[#23a455]" />
                          {count} Project
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/teacher/students/${student.id}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
                          >
                            Detail & Edit
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                          <DeleteStudentButton
                            studentId={student.id}
                            studentName={student.full_name}
                            compact
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
