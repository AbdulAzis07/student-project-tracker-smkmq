import { requireRole } from '@/lib/auth/session'
import { formatDurationCompact } from '@/lib/constants/pkl'
import { fetchPklLogbooksWithEvidence } from '@/lib/queries/pkl'
import { createAdminClient } from '@/lib/supabase/server'
import type { PklProfile, Profile } from '@/types/database.types'
import { TeacherPklClient } from '@/components/pkl/teacher-pkl-client'
import { BookOpenCheck, CheckCircle2, Clock, Users } from 'lucide-react'

export default async function TeacherPklPage() {
  await requireRole('teacher')
  const adminSupabase = createAdminClient()

  const [logbooks, { data: grade12Students }, { data: pklProfiles }] =
    await Promise.all([
      fetchPklLogbooksWithEvidence({ includeStudent: true }),
      adminSupabase
        .from('profiles')
        .select('id, full_name, class_name, major')
        .eq('role', 'student')
        .ilike('class_name', '%XII%')
        .order('full_name', { ascending: true })
        .returns<Array<Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>>>(),
      adminSupabase.from('pkl_profiles').select('*').returns<PklProfile[]>(),
    ])

  const pklProfilesByStudent: Record<string, PklProfile> = {}
  for (const p of pklProfiles ?? []) {
    pklProfilesByStudent[p.student_id] = p
  }

  const pendingCount = logbooks.filter((l) => l.review_status === 'pending').length
  const approvedCount = logbooks.filter((l) => l.review_status === 'approved').length
  const totalMinutes = logbooks.reduce((acc, l) => acc + l.duration_minutes, 0)
  const activeStudentsCount = new Set(logbooks.map((l) => l.student_id)).size

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          Monitoring &amp; Verifikasi Logbook PKL
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Pantau catatan harian, durasi kerja, dokumentasi kegiatan, dan verifikasi logbook PKL siswa Kelas XII.
        </p>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Siswa Aktif Mengisi</span>
            <Users className="h-4 w-4 text-[#23a455]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {activeStudentsCount}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {(grade12Students ?? []).length} Kelas XII
            </span>
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Menunggu Verifikasi</span>
            <BookOpenCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{pendingCount}</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Terverifikasi</span>
            <CheckCircle2 className="h-4 w-4 text-[#23a455]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{approvedCount}</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Jam Tercatat</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatDurationCompact(totalMinutes)}
          </p>
        </div>
      </div>

      <TeacherPklClient
        logbooks={logbooks}
        students={grade12Students ?? []}
        pklProfilesByStudent={pklProfilesByStudent}
      />
    </div>
  )
}
