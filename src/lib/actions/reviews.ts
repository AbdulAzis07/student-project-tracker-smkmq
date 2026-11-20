'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  bulkApproveProgressSchema,
  progressUpdateReviewSchema,
  projectSubmissionReviewSchema,
} from '@/lib/validations/review'
import {
  computeProgressFingerprint,
  unpackProgressDescription,
} from '@/lib/utils/progress-revision'
import {
  getSingleProgressWithSignedUrls,
  type TimelineProgressItem,
} from '@/lib/actions/progress'
import type {
  Profile,
  ProgressUpdate,
  Project,
  ProjectMember,
  ProjectReview,
} from '@/types/database.types'

export interface ReviewActionState {
  error?: string
  success?: string
  versionConflict?: boolean
}

export interface DrawerProgressDetailResult {
  error?: string
  item?: TimelineProgressItem
  project?: {
    id: string
    name: string
    platform: string
    is_group: boolean
  }
  reviews?: Array<
    ProjectReview & {
      reviewer: Pick<Profile, 'id' | 'full_name'> | null
    }
  >
}

export interface BulkApproveResult {
  error?: string
  success?: string
  approvedIds?: string[]
  skippedCount?: number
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
 * dengan proteksi optimistic locking (expected_fingerprint) agar isi yang disetujui
 * dijamin sama persis dengan versi yang dibaca Guru.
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
    expected_fingerprint:
      String(formData.get('expected_fingerprint') ?? '').trim() || undefined,
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Data verifikasi progres tidak valid.',
    }
  }

  const { project_id, progress_id, decision, note, expected_fingerprint } =
    parsed.data
  const adminSupabase = createAdminClient()

  // 1. Ambil versi terbaru laporan dari DB untuk proteksi versi (race-condition guard)
  const { data: currentProgress } = await adminSupabase
    .from('progress_updates')
    .select('id, title, description, status, review_status')
    .eq('id', progress_id)
    .eq('project_id', project_id)
    .maybeSingle<
      Pick<
        ProgressUpdate,
        'id' | 'title' | 'description' | 'status' | 'review_status'
      >
    >()

  if (!currentProgress) {
    return {
      error: 'Laporan progres ini tidak ditemukan atau baru saja dihapus siswa.',
      versionConflict: true,
    }
  }

  const currentFingerprint = computeProgressFingerprint(
    currentProgress.title,
    currentProgress.description,
    currentProgress.status
  )

  if (expected_fingerprint && expected_fingerprint !== currentFingerprint) {
    return {
      error:
        'Isi laporan ini baru saja diubah oleh siswa saat Anda sedang memeriksanya. Muat ulang laporan untuk memeriksa versi terbaru sebelum memberikan keputusan.',
      versionConflict: true,
    }
  }

  const nowIso = new Date().toISOString()

  // 2. Perbarui status review di tabel progress_updates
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

  // 3. Catat riwayat review di tabel project_reviews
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
  revalidatePath(`/teacher/projects/${project_id}`)
  revalidatePath(`/dashboard/projects/${project_id}`)

  return {
    success:
      decision === 'approved'
        ? 'Laporan progres berhasil disetujui!'
        : 'Permintaan revisi progres beserta catatan berhasil dikirim ke siswa.',
  }
}

/**
 * Mengambil detail lengkap 1 laporan progres (termasuk Signed URL bukti gambar & riwayat review)
 * untuk ditampilkan di panel/drawer verifikasi langsung pada halaman /teacher/reviews.
 */
export async function getProgressReviewDetailAction(
  projectId: string,
  progressId: string
): Promise<DrawerProgressDetailResult> {
  await requireRole('teacher')
  const adminSupabase = createAdminClient()

  const [item, { data: project }, { data: rawReviews }] = await Promise.all([
    getSingleProgressWithSignedUrls(projectId, progressId),
    adminSupabase
      .from('projects')
      .select('id, name, platform, is_group')
      .eq('id', projectId)
      .maybeSingle<{
        id: string
        name: string
        platform: string
        is_group: boolean
      }>(),
    adminSupabase
      .from('project_reviews')
      .select(
        `
        *,
        reviewer:reviewer_id (id, full_name)
      `
      )
      .eq('progress_update_id', progressId)
      .order('created_at', { ascending: false }),
  ])

  if (!item || !project) {
    return { error: 'Laporan progres tidak ditemukan atau telah dihapus siswa.' }
  }

  const reviews = (rawReviews ?? []).map((r) => {
    const revProf = Array.isArray(r.reviewer) ? r.reviewer[0] : r.reviewer
    return {
      ...(r as ProjectReview),
      reviewer: (revProf as Pick<Profile, 'id' | 'full_name'> | null) ?? null,
    }
  })

  return { item, project, reviews }
}

