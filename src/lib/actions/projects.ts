'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentUserWithProfile, requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  createProjectSchema,
  updateProjectSchema,
} from '@/lib/validations/project'
import { packProjectNotes } from '@/lib/constants/project'
import type { Project, ProjectMember } from '@/types/database.types'

export interface ProjectActionState {
  error?: string
  success?: string
}

/**
 * Helper internal: sinkronisasi status persetujuan project kelompok berdasarkan
 * seluruh respons anggota di tabel project_members.
 */
async function syncGroupApprovalStatus(projectId: string) {
  const adminSupabase = createAdminClient()

  const [{ data: project }, { data: members }] = await Promise.all([
    adminSupabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single<Project>(),
    adminSupabase
      .from('project_members')
      .select('*')
      .eq('project_id', projectId)
      .returns<ProjectMember[]>(),
  ])

  if (!project || !project.is_group) return

  // Hanya sinkronkan jika project masih berada di tahap pra-persetujuan guru
  if (
    project.approval_status !== 'pending_members' &&
    project.approval_status !== 'pending_admin'
  ) {
    return
  }

  const memberList = members ?? []
  const invitedMembers = memberList.filter((m) => m.member_role === 'member')

  const hasAtLeastOneMember = invitedMembers.length >= 1
  const allAccepted =
    hasAtLeastOneMember &&
    invitedMembers.every((m) => m.invitation_status === 'accepted')

  const targetStatus = allAccepted ? 'pending_admin' : 'pending_members'

  if (project.approval_status !== targetStatus) {
    await adminSupabase
      .from('projects')
      .update({ approval_status: targetStatus })
      .eq('id', projectId)
  }
}

export async function createProjectAction(
  _prevState: ProjectActionState,
  formData: FormData
): Promise<ProjectActionState> {
  const { user } = await requireRole('student')

  const isGroup = formData.get('work_mode') === 'group'
  const rawMemberIds = formData
    .getAll('member_ids')
    .map((v) => String(v).trim())
    .filter((id) => id.length > 0 && id !== user.id)

  const uniqueMemberIds = Array.from(new Set(rawMemberIds))

  const parsed = createProjectSchema.safeParse({
    name: String(formData.get('name') ?? ''),
    project_type: String(formData.get('project_type') ?? ''),
    platform_select: String(formData.get('platform_select') ?? ''),
    custom_platform: String(formData.get('custom_platform') ?? ''),
    description: String(formData.get('description') ?? ''),
    source_url: String(formData.get('source_url') ?? ''),
    result_url: String(formData.get('result_url') ?? ''),
    notes: String(formData.get('notes') ?? ''),
    is_group: isGroup,
    member_ids: uniqueMemberIds,
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data pengajuan tidak valid.',
    }
  }

  const finalPlatform =
    parsed.data.platform_select === 'Lainnya'
      ? parsed.data.custom_platform!.trim()
      : parsed.data.platform_select

  const initialApprovalStatus = isGroup ? 'pending_members' : 'pending_admin'

  const adminSupabase = createAdminClient()

  // 1. Buat data project
  const packedNotes = packProjectNotes(
    parsed.data.source_url,
    parsed.data.notes
  )

  const { data: createdProject, error: projectError } = await adminSupabase
    .from('projects')
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      project_type: parsed.data.project_type,
      platform: finalPlatform,
      is_group: isGroup,
      notes: packedNotes,
      result_url: parsed.data.result_url,
      status: 'planned',
      approval_status: initialApprovalStatus,
    })
    .select('id')
    .single<{ id: string }>()

  if (projectError || !createdProject) {
    return {
      error: `Gagal menyimpan pengajuan project: ${projectError?.message ?? 'Unknown error'}`,
    }
  }

  // 2. Buat baris keanggotaan untuk ketua (leader) dan anggota yang diundang (jika kelompok)
  const nowIso = new Date().toISOString()
  const memberRows = [
    {
      project_id: createdProject.id,
      user_id: user.id,
      member_role: 'leader' as const,
      invitation_status: 'accepted' as const,
      responded_at: nowIso,
    },
    ...(isGroup
      ? uniqueMemberIds.map((memberId) => ({
          project_id: createdProject.id,
          user_id: memberId,
          member_role: 'member' as const,
          invitation_status: 'pending' as const,
          responded_at: null,
        }))
      : []),
  ]

  const { error: membersError } = await adminSupabase
    .from('project_members')
    .insert(memberRows)

  if (membersError) {
    await adminSupabase.from('projects').delete().eq('id', createdProject.id)
    return {
      error: `Gagal menambahkan anggota project: ${membersError.message}`,
    }
  }

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
  revalidatePath('/dashboard/invitations')
  revalidatePath('/teacher')
  revalidatePath('/teacher/projects')
  revalidatePath('/teacher/approvals')

  redirect(`/dashboard/projects/${createdProject.id}`)
}

