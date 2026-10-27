'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  progressUpdateReviewSchema,
  projectSubmissionReviewSchema,
} from '@/lib/validations/review'
import type { Project, ProjectMember } from '@/types/database.types'

export interface ReviewActionState {
  error?: string
  success?: string
}

export async function reviewProjectSubmissionAction(
  _prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  const { user } = await requireRole('teacher')

  const parsed = projectSubmissionReviewSchema.safeParse({
    project_id: String(formData.get('project_id') ?? ''),
    decision: String(formData.get('decision') ?? ''),
    note: String(formData.get('note') ?? ''),
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Data keputusan review tidak valid.',
    }
  }

  const { project_id, decision, note } = parsed.data
  const adminSupabase = createAdminClient()

  // 1. Ambil project & daftar anggota
  const [{ data: project }, { data: members }] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', project_id)
      .single<Project>(),
    adminSupabase
      .from('project_members')
      .select('*')
      .eq('project_id', project_id)
      .returns<ProjectMember[]>(),
  ])

  if (!project) {
    return { error: 'Project tidak ditemukan.' }
  }

  const memberList = members ?? []

  // 2. Validasi aturan persetujuan project kelompok:
  // Jika Guru memilih 'approved', pastikan untuk project kelompok seluruh anggota sudah 'accepted'
  if (decision === 'approved' && project.is_group) {
    const invitedMembers = memberList.filter((m) => m.member_role === 'member')
    if (invitedMembers.length === 0) {
      return {
        error:
          'Project kelompok wajib memiliki minimal 1 anggota selain ketua sebelum dapat disetujui.',
      }
    }

    const allAccepted = invitedMembers.every(
      (m) => m.invitation_status === 'accepted'
    )
    if (!allAccepted) {
      return {
        error:
          'Project kelompok belum dapat disetujui karena masih ada anggota yang belum menerima atau menolak undangan.',
      }
    }
  }

  // 3. Perbarui status persetujuan pada tabel projects
  const nowIso = new Date().toISOString()
  const updatePayload =
    decision === 'approved'
      ? {
          approval_status: 'approved' as const,
          approved_by: user.id,
          approved_at: nowIso,
        }
      : {
          approval_status: decision,
          approved_by: null,
          approved_at: null,
        }

  const { error: updateError } = await adminSupabase
    .from('projects')
    .update(updatePayload)
    .eq('id', project_id)

  if (updateError) {
    return {
      error: `Gagal memperbarui status project: ${updateError.message}`,
    }
  }

  // 4. Catat riwayat keputusan di tabel project_reviews (tidak menimpa review lama)
  const finalNote =
    note && note.trim().length > 0
      ? note.trim()
      : decision === 'approved'
        ? 'Pengajuan project disetujui oleh Guru Pengelola.'
        : null

  const { error: reviewError } = await adminSupabase
    .from('project_reviews')
    .insert({
      project_id,
      progress_update_id: null,
      reviewer_id: user.id,
      review_type: 'project_submission',
      decision,
      note: finalNote,
    })

  if (reviewError) {
    return {
      error: `Status project berubah, namun gagal mencatat riwayat review: ${reviewError.message}`,
    }
  }

  revalidatePath('/teacher')
  revalidatePath('/teacher/approvals')
  revalidatePath('/teacher/projects')
  revalidatePath(`/teacher/projects/${project_id}`)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
  revalidatePath(`/dashboard/projects/${project_id}`)

  const labelMap = {
    approved: 'Project berhasil disetujui dan sekarang telah aktif!',
    revision_requested:
      'Permintaan revisi beserta catatan berhasil dikirim kepada siswa.',
    rejected: 'Pengajuan project telah ditolak.',
  }

  return {
    success: labelMap[decision],
  }
}

/**
 * Guru memverifikasi satu laporan progres siswa (Setujui atau Minta Revisi Progres)
 */
export async function reviewProgressUpdateAction(
  _prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  const { user } = await requireRole('teacher')

  const parsed = progressUpdateReviewSchema.safeParse({
    project_id: String(formData.get('project_id') ?? ''),
    progress_id: String(formData.get('progress_id') ?? ''),
    decision: String(formData.get('decision') ?? ''),
    note: String(formData.get('note') ?? ''),
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Data verifikasi progres tidak valid.',
    }
  }

  const { project_id, progress_id, decision, note } = parsed.data
  const adminSupabase = createAdminClient()
  const nowIso = new Date().toISOString()

  // 1. Perbarui status review di tabel progress_updates
  const { error: updateError } = await adminSupabase
    .from('progress_updates')
    .update({
      review_status: decision,
      reviewed_by: user.id,
      reviewed_at: nowIso,
    })
    .eq('id', progress_id)
    .eq('project_id', project_id)

  if (updateError) {
    return {
      error: `Gagal memperbarui status verifikasi: ${updateError.message}`,
    }
  }

  // 2. Catat riwayat review di tabel project_reviews
  const finalNote =
    note && note.trim().length > 0
      ? note.trim()
      : decision === 'approved'
        ? 'Laporan progres disetujui oleh Guru Pengelola.'
        : null

  const { error: reviewError } = await adminSupabase
    .from('project_reviews')
    .insert({
      project_id,
      progress_update_id: progress_id,
      reviewer_id: user.id,
      review_type: 'progress_update',
      decision,
      note: finalNote,
    })

  if (reviewError) {
    return {
      error: `Status progres berubah, namun gagal mencatat riwayat verifikasi: ${reviewError.message}`,
    }
  }

  revalidatePath('/teacher')
  revalidatePath('/teacher/reviews')
  revalidatePath('/teacher/projects')
  revalidatePath(`/teacher/projects/${project_id}`)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
  revalidatePath(`/dashboard/projects/${project_id}`)

  return {
    success:
      decision === 'approved'
        ? 'Laporan progres berhasil disetujui!'
        : 'Permintaan revisi progres beserta catatan berhasil dikirim ke siswa.',
  }
}
