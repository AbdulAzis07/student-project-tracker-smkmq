'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  createProgressSchema,
  MAX_IMAGES_PER_PROGRESS,
  updateProgressSchema,
  validateServerEvidenceFile,
} from '@/lib/validations/progress'
import {
  computeProgressFingerprint,
  packProgressDescription,
  unpackProgressDescription,
  type ProgressRevisionMeta,
} from '@/lib/utils/progress-revision'
import type {
  AllowedImageMimeType,
  Profile,
  ProgressEvidence,
  ProgressUpdate,
  Project,
} from '@/types/database.types'

export interface ProgressActionState {
  error?: string
}

export interface TimelineEvidenceItem extends ProgressEvidence {
  signed_url: string | null
}

export interface TimelineProgressItem extends ProgressUpdate {
  clean_description: string
  revision_meta: ProgressRevisionMeta | null
  fingerprint: string
  submitter: Pick<
    Profile,
    'id' | 'full_name' | 'class_name' | 'major'
  > | null
  reviewer: Pick<Profile, 'id' | 'full_name'> | null
  evidence: TimelineEvidenceItem[]
}

const MIME_TO_EXT: Record<AllowedImageMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function createProgressUpdateAction(
  _prevState: ProgressActionState,
  formData: FormData
): Promise<ProgressActionState> {
  const { user } = await requireRole('student')

  const parsed = createProgressSchema.safeParse({
    project_id: String(formData.get('project_id') ?? ''),
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
    status: String(formData.get('status') ?? ''),
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Data laporan progres tidak valid.',
    }
  }

  const { project_id, title, description, status } = parsed.data
  const adminSupabase = createAdminClient()

  // 1. Periksa project & keanggotaan siswa di server
  const [{ data: project }, { data: membership }] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', project_id)
      .single<Project>(),
    adminSupabase
      .from('project_members')
      .select('invitation_status')
      .eq('project_id', project_id)
      .eq('user_id', user.id)
      .maybeSingle<{ invitation_status: string }>(),
  ])

  if (!project) {
    return { error: 'Project tidak ditemukan.' }
  }

  const isAuthorizedMember =
    project.owner_id === user.id ||
    membership?.invitation_status === 'accepted'

  if (!isAuthorizedMember) {
    return {
      error:
        'Anda tidak memiliki hak akses sebagai anggota aktif pada project ini.',
    }
  }

  if (project.approval_status !== 'approved') {
    return {
      error:
        'Laporan progres belum dapat dikirim karena pengajuan project belum disetujui Guru.',
    }
  }

  // 2. Ambil dan validasi seluruh file bukti gambar di Backend (maks. 1 MB per gambar)
  const rawFiles = formData
    .getAll('evidence_files')
    .filter((item): item is File => item instanceof File && item.size > 0)

  const rawCaptions = formData
    .getAll('evidence_captions')
    .map((c) => String(c ?? '').trim())

  if (rawFiles.length === 0) {
    return {
      error:
        'Unggah minimal 1 gambar bukti progres (JPG, PNG, atau WebP, maks. 1 MB per gambar).',
    }
  }

  if (rawFiles.length > MAX_IMAGES_PER_PROGRESS) {
    return {
      error: `Maksimal ${MAX_IMAGES_PER_PROGRESS} gambar dalam satu laporan progres.`,
    }
  }

  const validatedFiles: Array<{
    buffer: Uint8Array
    mime: AllowedImageMimeType
    size: number
    caption: string | null
  }> = []

  for (let i = 0; i < rawFiles.length; i++) {
    const file = rawFiles[i]
    const validation = await validateServerEvidenceFile(file)
    if (!validation.valid || !validation.detectedMime || !validation.buffer) {
      return {
        error: validation.error ?? 'File bukti gambar tidak valid.',
      }
    }

    validatedFiles.push({
      buffer: validation.buffer,
      mime: validation.detectedMime,
      size: file.size,
      caption: rawCaptions[i] ? rawCaptions[i] : null,
    })
  }

  // 3. Buat record laporan baru di progress_updates (tanpa menimpa laporan sebelumnya)
  const { data: createdUpdate, error: updateInsertError } = await adminSupabase
    .from('progress_updates')
    .insert({
      project_id,
      submitted_by: user.id,
      title,
      description,
      status,
      review_status: 'pending',
    })
    .select('id')
    .single<{ id: string }>()

  if (updateInsertError || !createdUpdate) {
    return {
      error: `Gagal menyimpan laporan progres: ${updateInsertError?.message ?? 'Unknown error'}`,
    }
  }

  const progressUpdateId = createdUpdate.id
  const uploadedPaths: string[] = []
  const evidenceRows: Array<{
    progress_update_id: string
    storage_path: string
    caption: string | null
    mime_type: AllowedImageMimeType
    file_size: number
  }> = []

  // 4. Unggah setiap gambar ke Supabase Storage privat 'project-evidence'
  // Struktur path sesuai Bab 7.7: <project-id>/<progress-update-id>/<unique-file-name>.<ext>
  for (const item of validatedFiles) {
    const ext = MIME_TO_EXT[item.mime]
    const storagePath = `${project_id}/${progressUpdateId}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await adminSupabase.storage
      .from('project-evidence')
      .upload(storagePath, item.buffer, {
        contentType: item.mime,
        upsert: false,
      })

    if (uploadError) {
      // Rollback jika ada file yang gagal diunggah
      if (uploadedPaths.length > 0) {
        await adminSupabase.storage
          .from('project-evidence')
          .remove(uploadedPaths)
      }
      await adminSupabase
        .from('progress_updates')
        .delete()
        .eq('id', progressUpdateId)

      return {
        error: `Gagal mengunggah gambar ke Storage: ${uploadError.message}`,
      }
    }

    uploadedPaths.push(storagePath)
    evidenceRows.push({
      progress_update_id: progressUpdateId,
      storage_path: storagePath,
      caption: item.caption,
      mime_type: item.mime,
      file_size: item.size,
    })
  }

  // 5. Simpan metadata bukti gambar ke tabel progress_evidence
  const { error: evidenceInsertError } = await adminSupabase
    .from('progress_evidence')
    .insert(evidenceRows)

  if (evidenceInsertError) {
    await adminSupabase.storage.from('project-evidence').remove(uploadedPaths)
    await adminSupabase
      .from('progress_updates')
      .delete()
      .eq('id', progressUpdateId)

    return {
      error: `Gagal menyimpan metadata bukti gambar: ${evidenceInsertError.message}`,
    }
  }

  // 6. Sinkronkan status pengerjaan terkini pada tabel projects
  await adminSupabase
    .from('projects')
    .update({ status })
    .eq('id', project_id)

  revalidatePath(`/dashboard/projects/${project_id}`)
  revalidatePath('/dashboard/projects')
  revalidatePath('/dashboard')
  revalidatePath(`/teacher/projects/${project_id}`)
  revalidatePath('/teacher/projects')
  revalidatePath('/teacher/reviews')
  revalidatePath('/teacher')

  redirect(`/dashboard/projects/${project_id}`)
}

/**
 * Mengedit laporan progres (Judul, Status Pengerjaan, Deskripsi, Caption, Hapus/Tambah Gambar)
 * Selama laporan belum berstatus 'approved' oleh Guru.
 */
export async function updateProgressUpdateAction(
  _prevState: ProgressActionState,
  formData: FormData
): Promise<ProgressActionState> {
  const { user } = await requireRole('student')

  const parsed = updateProgressSchema.safeParse({
    progress_id: String(formData.get('progress_id') ?? ''),
    project_id: String(formData.get('project_id') ?? ''),
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
    status: String(formData.get('status') ?? ''),
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Data laporan progres tidak valid.',
    }
  }

  const { progress_id, project_id, title, description, status } = parsed.data
  const adminSupabase = createAdminClient()

  // 1. Ambil data project dan laporan progres yang akan diedit
  const [
    { data: project },
    { data: progressUpdate },
    { data: existingEvidence },
  ] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', project_id)
      .single<Project>(),
    adminSupabase
      .from('progress_updates')
      .select('*')
      .eq('id', progress_id)
      .eq('project_id', project_id)
      .single<ProgressUpdate>(),
    adminSupabase
      .from('progress_evidence')
      .select('*')
      .eq('progress_update_id', progress_id)
      .returns<ProgressEvidence[]>(),
  ])

  if (!project || !progressUpdate) {
    return { error: 'Laporan progres atau project tidak ditemukan.' }
  }

  const canModify =
    progressUpdate.submitted_by === user.id || project.owner_id === user.id

  if (!canModify) {
    return {
      error:
        'Hanya pengirim laporan progres ini atau Ketua Project yang dapat mengubahnya.',
    }
  }

  if (progressUpdate.review_status === 'approved') {
    return {
      error:
        'Laporan progres yang sudah disetujui Guru tidak dapat diubah lagi.',
    }
  }

  // 2. Periksa bukti gambar lama yang dipertahankan vs dihapus
  const keptIds = formData
    .getAll('kept_evidence_ids')
    .map((id) => String(id ?? '').trim())
    .filter(Boolean)
  const keptCaptions = formData
    .getAll('kept_evidence_captions')
    .map((c) => String(c ?? '').trim())

  const keptCaptionMap = new Map<string, string | null>()
  keptIds.forEach((id, idx) => {
    keptCaptionMap.set(id, keptCaptions[idx] ? keptCaptions[idx] : null)
  })

  const currentEvList = existingEvidence ?? []
  const keptEvidenceRows = currentEvList.filter((ev) => keptIds.includes(ev.id))
  const removedEvidenceRows = currentEvList.filter(
    (ev) => !keptIds.includes(ev.id)
  )

  // 3. Periksa file bukti gambar baru (jika ada)
  const rawNewFiles = formData
    .getAll('evidence_files')
    .filter((item): item is File => item instanceof File && item.size > 0)
  const rawNewCaptions = formData
    .getAll('evidence_captions')
    .map((c) => String(c ?? '').trim())

  const totalImagesAfterEdit = keptEvidenceRows.length + rawNewFiles.length
  if (totalImagesAfterEdit === 0) {
    return {
      error:
        'Laporan progres wajib memiliki minimal 1 bukti gambar. Tambahkan gambar baru jika Anda menghapus gambar sebelumnya.',
    }
  }

  if (totalImagesAfterEdit > MAX_IMAGES_PER_PROGRESS) {
    return {
      error: `Total bukti gambar maksimal ${MAX_IMAGES_PER_PROGRESS} gambar per laporan progres.`,
    }
  }

  const validatedNewFiles: Array<{
    buffer: Uint8Array
    mime: AllowedImageMimeType
    size: number
    caption: string | null
  }> = []

  for (let i = 0; i < rawNewFiles.length; i++) {
    const file = rawNewFiles[i]
    const validation = await validateServerEvidenceFile(file)
    if (!validation.valid || !validation.detectedMime || !validation.buffer) {
      return {
        error: validation.error ?? 'File bukti gambar baru tidak valid.',
      }
    }

    validatedNewFiles.push({
      buffer: validation.buffer,
      mime: validation.detectedMime,
      size: file.size,
      caption: rawNewCaptions[i] ? rawNewCaptions[i] : null,
    })
  }

  // 4. Unggah gambar baru (jika ada) ke Storage privat
  const newlyUploadedPaths: string[] = []
  const newEvidenceRows: Array<{
    progress_update_id: string
    storage_path: string
    caption: string | null
    mime_type: AllowedImageMimeType
    file_size: number
  }> = []

  for (const item of validatedNewFiles) {
    const ext = MIME_TO_EXT[item.mime]
    const storagePath = `${project_id}/${progress_id}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await adminSupabase.storage
      .from('project-evidence')
      .upload(storagePath, item.buffer, {
        contentType: item.mime,
        upsert: false,
      })

    if (uploadError) {
      if (newlyUploadedPaths.length > 0) {
        await adminSupabase.storage
          .from('project-evidence')
          .remove(newlyUploadedPaths)
      }
      return {
        error: `Gagal mengunggah gambar baru: ${uploadError.message}`,
      }
    }

    newlyUploadedPaths.push(storagePath)
    newEvidenceRows.push({
      progress_update_id: progress_id,
      storage_path: storagePath,
      caption: item.caption,
      mime_type: item.mime,
      file_size: item.size,
    })
  }

  if (newEvidenceRows.length > 0) {
    const { error: insertEvErr } = await adminSupabase
      .from('progress_evidence')
      .insert(newEvidenceRows)

    if (insertEvErr) {
      await adminSupabase.storage
        .from('project-evidence')
        .remove(newlyUploadedPaths)
      return {
        error: `Gagal menyimpan metadata gambar baru: ${insertEvErr.message}`,
      }
    }
  }

  // 5 & 6. Hapus gambar lama yang dibuang & perbarui caption secara paralel agar cepat
  const cleanupAndCaptionTasks: PromiseLike<unknown>[] = []

  if (removedEvidenceRows.length > 0) {
    const removedPaths = removedEvidenceRows.map((r) => r.storage_path)
    const removedIds = removedEvidenceRows.map((r) => r.id)
    cleanupAndCaptionTasks.push(
      adminSupabase.storage.from('project-evidence').remove(removedPaths),
      adminSupabase.from('progress_evidence').delete().in('id', removedIds)
    )
  }

  for (const ev of keptEvidenceRows) {
    const updatedCaption = keptCaptionMap.get(ev.id) ?? null
    if (updatedCaption !== ev.caption) {
      cleanupAndCaptionTasks.push(
        adminSupabase
          .from('progress_evidence')
          .update({ caption: updatedCaption })
          .eq('id', ev.id)
      )
    }
  }

  // 7. Catat jejak revisi (label Direvisi, waktu kirim ulang, dan snapshot isi lama vs baru)
  const { cleanDescription: prevCleanDescription, revisionMeta: prevMeta } =
    unpackProgressDescription(progressUpdate.description)

  const contentChanged =
    progressUpdate.title.trim() !== title.trim() ||
    prevCleanDescription.trim() !== description.trim() ||
    progressUpdate.status !== status ||
    newEvidenceRows.length > 0 ||
    removedEvidenceRows.length > 0

  const nextRevisionMeta: ProgressRevisionMeta | null =
    contentChanged || progressUpdate.review_status === 'revision_requested'
      ? {
          revisionCount: (prevMeta?.revisionCount ?? 0) + 1,
          revisedAt: new Date().toISOString(),
          previousTitle: progressUpdate.title,
          previousDescription: prevCleanDescription,
          previousStatus: progressUpdate.status,
        }
      : prevMeta

  const packedDescription = packProgressDescription(
    description,
    nextRevisionMeta
  )

  const [, updateResult] = await Promise.all([
    cleanupAndCaptionTasks.length > 0
      ? Promise.all(cleanupAndCaptionTasks)
      : Promise.resolve(),
    adminSupabase
      .from('progress_updates')
      .update({
        title,
        description: packedDescription,
        status,
        review_status: 'pending',
      })
      .eq('id', progress_id),
  ])

  if (updateResult.error) {
    return {
      error: `Gagal memperbarui laporan progres: ${updateResult.error.message}`,
    }
  }

  // 8. Sinkronkan status pengerjaan terkini pada tabel projects hanya jika ini laporan terbaru
  const { data: latestProgress } = await adminSupabase
    .from('progress_updates')
    .select('id, status')
    .eq('project_id', project_id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; status: Project['status'] }>()

  if (latestProgress && latestProgress.status !== project.status) {
    await adminSupabase
      .from('projects')
      .update({ status: latestProgress.status })
      .eq('id', project_id)
  }

  revalidatePath(`/dashboard/projects/${project_id}`)
  revalidatePath(`/teacher/projects/${project_id}`)
  revalidatePath('/teacher/reviews')

  redirect(`/dashboard/projects/${project_id}`)
}

