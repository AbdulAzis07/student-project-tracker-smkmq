'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loginSchema } from '@/lib/validations/auth'
import type { Profile } from '@/types/database.types'

export interface AuthActionState {
  error?: string
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawEmail = String(formData.get('email') ?? '').trim()
  const rawPassword = String(formData.get('password') ?? '')

  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Input login tidak valid.',
    }
  }

  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error || !data.user) {
    return {
      error: 'Email atau password salah. Pastikan akun Anda sudah terdaftar.',
    }
  }

  // Ambil role dari tabel profiles
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single<Profile>()

  if (profileError || !profile) {
    await supabase.auth.signOut()
    return {
      error:
        'Akun autentikasi ditemukan, tetapi data profil belum terdaftar di tabel profiles. Pastikan query INSERT profil pada Langkah 2 sudah dijalankan di SQL Editor Supabase.',
    }
  }

  if (profile.role === 'teacher') {
    redirect('/teacher')
  }

  redirect('/dashboard')
}

export async function logoutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
