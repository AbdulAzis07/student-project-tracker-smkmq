import Link from 'next/link'
import { ArrowLeft, FolderPlus } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { ProjectForm } from '@/components/projects/project-form'
import type { Profile } from '@/types/database.types'

export default async function NewProjectPage() {
  const { user } = await requireRole('student')
  const supabase = await createClient()

  // Ambil daftar siswa lain untuk pilihan undangan kelompok
  const { data: students } = await supabase
    .from('profiles')
    .select('id, full_name, class_name, major')
    .eq('role', 'student')
    .neq('id', user.id)
    .order('full_name', { ascending: true })
    .returns<Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>[]>()

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Daftar Project Saya
        </Link>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <FolderPlus className="h-6 w-6 text-[#23a455]" />
          Ajukan Project Baru
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Isi rincian project yang akan Anda kerjakan. Laporan progres baru dapat dikirim setelah pengajuan project disetujui Guru.
        </p>
      </div>

      <ProjectForm
        mode="create"
        availableStudents={students ?? []}
        cancelHref="/dashboard/projects"
      />
    </div>
  )
}
