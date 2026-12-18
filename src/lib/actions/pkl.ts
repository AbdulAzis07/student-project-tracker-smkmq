'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireGrade12Student, requireRole } from '@/lib/auth/session'
import { PKL_EVIDENCE_BUCKET } from '@/lib/constants/pkl'
import { createAdminClient } from '@/lib/supabase/server'
import {
  pklLogbookSchema,
  pklProfileSchema,
  pklReviewSchema,
  updatePklLogbookSchema,
} from '@/lib/validations/pkl'
import {
  MAX_IMAGES_PER_PROGRESS,
  validateServerEvidenceFile,
} from '@/lib/validations/progress'
import type {
  AllowedImageMimeType,
  PklLogbook,
  PklLogbookEvidence,
} from '@/types/database.types'

export interface PklActionState {
  error?: string
  success?: string
}

const MIME_TO_EXT: Record<AllowedImageMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function upsertPklProfileAction(
  _prevState: PklActionState,
  formData: FormData
): Promise<PklActionState> {
  const { user } = await requireGrade12Student()

  const parsed = pklProfileSchema.safeParse({
    company_name: String(formData.get('company_name') ?? ''),
    company_address: String(formData.get('company_address') ?? ''),
    field_supervisor: String(formData.get('field_supervisor') ?? ''),
    division: String(formData.get('division') ?? ''),
    start_date: String(formData.get('start_date') ?? ''),
    end_date: String(formData.get('end_date') ?? ''),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data tempat PKL tidak valid.',
    }
  }

  const adminSupabase = createAdminClient()
  const { error } = await adminSupabase.from('pkl_profiles').upsert(
    {
      student_id: user.id,
      company_name: parsed.data.company_name,
      company_address: parsed.data.company_address || null,
      field_supervisor: parsed.data.field_supervisor || null,
      division: parsed.data.division || null,
      start_date: parsed.data.start_date || null,
      end_date: parsed.data.end_date || null,
    },
    { onConflict: 'student_id' }
  )

  if (error) {
    return { error: `Gagal menyimpan informasi PKL: ${error.message}` }
  }

  revalidatePath('/dashboard/pkl')
  revalidatePath('/teacher/pkl')
  return { success: 'Informasi tempat PKL berhasil disimpan.' }
}

