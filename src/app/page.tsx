import { redirect } from 'next/navigation'
import { getCurrentUserWithProfile } from '@/lib/auth/session'

export default async function HomePage() {
  const session = await getCurrentUserWithProfile()

  if (!session) {
    redirect('/login')
  }

  if (session.profile.role === 'teacher') {
    redirect('/teacher')
  }

  redirect('/dashboard')
}
