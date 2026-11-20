import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Edit3, MessageSquareQuote, RotateCcw } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { getSingleProgressWithSignedUrls } from '@/lib/actions/progress'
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

  const [{ data: project }, targetProgress, { data: latestReview }] =
    await Promise.all([
      adminSupabase
        .from('projects')
        .select('*')
        .eq('id', id)
        .single<Project>(),
      getSingleProgressWithSignedUrls(id, progressId),
      adminSupabase
        .from('project_reviews')
        .select('note, decision')
        .eq('progress_update_id', progressId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<{ note: string | null; decision: string }>(),
    ])

  if (!project || !targetProgress) {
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
          {targetProgress.review_status === 'revision_requested'
            ? 'Perbaiki Laporan Progres (Revisi)'
            : 'Edit Laporan Progres Project'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Perbaiki judul, status pengerjaan, deskripsi, atau ganti bukti gambar laporan progres Anda selama laporan ini belum dikunci/disetujui oleh Guru.
        </p>
      </div>

      {/* Tampilkan langsung catatan revisi guru di halaman edit agar siswa tidak lupa */}
      {targetProgress.review_status === 'revision_requested' && (
        <div className="rounded-2xl bg-orange-50 border border-orange-200 p-5 space-y-2.5">
          <span className="text-xs font-bold text-orange-900 flex items-center gap-1.5">
            <RotateCcw className="h-4 w-4 text-orange-600" />
            Catatan Permintaan Revisi dari Guru
          </span>
          {latestReview?.note ? (
            <div className="rounded-xl bg-white border border-orange-200/80 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              <MessageSquareQuote className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
              <p>{latestReview.note}</p>
            </div>
          ) : (
            <p className="text-xs text-orange-800">
              Silakan perbaiki laporan di bawah ini lalu klik simpan untuk mengirim ulang ke antrean verifikasi Guru.
            </p>
          )}
        </div>
      )}

      <ProgressForm
        projectId={project.id}
        projectName={project.name}
        currentWorkStatus={project.status}
        mode="edit"
        initialProgress={{
          id: targetProgress.id,
          title: targetProgress.title,
          description: targetProgress.clean_description,
          status: targetProgress.status,
        }}
        initialEvidence={targetProgress.evidence}
      />
    </div>
  )
}
