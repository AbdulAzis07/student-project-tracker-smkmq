'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import {
  createStudentSchema,
  updateOwnPasswordSchema,
  updateStudentByTeacherSchema,
} from '@/lib/validations/student'

export interface CreateStudentState {
  error?: string
  success?: boolean
  createdStudent?: {
    id: string
    full_name: string
    email: string
    password: string
    class_name: string
    major: string
  }
}

export async function createStudentAccountAction(
  _prevState: CreateStudentState,
  formData: FormData
): Promise<CreateStudentState> {
  // 1. Pastikan hanya Guru yang dapat membuat akun siswa
  await requireRole('teacher')

  const rawData = {
    full_name: String(formData.get('full_name') ?? ''),
    class_name: String(formData.get('class_name') ?? ''),
    major: String(formData.get('major') ?? ''),
    email: String(formData.get('email') ?? '').toLowerCase(),
    password: String(formData.get('password') ?? ''),
  }

  const parsed = createStudentSchema.safeParse(rawData)
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Data siswa tidak valid.',
    }
  }

  const { full_name, class_name, major, email, password } = parsed.data
  const adminSupabase = createAdminClient()

  // 2. Buat akun di Supabase Auth melalui Admin API (tanpa mengganggu sesi login Guru)
  const { data: authData, error: authError } =
    await adminSupabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name,
        role: 'student',
      },
    })

  if (authError || !authData.user) {
    const isDuplicate =
      authError?.message?.toLowerCase().includes('already') ||
      authError?.message?.toLowerCase().includes('registered')
    return {
      error: isDuplicate
        ? `Email "${email}" sudah terdaftar di sistem. Gunakan email lain.`
        : `Gagal membuat akun autentikasi: ${authError?.message ?? 'Unknown error'}`,
    }
  }

  const newUserId = authData.user.id

  // 3. Simpan profil siswa dengan UUID yang sama dan role terkunci 'student'
  const { error: profileError } = await adminSupabase.from('profiles').upsert({
    id: newUserId,
    full_name,
    class_name,
    major,
    role: 'student',
  })

  // 4. Penanganan kegagalan (Rollback akun Auth jika insert profil gagal)
  if (profileError) {
    await adminSupabase.auth.admin.deleteUser(newUserId)
    return {
      error: `Gagal menyimpan profil siswa ke database (${profileError.message}). Pembuatan akun telah dibatalkan secara otomatis.`,
    }
  }

  revalidatePath('/teacher')
  revalidatePath('/teacher/students')

  return {
    success: true,
    createdStudent: {
      id: newUserId,
      full_name,
      email,
      password,
      class_name,
      major,
    },
  }
}

export interface UpdateStudentState {
  error?: string
  success?: string
}

export async function updateStudentByTeacherAction(
  _prevState: UpdateStudentState,
  formData: FormData
): Promise<UpdateStudentState> {
  await requireRole('teacher')

  const rawData = {
    student_id: String(formData.get('student_id') ?? ''),
    full_name: String(formData.get('full_name') ?? ''),
    class_name: String(formData.get('class_name') ?? ''),
    major: String(formData.get('major') ?? ''),
    new_password: String(formData.get('new_password') ?? '').trim() || undefined,
  }

  const parsed = updateStudentByTeacherSchema.safeParse(rawData)
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Input perubahan tidak valid.',
    }
  }

  const { student_id, full_name, class_name, major, new_password } = parsed.data
  const supabase = await createClient()

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      full_name,
      class_name,
      major,
    })
    .eq('id', student_id)
    .eq('role', 'student')

  if (profileError) {
    return {
      error: `Gagal memperbarui profil siswa: ${profileError.message}`,
    }
  }

  if (new_password) {
    const adminSupabase = createAdminClient()
    const { error: pwdError } = await adminSupabase.auth.admin.updateUserById(
      student_id,
      { password: new_password }
    )
    if (pwdError) {
      return {
        error: `Profil berhasil diperbarui, tetapi gagal mengubah password: ${pwdError.message}`,
      }
    }
  }

  revalidatePath('/teacher/students')
  revalidatePath(`/teacher/students/${student_id}`)

  return {
    success: new_password
      ? 'Profil dan password siswa berhasil diperbarui.'
      : 'Profil siswa berhasil diperbarui.',
  }
}

export async function updateStudentOwnPasswordAction(
  _prevState: UpdateStudentState,
  formData: FormData
): Promise<UpdateStudentState> {
  await requireRole('student')

  const parsed = updateOwnPasswordSchema.safeParse({
    password: String(formData.get('password') ?? ''),
    confirm_password: String(formData.get('confirm_password') ?? ''),
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Password tidak valid.',
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  })

  if (error) {
    return {
      error: `Gagal memperbarui password: ${error.message}`,
    }
  }

  return {
    success: 'Password akun Anda berhasil diperbarui.',
  }
}

export async function deleteStudentByTeacherAction(
  formData: FormData
): Promise<void> {
  await requireRole('teacher')

  const studentId = String(formData.get('student_id') ?? '').trim()
  const redirectAfter = formData.get('redirect_after') === 'true'

  if (!studentId) return

  const adminSupabase = createAdminClient()

  // Pastikan target benar-benar akun student (bukan teacher)
  const { data: targetProfile } = await adminSupabase
    .from('profiles')
    .select('id, role')
    .eq('id', studentId)
    .single<{ id: string; role: string }>()

  if (!targetProfile || targetProfile.role !== 'student') {
    return
  }

  // Bersihkan data terkait siswa agar tidak tertahan constraint foreign key
  await adminSupabase
    .from('project_comments')
    .delete()
    .eq('author_id', studentId)

  await adminSupabase
    .from('progress_updates')
    .delete()
    .eq('submitted_by', studentId)

  await adminSupabase
    .from('project_members')
    .delete()
    .eq('user_id', studentId)

  await adminSupabase.from('projects').delete().eq('owner_id', studentId)

  await adminSupabase.from('profiles').delete().eq('id', studentId)

  await adminSupabase.auth.admin.deleteUser(studentId)

  revalidatePath('/teacher')
  revalidatePath('/teacher/students')
  revalidatePath('/teacher/projects')
  revalidatePath('/teacher/approvals')

  if (redirectAfter) {
    redirect('/teacher/students')
  }
}

