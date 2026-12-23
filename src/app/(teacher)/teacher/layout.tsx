import Link from 'next/link'
import { GraduationCap, LogOut } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { logoutAction } from '@/lib/actions/auth'
import { createAdminClient } from '@/lib/supabase/server'
import { TeacherNav } from '@/components/layout/teacher-nav'

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile } = await requireRole('teacher')
  const supabase = createAdminClient()

  const [
    { count: pendingApprovalsCount },
    { count: pendingReviewsCount },
    { count: pendingPklCount },
  ] = await Promise.all([
    supabase
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('approval_status', 'pending_admin'),
    supabase
      .from('progress_updates')
      .select('*', { count: 'exact', head: true })
      .eq('review_status', 'pending'),
    supabase
      .from('pkl_logbooks')
      .select('*', { count: 'exact', head: true })
      .eq('review_status', 'pending'),
  ])

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Lewati ke konten utama
      </a>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/teacher" className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-brand flex items-center justify-center shadow-sm shadow-brand/20">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Student Project Tracker
              </h1>
              <p className="text-xs text-brand font-medium">
                Panel Guru Pengelola · SMK Madinatul Quran
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-800 leading-tight">
                {profile.full_name}
              </p>
              <p className="text-xs text-slate-500">
                Guru Pengelola ({user.email})
              </p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-red-600 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </div>

        <TeacherNav
          pendingApprovalsCount={pendingApprovalsCount ?? 0}
          pendingReviewsCount={pendingReviewsCount ?? 0}
          pendingPklCount={pendingPklCount ?? 0}
        />
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 focus:outline-none max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  )
}