export async function updateProjectAction(
  _prevState: ProjectActionState,
  formData: FormData
): Promise<ProjectActionState> {
  const session = await getCurrentUserWithProfile()
  if (!session) {
    redirect('/login')
  }

  const resetMemberConfirmations =
    formData.get('reset_member_confirmations') === 'true'

  const parsed = updateProjectSchema.safeParse({
    project_id: String(formData.get('project_id') ?? ''),
    name: String(formData.get('name') ?? ''),
    project_type: String(formData.get('project_type') ?? ''),
    platform_select: String(formData.get('platform_select') ?? ''),
    custom_platform: String(formData.get('custom_platform') ?? ''),
    description: String(formData.get('description') ?? ''),
    source_url: String(formData.get('source_url') ?? ''),
    result_url: String(formData.get('result_url') ?? ''),
    notes: String(formData.get('notes') ?? ''),
    status: formData.get('status')
      ? String(formData.get('status'))
      : undefined,
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Perubahan tidak valid.',
    }
  }

  const adminSupabase = createAdminClient()
  const { data: existingProject } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', parsed.data.project_id)
    .single<Project>()

  if (!existingProject) {
    return { error: 'Project tidak ditemukan atau Anda tidak memiliki akses.' }
  }

  const isOwner = existingProject.owner_id === session.user.id
  const isTeacher = session.profile.role === 'teacher'

  if (!isOwner && !isTeacher) {
    return {
      error:
        'Hanya ketua/pembuat project atau Guru yang dapat mengedit informasi utama project.',
    }
  }

  const finalPlatform =
    parsed.data.platform_select === 'Lainnya'
      ? parsed.data.custom_platform!.trim()
      : parsed.data.platform_select

  const nextWorkStatus =
    existingProject.approval_status === 'approved' && parsed.data.status
      ? parsed.data.status
      : existingProject.status

  // Jika ketua memilih mengulang persetujuan anggota kelompok (karena ruang lingkup penting berubah)
  if (
    isOwner &&
    existingProject.is_group &&
    resetMemberConfirmations &&
    (existingProject.approval_status === 'revision_requested' ||
      existingProject.approval_status === 'pending_members' ||
      existingProject.approval_status === 'pending_admin')
  ) {
    await adminSupabase
      .from('project_members')
      .update({
        invitation_status: 'pending',
        responded_at: null,
      })
      .eq('project_id', existingProject.id)
      .eq('member_role', 'member')
  }

  // Hitung status persetujuan berikutnya jika sebelumnya diminta revisi oleh guru
  let nextApprovalStatus = existingProject.approval_status
  if (existingProject.approval_status === 'revision_requested' && isOwner) {
    if (existingProject.is_group) {
      const { data: members } = await adminSupabase
        .from('project_members')
        .select('member_role, invitation_status')
        .eq('project_id', existingProject.id)

      const invitedMembers = (members ?? []).filter(
        (m) => m.member_role === 'member'
      )
      const allAccepted =
        invitedMembers.length >= 1 &&
        invitedMembers.every((m) => m.invitation_status === 'accepted')

      nextApprovalStatus = allAccepted ? 'pending_admin' : 'pending_members'
    } else {
      nextApprovalStatus = 'pending_admin'
    }
  } else if (
    existingProject.is_group &&
    resetMemberConfirmations &&
    existingProject.approval_status === 'pending_admin'
  ) {
    nextApprovalStatus = 'pending_members'
  }

  const packedNotes = packProjectNotes(
    parsed.data.source_url,
    parsed.data.notes
  )

  const { error: updateError } = await adminSupabase
    .from('projects')
    .update({
      name: parsed.data.name,
      project_type: parsed.data.project_type,
      platform: finalPlatform,
      description: parsed.data.description,
      notes: packedNotes,
      result_url: parsed.data.result_url,
      status: nextWorkStatus,
      approval_status: nextApprovalStatus,
    })
    .eq('id', existingProject.id)

  if (updateError) {
    return {
      error: `Gagal menyimpan perubahan: ${updateError.message}`,
    }
  }

  revalidatePath(`/dashboard/projects/${existingProject.id}`)
  revalidatePath('/dashboard/projects')
  revalidatePath('/dashboard/invitations')
  revalidatePath(`/teacher/projects/${existingProject.id}`)
  revalidatePath('/teacher/projects')
  revalidatePath('/teacher/approvals')

  redirect(
    isTeacher
      ? `/teacher/projects/${existingProject.id}`
      : `/dashboard/projects/${existingProject.id}`
  )
}