/**
 * Setujui massal khusus untuk laporan berstatus 'pending' yang bukti gambar dan keterangannya lengkap,
 * serta fingerprint kontennya cocok dengan versi yang terakhir ditampilkan.
 */
export async function bulkApproveCompleteProgressAction(
  rawItems: Array<{
    progress_id: string
    project_id: string
    expected_fingerprint: string
  }>
): Promise<BulkApproveResult> {
  const { user } = await requireRole('teacher')

  const parsed = bulkApproveProgressSchema.safeParse({ items: rawItems })
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        'Daftar laporan untuk persetujuan massal tidak valid.',
    }
  }

  const adminSupabase = createAdminClient()
  const ids = parsed.data.items.map((it) => it.progress_id)
  const expectedMap = new Map(
    parsed.data.items.map((it) => [it.progress_id, it])
  )

  const { data: rows, error: fetchErr } = await adminSupabase
    .from('progress_updates')
    .select(
      `
      id,
      project_id,
      title,
      description,
      status,
      review_status,
      progress_evidence (id)
    `
    )
    .in('id', ids)

  if (fetchErr || !rows) {
    return {
      error: `Gagal memeriksa laporan di server: ${fetchErr?.message ?? 'Unknown error'}`,
    }
  }

  const eligibleRows: Array<{ id: string; project_id: string }> = []
  let skippedCount = 0

  for (const row of rows) {
    const expected = expectedMap.get(row.id as string)
    if (!expected) continue

    const evidenceCount = Array.isArray(row.progress_evidence)
      ? row.progress_evidence.length
      : 0
    const { cleanDescription } = unpackProgressDescription(
      row.description as string
    )
    const currentFp = computeProgressFingerprint(
      row.title as string,
      row.description as string,
      row.status as string
    )

    const isEligible =
      row.review_status === 'pending' &&
      evidenceCount >= 1 &&
      cleanDescription.trim().length >= 10 &&
      currentFp === expected.expected_fingerprint

    if (isEligible) {
      eligibleRows.push({
        id: row.id as string,
        project_id: row.project_id as string,
      })
    } else {
      skippedCount++
    }
  }

  // Hitung juga jika ada ID yang ternyata sudah dihapus siswa
  skippedCount += ids.length - rows.length

  if (eligibleRows.length === 0) {
    return {
      error:
        'Tidak ada laporan yang memenuhi syarat persetujuan massal (status menunggu, memiliki bukti gambar, keterangan lengkap, dan tidak baru diubah siswa).',
      skippedCount,
    }
  }

  const nowIso = new Date().toISOString()
  const approvedIds = eligibleRows.map((r) => r.id)

  const { error: updateErr } = await adminSupabase
    .from('progress_updates')
    .update({
      review_status: 'approved',
      reviewed_by: user.id,
      reviewed_at: nowIso,
    })
    .in('id', approvedIds)

  if (updateErr) {
    return {
      error: `Gagal menyetujui laporan secara massal: ${updateErr.message}`,
    }
  }

  await adminSupabase.from('project_reviews').insert(
    eligibleRows.map((r) => ({
      project_id: r.project_id,
      progress_update_id: r.id,
      reviewer_id: user.id,
      review_type: 'progress_update' as const,
      decision: 'approved' as const,
      note: 'Laporan progres disetujui secara massal oleh Guru Pengelola (bukti gambar dan keterangan lengkap).',
    }))
  )

  revalidatePath('/teacher')
  revalidatePath('/teacher/reviews')
  const uniqueProjectIds = Array.from(
    new Set(eligibleRows.map((r) => r.project_id))
  )
  for (const pid of uniqueProjectIds) {
    revalidatePath(`/teacher/projects/${pid}`)
    revalidatePath(`/dashboard/projects/${pid}`)
  }

  return {
    success:
      skippedCount > 0
        ? `${eligibleRows.length} laporan lengkap berhasil disetujui! (${skippedCount} laporan dilewati karena tidak lengkap atau baru saja diubah siswa).`
        : `${eligibleRows.length} laporan yang bukti dan keterangannya lengkap berhasil disetujui sekaligus!`,
    approvedIds,
    skippedCount,
  }
}
