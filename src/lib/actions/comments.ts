'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentUserWithProfile } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  createCommentSchema,
  deleteCommentSchema,
} from '@/lib/validations/comment'
import type { Profile, Project, ProjectMember } from '@/types/database.types'

export interface CommentActionState {
  error?: string
  success?: string
}

export interface ProjectCommentItem {
  id: string
  project_id: string
  progress_update_id: string | null
  author_id: string
  body: string
  created_at: string
  updated_at: string
  author: Pick<
    Profile,
    'id' | 'full_name' | 'role' | 'class_name' | 'major'
  > | null
  progress_update?: {
    id: string
    title: string
  } | null
}

export async function createCommentAction(
  _prevState: CommentActionState,
  formData: FormData
): Promise<CommentActionState> {
  const session = await getCurrentUserWithProfile()
  if (!session) {
    return { error: 'Anda harus masuk (login) terlebih dahulu.' }
  }

  const { user, profile } = session
  const rawProgressId = formData.get('progress_update_id')
  const progressUpdateId =
    rawProgressId && String(rawProgressId).trim().length > 0
      ? String(rawProgressId).trim()
      : null

  const parsed = createCommentSchema.safeParse({
    project_id: String(formData.get('project_id') ?? ''),
    progress_update_id: progressUpdateId,
    body: String(formData.get('body') ?? ''),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data komentar tidak valid.',
    }
  }

  const { project_id, body } = parsed.data
  const adminSupabase = createAdminClient()

  // 1. Validasi akses: Jika guru, selalu boleh. Jika siswa, harus pemilik atau anggota aktif
  if (profile.role === 'student') {
    const [{ data: project }, { data: member }] = await Promise.all([
      adminSupabase
        .from('projects')
        .select('*')
        .eq('id', project_id)
        .single<Project>(),
      adminSupabase
        .from('project_members')
        .select('*')
        .eq('project_id', project_id)
        .eq('user_id', user.id)
        .maybeSingle<ProjectMember>(),
    ])

    if (!project) {
      return { error: 'Project tidak ditemukan.' }
    }

    const isAuthorized =
      project.owner_id === user.id || member?.invitation_status === 'accepted'

    if (!isAuthorized) {
      return {
        error:
          'Anda tidak memiliki izin untuk memberikan komentar pada project ini.',
      }
    }
  }

  // 2. Simpan komentar
  const { error: insertError } = await adminSupabase
    .from('project_comments')
    .insert({
      project_id,
      progress_update_id: progressUpdateId,
      author_id: user.id,
      body,
    })

  if (insertError) {
    return {
      error: `Gagal mengirim komentar: ${insertError.message}`,
    }
  }

  revalidatePath(`/dashboard/projects/${project_id}`)
  revalidatePath(`/teacher/projects/${project_id}`)

  return { success: 'Komentar berhasil dikirim!' }
}

export async function deleteCommentAction(
  formData: FormData
): Promise<CommentActionState> {
  const session = await getCurrentUserWithProfile()
  if (!session) {
    return { error: 'Anda harus masuk terlebih dahulu.' }
  }

  const { user, profile } = session
  const parsed = deleteCommentSchema.safeParse({
    comment_id: String(formData.get('comment_id') ?? ''),
    project_id: String(formData.get('project_id') ?? ''),
  })

  if (!parsed.success) {
    return { error: 'Data penghapusan komentar tidak valid.' }
  }

  const { comment_id, project_id } = parsed.data
  const adminSupabase = createAdminClient()

  const { data: existingComment } = await adminSupabase
    .from('project_comments')
    .select('*')
    .eq('id', comment_id)
    .single()

  if (!existingComment) {
    return { error: 'Komentar tidak ditemukan.' }
  }

  // Penulis komentar atau Guru boleh menghapus
  const canDelete =
    existingComment.author_id === user.id || profile.role === 'teacher'

  if (!canDelete) {
    return { error: 'Anda tidak memiliki hak untuk menghapus komentar ini.' }
  }

  const { error: deleteError } = await adminSupabase
    .from('project_comments')
    .delete()
    .eq('id', comment_id)

  if (deleteError) {
    return { error: `Gagal menghapus komentar: ${deleteError.message}` }
  }

  revalidatePath(`/dashboard/projects/${project_id}`)
  revalidatePath(`/teacher/projects/${project_id}`)

  return { success: 'Komentar berhasil dihapus.' }
}