export async function respondInvitationAction(formData: FormData) {
  const { user } = await requireRole('student')
  const projectId = String(formData.get('project_id') ?? '')
  const decision = String(formData.get('decision') ?? '')

  if (!projectId || (decision !== 'accepted' && decision !== 'declined')) {
    return
  }

  const adminSupabase = createAdminClient()

  // Pastikan project masih dalam tahap yang mengizinkan respons undangan
  const { data: project } = await adminSupabase
    .from('projects')
    .select('id, approval_status')
    .eq('id', projectId)
    .single<{ id: string; approval_status: string }>()

  if (
    !project ||
    (project.approval_status !== 'pending_members' &&
      project.approval_status !== 'revision_requested')
  ) {
    return
  }

  // Hanya siswa yang diundang (member_role = 'member' & user_id = user.id) yang bisa merespons undangannya sendiri
  await adminSupabase
    .from('project_members')
    .update({
      invitation_status: decision,
      responded_at: new Date().toISOString(),
    })
    .eq('project_id', projectId)
    .eq('user_id', user.id)
    .eq('member_role', 'member')

  // Sinkronkan apakah seluruh anggota kelompok sudah menyetujui
  await syncGroupApprovalStatus(projectId)

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/invitations')
  revalidatePath('/dashboard/projects')
  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath('/teacher')
  revalidatePath('/teacher/projects')
  revalidatePath(`/teacher/projects/${projectId}`)
  revalidatePath('/teacher/approvals')
}

export async function resubmitRevisedProjectAction(formData: FormData) {
  const { user } = await requireRole('student')
  const projectId = String(formData.get('project_id') ?? '')
  if (!projectId) return

  const adminSupabase = createAdminClient()
  const { data: project } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single<Project>()

  if (
    !project ||
    project.owner_id !== user.id ||
    project.approval_status !== 'revision_requested'
  ) {
    return
  }

  if (project.is_group) {
    const { data: members } = await adminSupabase
      .from('project_members')
      .select('member_role, invitation_status')
      .eq('project_id', projectId)

    const invitedMembers = (members ?? []).filter(
      (m) => m.member_role === 'member'
    )
    const allAccepted =
      invitedMembers.length >= 1 &&
      invitedMembers.every((m) => m.invitation_status === 'accepted')

    await adminSupabase
      .from('projects')
      .update({
        approval_status: allAccepted ? 'pending_admin' : 'pending_members',
      })
      .eq('id', projectId)
  } else {
    await adminSupabase
      .from('projects')
      .update({ approval_status: 'pending_admin' })
      .eq('id', projectId)
  }

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath('/teacher')
  revalidatePath('/teacher/projects')
  revalidatePath(`/teacher/projects/${projectId}`)
  revalidatePath('/teacher/approvals')
}

export async function addProjectMemberAction(
  _prevState: ProjectActionState,
  formData: FormData
): Promise<ProjectActionState> {
  const { user } = await requireRole('student')
  const projectId = String(formData.get('project_id') ?? '')
  const targetUserId = String(formData.get('user_id') ?? '')

  if (!projectId || !targetUserId) {
    return { error: 'Pilih siswa yang ingin diundang.' }
  }

  const adminSupabase = createAdminClient()
  const { data: project } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single<Project>()

  if (!project || project.owner_id !== user.id) {
    return { error: 'Hanya ketua project yang dapat mengelola anggota.' }
  }

  if (
    project.approval_status !== 'pending_members' &&
    project.approval_status !== 'revision_requested'
  ) {
    return {
      error:
        'Daftar anggota dikunci saat pengajuan sedang diperiksa atau sudah disetujui guru.',
    }
  }

  const { error } = await adminSupabase.from('project_members').insert({
    project_id: projectId,
    user_id: targetUserId,
    member_role: 'member',
    invitation_status: 'pending',
  })

  if (error) {
    return {
      error: error.message.includes('unique')
        ? 'Siswa tersebut sudah ada di dalam daftar anggota project ini.'
        : `Gagal mengundang anggota: ${error.message}`,
    }
  }

  await syncGroupApprovalStatus(projectId)

  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath(`/dashboard/projects/${projectId}/members`)
  revalidatePath('/dashboard/invitations')
  revalidatePath('/teacher/approvals')
  return { success: 'Undangan anggota baru berhasil dikirim.' }
}

export async function removeProjectMemberAction(formData: FormData) {
  const { user } = await requireRole('student')
  const projectId = String(formData.get('project_id') ?? '')
  const memberRecordId = String(formData.get('member_record_id') ?? '')

  if (!projectId || !memberRecordId) return

  const adminSupabase = createAdminClient()
  const { data: project } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single<Project>()

  if (!project || project.owner_id !== user.id) return

  if (
    project.approval_status !== 'pending_members' &&
    project.approval_status !== 'revision_requested'
  ) {
    return
  }

  const { data: memberRecord } = await adminSupabase
    .from('project_members')
    .select('*')
    .eq('id', memberRecordId)
    .single<ProjectMember>()

  if (!memberRecord || memberRecord.member_role === 'leader') {
    return
  }

  await adminSupabase
    .from('project_members')
    .delete()
    .eq('id', memberRecordId)
    .eq('project_id', projectId)

  await syncGroupApprovalStatus(projectId)

  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath(`/dashboard/projects/${projectId}/members`)
  revalidatePath('/dashboard/invitations')
  revalidatePath('/teacher/approvals')
}
