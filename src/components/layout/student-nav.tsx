'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  FolderKanban,
  PlusCircle,
  MailCheck,
  UserCircle2,
  BookOpenCheck,
} from 'lucide-react'

interface StudentNavProps {
  pendingInvitesCount: number
  isGrade12: boolean
}

export function StudentNav({
  pendingInvitesCount,
  isGrade12,
}: StudentNavProps) {
  const pathname = usePathname()

  const links = [
    {
      href: '/dashboard',
      label: 'Ringkasan',
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: '/dashboard/projects',
      label: 'Project Saya',
      icon: FolderKanban,
      exact: false,
      excludePrefix: '/dashboard/projects/new',
    },
    {
      href: '/dashboard/projects/new',
      label: 'Ajukan Project',
      icon: PlusCircle,
      exact: true,
    },
    {
      href: '/dashboard/invitations',
      label: 'Undangan Kelompok',
      icon: MailCheck,
      badge: pendingInvitesCount,
      exact: false,
    },
    ...(isGrade12
      ? [
          {
            href: '/dashboard/pkl',
            label: 'Logbook PKL',
            icon: BookOpenCheck,
            exact: false,
          },
        ]
      : []),
    {
      href: '/dashboard/profile',
      label: 'Profil Saya',
      icon: UserCircle2,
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
          const isExcluded =
            item.excludePrefix && pathname.startsWith(item.excludePrefix)
          const isActive =
            !isExcluded &&
            (item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`))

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
                  className={`ml-0.5 inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    isActive
                      ? 'bg-white text-brand'
                      : 'bg-amber-100 text-amber-800'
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
