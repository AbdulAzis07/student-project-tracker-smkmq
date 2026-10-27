import { createServerClient } from '@supabase/ssr'
import {
  createClient as createSupabaseAdminClient,
  type SupabaseClient,
} from '@supabase/supabase-js'
import { cookies } from 'next/headers'

/**
 * Supabase Server Client standar (mengikuti sesi cookie pengguna & mematuhi RLS)
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Diabaikan jika dipanggil dari Server Component (proxy akan menyegarkan sesi)
          }
        },
      },
    }
  )
}

let cachedAdminClient: SupabaseClient | null = null

/**
 * Supabase Admin Client khusus operasi server tepercaya (singleton agar hemat memori & koneksi).
 * JANGAN PERNAH mengimpor fungsi ini di Client Component.
 */
export function createAdminClient(): SupabaseClient {
  if (cachedAdminClient) {
    return cachedAdminClient
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY belum diatur di environment server.'
    )
  }

  cachedAdminClient = createSupabaseAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )

  return cachedAdminClient
}