/**
 * Menghapus laporan progres yang salah dikirim (hanya jika belum 'approved' oleh Guru).
 */
export async function deleteProgressUpdateAction(
  formData: FormData
): Promise<void> {
  const { user } = await requireRole('student')
  const progress_id = String(formData.get('progress_id') ?? '')
  const project_id = String(formData.get('project_id') ?? '')

  if (!progress_id || !project_id) return

  const adminSupabase = createAdminClient()

  const [
    { data: project },
    { data: progressUpdate },
    { data: existingEvidence },
  ] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', project_id)
      .single<Project>(),
    adminSupabase
      .from('progress_updates')
      .select('*')
      .eq('id', progress_id)
      .eq('project_id', project_id)
      .single<ProgressUpdate>(),
    adminSupabase
      .from('progress_evidence')
      .select('storage_path')
      .eq('progress_update_id', progress_id)
      .returns<Pick<ProgressEvidence, 'storage_path'>[]>(),
  ])

  if (!project || !progressUpdate) return

  const canDelete =
    progressUpdate.submitted_by === user.id || project.owner_id === user.id

  if (!canDelete || progressUpdate.review_status === 'approved') {
    return
  }

  const pathsToRemove = (existingEvidence ?? [])
    .map((e) => e.storage_path)
    .filter(Boolean)

  if (pathsToRemove.length > 0) {
    await adminSupabase.storage.from('project-evidence').remove(pathsToRemove)
  }

  await adminSupabase.from('progress_updates').delete().eq('id', progress_id)

  // Sinkronkan status pengerjaan project ke laporan terakhir yang tersisa
  const { data: latestRemaining } = await adminSupabase
    .from('progress_updates')
    .select('status')
    .eq('project_id', project_id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ status: Project['status'] }>()

  await adminSupabase
    .from('projects')
    .update({ status: latestRemaining?.status ?? 'planned' })
    .eq('id', project_id)

  revalidatePath(`/dashboard/projects/${project_id}`)
  revalidatePath('/dashboard/projects')
  revalidatePath('/dashboard')
  revalidatePath(`/teacher/projects/${project_id}`)
  revalidatePath('/teacher/projects')
  revalidatePath('/teacher/reviews')
  revalidatePath('/teacher')
}

