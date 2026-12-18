import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile, UserRole } from '@/types/database.types'

function decodeJwtPayload(token: string): { sub?: string; email?: string } | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const json = Buffer.from(parts[1], 'base64url').toString('utf8')
    return JSON.parse(json) as { sub?: string; email?: string }
  } catch {
    return null
  }
}

/**
 * Mengambil sesi pengguna & profil secara ter-cache per request (React.cache).
 * Keamanan tetap terjaga penuh karena query ke tabel 'profiles' menggunakan
 * client autentikasi pengguna (createClient), sehingga PostgREST Supabase
 * memverifikasi tanda tangan kriptografi JWT (access_token) secara langsung
 * hanya dalam 1 roundtrip cepat (~50-80ms).
 */
export const getCurrentUserWithProfile = cache(
  async (): Promise<{
    user: { id: string; email?: string }
    profile: Profile
  } | null> => {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session?.access_token) {
      return null
    }

    const payload = decodeJwtPayload(session.access_token)
    if (!payload?.sub) {
      return null
    }

    // Query menggunakan client ber-JWT user -> PostgREST memverifikasi keaslian JWT
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', payload.sub)
      .single<Profile>()

    if (error || !profile) {
      return null
    }

    return {
      user: { id: payload.sub, email: payload.email },
      profile,
    }
  }
)

export function isGrade12Class(className?: string | null): boolean {
  return (className ?? '').toUpperCase().includes('XII')
}

export async function requireRole(expectedRole: UserRole) {
  const session = await getCurrentUserWithProfile()

  if (!session) {
    redirect('/login')
  }

  if (session.profile.role !== expectedRole) {
    if (session.profile.role === 'teacher') {
      redirect('/teacher')
    }
    redirect('/dashboard')
  }

  return session
}

export async function requireGrade12Student() {
  const session = await requireRole('student')
  if (!isGrade12Class(session.profile.class_name)) {
    redirect('/dashboard')
  }
  return session
}
