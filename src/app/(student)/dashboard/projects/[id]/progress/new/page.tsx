import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, PlusCircle } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { ProgressForm } from '@/components/progress/progress-form'
import type { Project } from '@/types/database.types'

interface NewProgressPageProps {
  params: Promise<{ id: string }>
}

export default async function NewProgressPage({
  params,
}: NewProgressPageProps) {
  const { user } = await requireRole('student')
  const { id } = await params
  const adminSupabase = createAdminClient()

  const [{ data: project }, { data: membership }] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single<Project>(),
    adminSupabase
      .from('project_members')
      .select('invitation_status')
      .eq('project_id', id)
      .eq('user_id', user.id)
      .maybeSingle<{ invitation_status: string }>(),
  ])

  if (!project) {
    notFound()
  }

  const isAuthorizedMember =
    project.owner_id === user.id ||
    membership?.invitation_status === 'accepted'

  if (!isAuthorizedMember) {
    notFound()
  }

  // Pastikan hanya project yang sudah disetujui Guru yang bisa menerima laporan progres
  if (project.approval_status !== 'approved') {
    redirect(`/dashboard/projects/${project.id}`)
  }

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
          <PlusCircle className="h-6 w-6 text-[#23a455]" />
          Tambah Laporan Progres Project
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Setiap laporan progres akan dicatat sebagai entri baru di timeline tanpa menimpa laporan sebelumnya. Unggah foto atau screenshot bukti perubahan (maks. 1 MB per gambar).
        </p>
      </div>

      <ProgressForm
        projectId={project.id}
        projectName={project.name}
        currentWorkStatus={project.status}
      />
    </div>
  )
}