/**
 * Mengambil seluruh riwayat laporan progres suatu project beserta Signed URL
 * untuk setiap gambar dari bucket privat 'project-evidence'.
 */
export async function getProjectTimelineWithSignedUrls(
  projectId: string
): Promise<TimelineProgressItem[]> {
  const adminSupabase = createAdminClient()

  const { data: updates } = await adminSupabase
    .from('progress_updates')
    .select(
      `
      *,
      submitter:submitted_by (id, full_name, class_name, major),
      reviewer:reviewed_by (id, full_name),
      progress_evidence (*)
    `
    )
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (!updates || updates.length === 0) {
    return []
  }

  // Kumpulkan seluruh storage_path untuk dibuatkan Signed URL sekaligus
  const allPaths: string[] = []
  for (const u of updates) {
    const evList = Array.isArray(u.progress_evidence)
      ? u.progress_evidence
      : []
    for (const ev of evList) {
      if (ev.storage_path) {
        allPaths.push(ev.storage_path as string)
      }
    }
  }

  const signedUrlMap = new Map<string, string>()
  if (allPaths.length > 0) {
    const { data: signedData } = await adminSupabase.storage
      .from('project-evidence')
      .createSignedUrls(allPaths, 60 * 60) // Berlaku 1 jam (3600 detik)

    signedData?.forEach((item) => {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl)
      }
    })
  }

  return updates.map((u) => {
    const subProf = Array.isArray(u.submitter) ? u.submitter[0] : u.submitter
    const revProf = Array.isArray(u.reviewer) ? u.reviewer[0] : u.reviewer
    const rawEv = (
      Array.isArray(u.progress_evidence) ? u.progress_evidence : []
    ) as ProgressEvidence[]

    const evidenceWithUrls: TimelineEvidenceItem[] = rawEv.map((ev) => ({
      ...ev,
      signed_url: signedUrlMap.get(ev.storage_path) ?? null,
    }))

    const rawDescription = u.description as string
    const { cleanDescription, revisionMeta } =
      unpackProgressDescription(rawDescription)
    const fingerprint = computeProgressFingerprint(
      u.title as string,
      rawDescription,
      u.status as string
    )

    return {
      id: u.id as string,
      project_id: u.project_id as string,
      submitted_by: u.submitted_by as string,
      title: u.title as string,
      description: rawDescription,
      clean_description: cleanDescription,
      revision_meta: revisionMeta,
      fingerprint,
      status: u.status,
      review_status: u.review_status,
      reviewed_by: u.reviewed_by as string | null,
      reviewed_at: u.reviewed_at as string | null,
      created_at: u.created_at as string,
      submitter:
        (subProf as Pick<
          Profile,
          'id' | 'full_name' | 'class_name' | 'major'
        > | null) ?? null,
      reviewer: (revProf as Pick<Profile, 'id' | 'full_name'> | null) ?? null,
      evidence: evidenceWithUrls,
    }
  })
}

