import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Edit3 } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { getProjectTimelineWithSignedUrls } from '@/lib/actions/progress'
import { ProgressForm } from '@/components/progress/progress-form'
import type { Project } from '@/types/database.types'

interface EditProgressPageProps {
  params: Promise<{ id: string; progressId: string }>
}

export default async function EditProgressPage({
  params,
}: EditProgressPageProps) {
  const { user } = await requireRole('student')
  const { id, progressId } = await params
  const adminSupabase = createAdminClient()

  const [{ data: project }, timelineItems] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single<Project>(),
    getProjectTimelineWithSignedUrls(id),
  ])

  if (!project) {
    notFound()
  }

  const targetProgress = timelineItems.find((item) => item.id === progressId)
  if (!targetProgress) {
    notFound()
  }

  const canModify =
    targetProgress.submitted_by === user.id || project.owner_id === user.id

  if (!canModify) {
    notFound()
  }

  // Laporan yang sudah disetujui Guru tidak boleh diubah lagi
  if (targetProgress.review_status === 'approved') {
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
          <Edit3 className="h-6 w-6 text-[#23a455]" />
          Edit Laporan Progres Project
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Perbaiki judul, status pengerjaan, deskripsi, atau ganti bukti gambar laporan progres Anda selama laporan ini belum dikunci/disetujui oleh Guru.
        </p>
      </div>

      <ProgressForm
        projectId={project.id}
        projectName={project.name}
        currentWorkStatus={project.status}
        mode="edit"
        initialProgress={{
          id: targetProgress.id,
          title: targetProgress.title,
          description: targetProgress.description,
          status: targetProgress.status,
        }}
        initialEvidence={targetProgress.evidence}
      />
    </div>
  )
}
