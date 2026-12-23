'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  CheckCircle2,
  ClipboardCheck,
  BookOpenCheck,
} from 'lucide-react'

interface TeacherNavProps {
  pendingApprovalsCount: number
  pendingReviewsCount: number
  pendingPklCount: number
}

export function TeacherNav({
  pendingApprovalsCount,
  pendingReviewsCount,
  pendingPklCount,
}: TeacherNavProps) {
  const pathname = usePathname()

  const links = [
    {
      href: '/teacher',
      label: 'Ringkasan',
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: '/teacher/students',
      label: 'Manajemen Siswa',
      icon: Users,
      exact: false,
    },
    {
      href: '/teacher/projects',
      label: 'Semua Project',
      icon: FolderKanban,
      exact: false,
    },
    {
      href: '/teacher/approvals',
      label: 'Persetujuan Project',
      icon: CheckCircle2,
      badge: pendingApprovalsCount,
      exact: false,
    },
    {
      href: '/teacher/reviews',
      label: 'Verifikasi Progres',
      icon: ClipboardCheck,
      badge: pendingReviewsCount,
      exact: false,
    },
    {
      href: '/teacher/pkl',
      label: 'Logbook PKL',
      icon: BookOpenCheck,
      badge: pendingPklCount,
      exact: false,
    },
  ]

  return (
    <nav
      aria-label="Navigasi utama"
      className="border-t border-slate-100 bg-white"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto py-2">
        {links.map((item) => {
          const Icon = item.icon
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`)

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-brand text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`ml-0.5 inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold leading-none ${
                    isActive
                      ? 'bg-white text-brand'
                      : 'bg-brand-light text-brand-dark'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
