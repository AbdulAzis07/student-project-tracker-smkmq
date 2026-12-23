import Link from 'next/link'
import { redirect } from 'next/navigation'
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
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
} from '@/components/ui/pagination'
import { DeleteStudentButton } from '@/components/students/delete-student-button'
import type { Profile } from '@/types/database.types'

interface StudentsPageProps {
  searchParams: Promise<{
    q?: string
    class_name?: string
    major?: string
    page?: string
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
  const requestedPage = Math.max(
    1,
    Number.parseInt(filters.page ?? '1', 10) || 1
  )

  const buildPageHref = (pg: number) => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (classFilter) params.set('class_name', classFilter)
    if (majorFilter) params.set('major', majorFilter)
    if (pg > 1) params.set('page', String(pg))
    const qs = params.toString()
    return qs ? `/teacher/students?${qs}` : '/teacher/students'
  }

  const adminSupabase = createAdminClient()

  const uniqueClasses = CLASS_SUGGESTIONS
  const uniqueMajors = MAJOR_SUGGESTIONS

  // Query profil siswa dengan filter database
  let query = adminSupabase
    .from('profiles')
    .select('*', { count: 'exact' })
    .eq('role', 'student')
    .order('full_name', { ascending: true })
    .range(
      (requestedPage - 1) * DEFAULT_PAGE_SIZE,
      requestedPage * DEFAULT_PAGE_SIZE - 1
    )

  if (q) {
    query = query.ilike('full_name', `%${q}%`)
  }
  if (classFilter) {
    query = query.eq('class_name', classFilter)
  }
  if (majorFilter) {
    query = query.eq('major', majorFilter)
  }

  const [
    { data: students, count: totalStudents, error: studentsError },
    { data: authUsersData },
    { data: memberships },
  ] =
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

  // Halaman di luar rentang (range melewati data) → kembali ke halaman pertama
  if (requestedPage > 1 && (studentsError || (students ?? []).length === 0)) {
    redirect(buildPageHref(1))
  }

  const studentList = students ?? []
  const total = totalStudents ?? studentList.length
  const totalPages = Math.max(1, Math.ceil(total / DEFAULT_PAGE_SIZE))
  // Halaman di luar rentang (mis. setelah hapus siswa): arahkan ke halaman terakhir
  if (requestedPage > totalPages) redirect(buildPageHref(totalPages))
  const currentPage = requestedPage

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Users className="h-6 w-6 text-brand" />
            Manajemen Akun Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola identitas akun siswa, kelas, jurusan, dan pantau keterlibatan project mereka.
          </p>
        </div>

        <Link
          href="/teacher/students/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-brand-hover transition-colors"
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
          <Search aria-hidden="true" className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            name="q"
            aria-label="Cari nama siswa"
            defaultValue={q}
            placeholder="Cari nama lengkap siswa..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <div>
          <select
            name="class_name"
            aria-label="Filter kelas"
            defaultValue={classFilter}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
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
            aria-label="Filter jurusan"
            defaultValue={majorFilter}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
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
            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover transition-colors shrink-0 cursor-pointer"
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
            <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-light flex items-center justify-center mb-3">
              <GraduationCap className="h-6 w-6 text-brand" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Belum ada data siswa yang cocok
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Tambahkan akun siswa baru agar siswa dapat mulai login dan mengajukan project individu maupun kelompok.
            </p>
            <Link
              href="/teacher/students/new"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-hover transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              Buat Akun Siswa Pertama
            </Link>
          </div>
        ) : (
          <>
          {/* Tampilan kartu untuk layar kecil (<640px) */}
          <ul className="divide-y divide-slate-100 sm:hidden">
            {studentList.map((student) => {
              const email = emailMap.get(student.id) ?? '-'
              const count = projectCountMap.get(student.id) ?? 0
              return (
                <li key={student.id} className="space-y-2.5 p-4">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {student.full_name}
                    </p>
                    <p className="mt-0.5 break-all font-mono text-xs text-slate-600">
                      {email}
                    </p>
                  </div>
                  <p className="text-sm text-slate-700">
                    {student.class_name || '-'} · {student.major || '-'} ·{' '}
                    <span className="font-semibold text-brand-dark">
                      {count} Project
                    </span>
                  </p>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/teacher/students/${student.id}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-brand hover:text-brand"
                    >
                      Detail & Edit
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <DeleteStudentButton
                      studentId={student.id}
                      studentName={student.full_name}
                      compact
                    />
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50/80">
                <tr>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Nama Siswa & Email
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Kelas
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Jurusan
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Project Diikuti
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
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
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-1 text-xs font-semibold text-brand-dark">
                          <FolderKanban className="h-3.5 w-3.5 text-brand" />
                          {count} Project
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/teacher/students/${student.id}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand transition-colors"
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

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={total}
            buildHref={buildPageHref}
            itemLabel="siswa"
          />
          </>
        )}
      </div>
    </div>
  )
}
