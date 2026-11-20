import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  FolderKanban,
  User,
  Users,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import { getProjectTimelineWithSignedUrls } from '@/lib/actions/progress'
import { ProgressTimeline } from '@/components/progress/progress-timeline'
import { ProjectApprovalPanel } from '@/components/reviews/project-approval-panel'
import { ReviewHistoryList } from '@/components/reviews/review-history-list'
import { ProjectCommentsSection } from '@/components/comments/project-comments-section'
import type { ProjectCommentItem } from '@/lib/actions/comments'
import {
  APPROVAL_STATUS_META,
  INVITATION_STATUS_META,
  PROJECT_TYPE_LABELS,
  unpackProjectNotes,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import type {
  InvitationStatus,
  MemberRole,
  Profile,
  Project,
  ProjectReview,
} from '@/types/database.types'

interface TeacherProjectDetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ from?: string }>
}

export default async function TeacherProjectDetailPage({
  params,
  searchParams,
}: TeacherProjectDetailPageProps) {
  const { user } = await requireRole('teacher')
  const [{ id }, query] = await Promise.all([params, searchParams])
  const adminSupabase = createAdminClient()

  const backLinkMeta =
    query.from === 'reviews'
      ? { href: '/teacher/reviews', label: 'Kembali ke Verifikasi Progres' }
      : query.from === 'approvals'
        ? {
            href: '/teacher/approvals',
            label: 'Kembali ke Antrean Persetujuan Project',
          }
        : { href: '/teacher/projects', label: 'Kembali ke Semua Project' }

  const { data: project } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single<Project>()

  if (!project) {
    notFound()
  }

  const [
    { data: rawMembers },
    { data: rawReviews },
    { data: rawComments },
    timelineItems,
  ] = await Promise.all([
    adminSupabase
      .from('project_members')
      .select(
        `
        id,
        user_id,
        member_role,
        invitation_status,
        responded_at,
        profiles (*)
      `
      )
      .eq('project_id', project.id)
      .order('member_role', { ascending: true }),
    adminSupabase
      .from('project_reviews')
      .select(
        `
        *,
        profiles:reviewer_id (id, full_name),
        progress_updates:progress_update_id (id, title)
      `
      )
      .eq('project_id', project.id)
      .order('created_at', { ascending: false }),
    adminSupabase
      .from('project_comments')
      .select(
        `
        *,
        author:author_id (id, full_name, role, class_name, major),
        progress_update:progress_update_id (id, title)
      `
      )
      .eq('project_id', project.id)
      .order('created_at', { ascending: true }),
    getProjectTimelineWithSignedUrls(project.id),
  ])

  const members = (rawMembers ?? []).map((m) => {
    const prof = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
    return {
      id: m.id as string,
      user_id: m.user_id as string,
      member_role: m.member_role as MemberRole,
      invitation_status: m.invitation_status as InvitationStatus,
      profile: (prof as Profile | null) ?? null,
    }
  })

  const reviews = (rawReviews ?? []).map((r) => {
    const revProf = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles
    const prog = Array.isArray(r.progress_updates)
      ? r.progress_updates[0]
      : r.progress_updates
    return {
      ...(r as ProjectReview),
      reviewer: (revProf as Pick<Profile, 'id' | 'full_name'> | null) ?? null,
      progress_update:
        (prog as { id: string; title: string } | null) ?? null,
    }
  })

  const comments = (rawComments ?? []).map((c) => {
    const author = Array.isArray(c.author) ? c.author[0] : c.author
    const prog = Array.isArray(c.progress_update)
      ? c.progress_update[0]
      : c.progress_update
    return {
      ...(c as ProjectCommentItem),
      author:
        (author as Pick<
          Profile,
          'id' | 'full_name' | 'role' | 'class_name' | 'major'
        > | null) ?? null,
      progress_update:
        (prog as { id: string; title: string } | null) ?? null,
    }
  })

  const invitedMembers = members.filter((m) => m.member_role === 'member')
  const acceptedInvitedCount = invitedMembers.filter(
    (m) => m.invitation_status === 'accepted'
  ).length
  const declinedInvitedCount = invitedMembers.filter(
    (m) => m.invitation_status === 'declined'
  ).length

  const latestReviewNotes: Record<string, string> = {}
  for (const rev of reviews) {
    if (
      rev.review_type === 'progress_update' &&
      rev.progress_update_id &&
      rev.note &&
      !(rev.progress_update_id in latestReviewNotes)
    ) {
      latestReviewNotes[rev.progress_update_id] = rev.note
    }
  }

  const approvalMeta = APPROVAL_STATUS_META[project.approval_status]
  const workMeta = WORK_STATUS_META[project.status]
  const { sourceUrl, cleanNotes } = unpackProjectNotes(project.notes)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            href={backLinkMeta.href}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLinkMeta.label}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {project.name}
            </h2>
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${approvalMeta.badgeClass}`}
            >
              {approvalMeta.label}
            </span>
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${workMeta.badgeClass}`}
            >
              Pengerjaan: {workMeta.label}
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            {PROJECT_TYPE_LABELS[project.project_type]} · Platform:{' '}
            <span className="font-semibold text-slate-700">
              {project.platform}
            </span>{' '}
            · {project.is_group ? 'Project Kelompok' : 'Project Individu'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#23a455] bg-[#eaf8ef] px-4 py-2 text-xs font-bold text-[#145e30] hover:bg-[#23a455] hover:text-white transition-colors shadow-xs"
            >
              <ExternalLink className="h-4 w-4" />
              Link Petunjuk / Sumber Lomba
            </a>
          )}
          {project.result_url && (
            <a
              href={project.result_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors shadow-xs"
            >
              <ExternalLink className="h-4 w-4" />
              Buka Link Hasil Project
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Utama (7 dari 12 kolom) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-[#23a455]" />
              Deskripsi Pengajuan Project
            </h3>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {project.description}
            </p>

            {/* Tautan Wajib: Link Petunjuk Lomba & Link Hasil / Repository */}
            {(sourceUrl || project.result_url) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {sourceUrl && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-xl border border-[#23a455]/30 bg-[#eaf8ef]/60 p-3.5 hover:bg-[#eaf8ef] hover:border-[#23a455] transition-all flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#145e30] block">
                        Link Petunjuk / Sumber Lomba
                      </span>
                      <p className="mt-1 text-xs font-medium text-slate-800 truncate group-hover:text-[#145e30] group-hover:underline">
                        {sourceUrl}
                      </p>
                    </div>
                    <ExternalLink className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
                  </a>
                )}

                {project.result_url && (
                  <a
                    href={project.result_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 hover:bg-slate-100 hover:border-[#23a455] transition-all flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                        Link Hasil / Repository / Demo
                      </span>
                      <p className="mt-1 text-xs font-medium text-slate-800 truncate group-hover:text-[#23a455] group-hover:underline">
                        {project.result_url}
                      </p>
                    </div>
                    <ExternalLink className="h-4 w-4 text-slate-500 group-hover:text-[#23a455] shrink-0 mt-0.5" />
                  </a>
                )}
              </div>
            )}

            {cleanNotes && (
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Keterangan Tambahan
                </span>
                <p className="mt-1 text-sm text-slate-700">{cleanNotes}</p>
              </div>
            )}
          </div>

          {/* Riwayat Keputusan Verifikasi Guru */}
          <ReviewHistoryList reviews={reviews} />

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#23a455]" />
                  Timeline Laporan Progres ({timelineItems.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Riwayat perubahan pengerjaan project dan bukti gambar dari siswa (Signed URL privat).
                </p>
              </div>
            </div>
            <ProgressTimeline
              items={timelineItems}
              isTeacher={true}
              latestReviewNotes={latestReviewNotes}
            />
          </div>

          {/* Diskusi & Komentar Project */}
          <ProjectCommentsSection
            projectId={project.id}
            currentUserId={user.id}
            currentUserRole="teacher"
            comments={comments}
            progressOptions={timelineItems.map((item) => ({
              id: item.id,
              title: item.title,
            }))}
          />
        </div>

        {/* Kolom Kanan: Panel Samping (5 dari 12 kolom) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24">
          {/* Panel Keputusan Persetujuan Guru */}
          <ProjectApprovalPanel
            projectId={project.id}
            approvalStatus={project.approval_status}
            isGroup={project.is_group}
            totalInvitedMembers={invitedMembers.length}
            acceptedInvitedMembers={acceptedInvitedCount}
            declinedInvitedMembers={declinedInvitedCount}
          />

          {/* Pembuat & Anggota Project */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-3.5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
              {project.is_group ? (
                <Users className="h-4 w-4 text-[#23a455]" />
              ) : (
                <User className="h-4 w-4 text-[#23a455]" />
              )}
              <h3 className="text-sm font-bold text-slate-900">
                {project.is_group ? 'Ketua & Anggota Tim' : 'Pembuat Project'}
              </h3>
            </div>

            <div className="space-y-2.5">
              {members.map((m) => {
                const invMeta = INVITATION_STATUS_META[m.invitation_status]
                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/teacher/students/${m.user_id}`}
                        className="text-xs font-bold text-slate-900 hover:text-[#23a455] truncate block"
                      >
                        {m.profile?.full_name ?? 'Siswa'}
                      </Link>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {m.profile?.class_name || '-'} · {m.profile?.major || '-'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold shrink-0 ${
                        m.member_role === 'leader'
                          ? 'bg-[#23a455] text-white shadow-2xs'
                          : `border ${invMeta.badgeClass}`
                      }`}
                    >
                      {m.member_role === 'leader' ? 'Ketua' : invMeta.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