export async function createPklLogbookAction(
  _prevState: PklActionState,
  formData: FormData
): Promise<PklActionState> {
  const { user } = await requireGrade12Student()

  const parsed = pklLogbookSchema.safeParse({
    log_date: String(formData.get('log_date') ?? ''),
    hours: formData.get('hours') ?? 0,
    minutes: formData.get('minutes') ?? 0,
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data logbook tidak valid.',
    }
  }

  const rawFiles = formData
    .getAll('evidence_files')
    .filter((item): item is File => item instanceof File && item.size > 0)

  const rawCaptions = formData
    .getAll('evidence_captions')
    .map((c) => String(c ?? '').trim())

  if (rawFiles.length > MAX_IMAGES_PER_PROGRESS) {
    return {
      error: `Maksimal ${MAX_IMAGES_PER_PROGRESS} gambar dokumentasi per logbook.`,
    }
  }

  const validatedFiles: Array<{
    file: File
    caption: string | null
    mime: AllowedImageMimeType
    buffer: Uint8Array
  }> = []

  for (let i = 0; i < rawFiles.length; i++) {
    const file = rawFiles[i]
    const validation = await validateServerEvidenceFile(file)
    if (!validation.valid || !validation.detectedMime || !validation.buffer) {
      return {
        error: validation.error ?? 'File dokumentasi tidak valid.',
      }
    }
    validatedFiles.push({
      file,
      caption: rawCaptions[i] ? rawCaptions[i].slice(0, 160) : null,
      mime: validation.detectedMime,
      buffer: validation.buffer,
    })
  }

  const { log_date, hours, minutes, title, description } = parsed.data
  const durationMinutes = hours * 60 + minutes
  const adminSupabase = createAdminClient()

  const { data: logbook, error: insertError } = await adminSupabase
    .from('pkl_logbooks')
    .insert({
      student_id: user.id,
      log_date,
      duration_minutes: durationMinutes,
      title,
      description,
      review_status: 'pending',
    })
    .select('*')
    .single<PklLogbook>()

  if (insertError || !logbook) {
    return {
      error: `Gagal menyimpan logbook PKL: ${insertError?.message ?? 'Unknown error'}`,
    }
  }

  const uploadedPaths: string[] = []
  const evidenceRecords: Array<{
    logbook_id: string
    storage_path: string
    caption: string | null
    mime_type: AllowedImageMimeType
    file_size: number
  }> = []

  for (const item of validatedFiles) {
    const ext = MIME_TO_EXT[item.mime]
    const storagePath = `${user.id}/${logbook.id}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await adminSupabase.storage
      .from(PKL_EVIDENCE_BUCKET)
      .upload(storagePath, item.buffer, {
        contentType: item.mime,
        upsert: false,
      })

    if (uploadError) {
      if (uploadedPaths.length > 0) {
        await adminSupabase.storage.from(PKL_EVIDENCE_BUCKET).remove(uploadedPaths)
      }
      await adminSupabase.from('pkl_logbooks').delete().eq('id', logbook.id)
      return {
        error: `Gagal mengunggah dokumentasi: ${uploadError.message}`,
      }
    }

    uploadedPaths.push(storagePath)
    evidenceRecords.push({
      logbook_id: logbook.id,
      storage_path: storagePath,
      caption: item.caption,
      mime_type: item.mime,
      file_size: item.file.size,
    })
  }

  if (evidenceRecords.length > 0) {
    const { error: evError } = await adminSupabase
      .from('pkl_logbook_evidence')
      .insert(evidenceRecords)

    if (evError) {
      await adminSupabase.storage.from(PKL_EVIDENCE_BUCKET).remove(uploadedPaths)
      await adminSupabase.from('pkl_logbooks').delete().eq('id', logbook.id)
      return {
        error: `Gagal menyimpan metadata dokumentasi: ${evError.message}`,
      }
    }
  }

  revalidatePath('/dashboard/pkl')
  revalidatePath('/teacher/pkl')
  redirect('/dashboard/pkl')
}

export async function updatePklLogbookAction(
  _prevState: PklActionState,
  formData: FormData
): Promise<PklActionState> {
  const { user } = await requireGrade12Student()

  const parsed = updatePklLogbookSchema.safeParse({
    logbook_id: String(formData.get('logbook_id') ?? ''),
    log_date: String(formData.get('log_date') ?? ''),
    hours: formData.get('hours') ?? 0,
    minutes: formData.get('minutes') ?? 0,
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data logbook tidak valid.',
    }
  }

  const { logbook_id, log_date, hours, minutes, title, description } = parsed.data
  const durationMinutes = hours * 60 + minutes
  const adminSupabase = createAdminClient()

  const { data: existing } = await adminSupabase
    .from('pkl_logbooks')
    .select('*')
    .eq('id', logbook_id)
    .single<PklLogbook>()

  if (!existing || existing.student_id !== user.id) {
    return { error: 'Logbook tidak ditemukan atau bukan milik Anda.' }
  }

  if (existing.review_status === 'approved') {
    return {
      error: 'Logbook yang sudah terverifikasi Guru tidak dapat diubah.',
    }
  }

  const keptIds = formData
    .getAll('kept_evidence_ids')
    .map((id) => String(id).trim())
    .filter(Boolean)

  const rawFiles = formData
    .getAll('evidence_files')
    .filter((item): item is File => item instanceof File && item.size > 0)

  const rawCaptions = formData
    .getAll('evidence_captions')
    .map((c) => String(c ?? '').trim())

  if (keptIds.length + rawFiles.length > MAX_IMAGES_PER_PROGRESS) {
    return {
      error: `Total dokumentasi maksimal ${MAX_IMAGES_PER_PROGRESS} gambar per logbook.`,
    }
  }

  const validatedFiles: Array<{
    file: File
    caption: string | null
    mime: AllowedImageMimeType
    buffer: Uint8Array
  }> = []

  for (let i = 0; i < rawFiles.length; i++) {
    const file = rawFiles[i]
    const validation = await validateServerEvidenceFile(file)
    if (!validation.valid || !validation.detectedMime || !validation.buffer) {
      return {
        error: validation.error ?? 'File dokumentasi tidak valid.',
      }
    }
    validatedFiles.push({
      file,
      caption: rawCaptions[i] ? rawCaptions[i].slice(0, 160) : null,
      mime: validation.detectedMime,
      buffer: validation.buffer,
    })
  }

  const { data: oldEvidence } = await adminSupabase
    .from('pkl_logbook_evidence')
    .select('*')
    .eq('logbook_id', logbook_id)
    .returns<PklLogbookEvidence[]>()

  const existingEvidenceList = oldEvidence ?? []
  const keptSet = new Set(keptIds)
  const removedEvidence = existingEvidenceList.filter((ev) => !keptSet.has(ev.id))

  const uploadedPaths: string[] = []
  const newEvidenceRecords: Array<{
    logbook_id: string
    storage_path: string
    caption: string | null
    mime_type: AllowedImageMimeType
    file_size: number
  }> = []

  for (const item of validatedFiles) {
    const ext = MIME_TO_EXT[item.mime]
    const storagePath = `${user.id}/${logbook_id}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await adminSupabase.storage
      .from(PKL_EVIDENCE_BUCKET)
      .upload(storagePath, item.buffer, {
        contentType: item.mime,
        upsert: false,
      })

    if (uploadError) {
      if (uploadedPaths.length > 0) {
        await adminSupabase.storage.from(PKL_EVIDENCE_BUCKET).remove(uploadedPaths)
      }
      return { error: `Gagal mengunggah dokumentasi: ${uploadError.message}` }
    }

    uploadedPaths.push(storagePath)
    newEvidenceRecords.push({
      logbook_id,
      storage_path: storagePath,
      caption: item.caption,
      mime_type: item.mime,
      file_size: item.file.size,
    })
  }

  const { error: updateError } = await adminSupabase
    .from('pkl_logbooks')
    .update({
      log_date,
      duration_minutes: durationMinutes,
      title,
      description,
      review_status: 'pending',
      review_note: null,
      reviewed_by: null,
      reviewed_at: null,
    })
    .eq('id', logbook_id)

  if (updateError) {
    if (uploadedPaths.length > 0) {
      await adminSupabase.storage.from(PKL_EVIDENCE_BUCKET).remove(uploadedPaths)
    }
    return { error: `Gagal memperbarui logbook: ${updateError.message}` }
  }

  if (newEvidenceRecords.length > 0) {
    await adminSupabase.from('pkl_logbook_evidence').insert(newEvidenceRecords)
  }

  for (const ev of existingEvidenceList) {
    if (keptSet.has(ev.id)) {
      const updatedCaption = String(
        formData.get(`kept_evidence_caption_${ev.id}`) ?? ''
      ).trim()
      await adminSupabase
        .from('pkl_logbook_evidence')
        .update({ caption: updatedCaption ? updatedCaption.slice(0, 160) : null })
        .eq('id', ev.id)
    }
  }

  if (removedEvidence.length > 0) {
    await adminSupabase
      .from('pkl_logbook_evidence')
      .delete()
      .in(
        'id',
        removedEvidence.map((r) => r.id)
      )
    await adminSupabase.storage
      .from(PKL_EVIDENCE_BUCKET)
      .remove(removedEvidence.map((r) => r.storage_path))
  }

  revalidatePath('/dashboard/pkl')
  revalidatePath('/teacher/pkl')
  redirect('/dashboard/pkl')
}

