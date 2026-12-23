import Link from 'next/link'
import { GraduationCap, LogOut } from 'lucide-react'
import { isGrade12Class, requireRole } from '@/lib/auth/session'
import { logoutAction } from '@/lib/actions/auth'
import { createAdminClient } from '@/lib/supabase/server'
import { StudentNav } from '@/components/layout/student-nav'

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile } = await requireRole('student')
  const supabase = createAdminClient()

  const { count: pendingInvitesCount } = await supabase
    .from('project_members')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('invitation_status', 'pending')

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
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-brand flex items-center justify-center shadow-sm shadow-brand/20">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Student Project Tracker
              </h1>
              <p className="text-xs text-brand font-medium">
                Workspace Siswa · SMK Madinatul Quran
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-800 leading-tight">
                {profile.full_name}
              </p>
              <p className="text-xs text-slate-500">
                {[profile.class_name, profile.major]
                  .filter(Boolean)
                  .join(' · ') || user.email}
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

        <StudentNav
          pendingInvitesCount={pendingInvitesCount ?? 0}
          isGrade12={isGrade12Class(profile.class_name)}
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