/**
 * Mengambil SATU laporan progres beserta Signed URL bukti gambarnya saja (ringan & cepat).
 */
export async function getSingleProgressWithSignedUrls(
  projectId: string,
  progressId: string
): Promise<TimelineProgressItem | null> {
  const adminSupabase = createAdminClient()

  const { data: u } = await adminSupabase
    .from('progress_updates')
    .select(
      `
      *,
      submitter:submitted_by (id, full_name, class_name, major),
      reviewer:reviewed_by (id, full_name),
      progress_evidence (*)
    `
    )
    .eq('id', progressId)
    .eq('project_id', projectId)
    .maybeSingle()

  if (!u) return null

  const rawEv = (
    Array.isArray(u.progress_evidence) ? u.progress_evidence : []
  ) as ProgressEvidence[]

  const paths = rawEv.map((ev) => ev.storage_path).filter(Boolean)
  const signedUrlMap = new Map<string, string>()

  if (paths.length > 0) {
    const { data: signedData } = await adminSupabase.storage
      .from('project-evidence')
      .createSignedUrls(paths, 60 * 60)

    signedData?.forEach((item) => {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl)
      }
    })
  }

  const subProf = Array.isArray(u.submitter) ? u.submitter[0] : u.submitter
  const revProf = Array.isArray(u.reviewer) ? u.reviewer[0] : u.reviewer
  const rawDescription = u.description as string
  const { cleanDescription, revisionMeta } =
    unpackProgressDescription(rawDescription)
  const fingerprint = computeProgressFingerprint(
    u.title as string,
    rawDescription,
    u.status as string
  )

  return {
    id: u.id as string,
    project_id: u.project_id as string,
    submitted_by: u.submitted_by as string,
    title: u.title as string,
    description: rawDescription,
    clean_description: cleanDescription,
    revision_meta: revisionMeta,
    fingerprint,
    status: u.status,
    review_status: u.review_status,
    reviewed_by: u.reviewed_by as string | null,
    reviewed_at: u.reviewed_at as string | null,
    created_at: u.created_at as string,
    submitter:
      (subProf as Pick<
        Profile,
        'id' | 'full_name' | 'class_name' | 'major'
      > | null) ?? null,
    reviewer: (revProf as Pick<Profile, 'id' | 'full_name'> | null) ?? null,
    evidence: rawEv.map((ev) => ({
      ...ev,
      signed_url: signedUrlMap.get(ev.storage_path) ?? null,
    })),
  }
}