export async function deletePklLogbookAction(logbookId: string): Promise<PklActionState> {
  const { user } = await requireGrade12Student()
  const adminSupabase = createAdminClient()

  const { data: existing } = await adminSupabase
    .from('pkl_logbooks')
    .select('id, student_id, review_status')
    .eq('id', logbookId)
    .single<Pick<PklLogbook, 'id' | 'student_id' | 'review_status'>>()

  if (!existing || existing.student_id !== user.id) {
    return { error: 'Logbook tidak ditemukan atau bukan milik Anda.' }
  }

  if (existing.review_status === 'approved') {
    return { error: 'Logbook yang sudah terverifikasi Guru tidak dapat dihapus.' }
  }

  const { data: evRows } = await adminSupabase
    .from('pkl_logbook_evidence')
    .select('storage_path')
    .eq('logbook_id', logbookId)
    .returns<Array<{ storage_path: string }>>()

  const paths = (evRows ?? []).map((e) => e.storage_path)
  if (paths.length > 0) {
    await adminSupabase.storage.from(PKL_EVIDENCE_BUCKET).remove(paths)
  }

  const { error } = await adminSupabase
    .from('pkl_logbooks')
    .delete()
    .eq('id', logbookId)

  if (error) {
    return { error: `Gagal menghapus logbook: ${error.message}` }
  }

  revalidatePath('/dashboard/pkl')
  revalidatePath('/teacher/pkl')
  return { success: 'Logbook berhasil dihapus.' }
}

export async function reviewPklLogbookAction(
  logbookId: string,
  decision: 'approved' | 'revision_requested',
  reviewNote: string
): Promise<PklActionState> {
  const { user } = await requireRole('teacher')

  const parsed = pklReviewSchema.safeParse({
    logbook_id: logbookId,
    decision,
    review_note: reviewNote,
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data verifikasi tidak valid.',
    }
  }

  const adminSupabase = createAdminClient()
  const { error } = await adminSupabase
    .from('pkl_logbooks')
    .update({
      review_status: parsed.data.decision,
      review_note: parsed.data.review_note?.trim() || null,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', parsed.data.logbook_id)

  if (error) {
    return { error: `Gagal menyimpan verifikasi: ${error.message}` }
  }

  revalidatePath('/teacher/pkl')
  revalidatePath('/dashboard/pkl')
  return {
    success:
      parsed.data.decision === 'approved'
        ? 'Logbook ditandai terverifikasi.'
        : 'Permintaan revisi berhasil dikirim ke siswa.',
  }
}
