import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FolderKanban,
  Lock,
  PlusCircle,
  RotateCcw,
  Send,
  ShieldAlert,
  User,
  Users,
  X,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/supabase/server'
import {
  respondInvitationAction,
  resubmitRevisedProjectAction,
} from '@/lib/actions/projects'
import { getProjectTimelineWithSignedUrls } from '@/lib/actions/progress'
import { ProgressTimeline } from '@/components/progress/progress-timeline'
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

interface StudentProjectDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function StudentProjectDetailPage({
  params,
}: StudentProjectDetailPageProps) {
  const { user } = await requireRole('student')
  const { id } = await params
  const adminSupabase = createAdminClient()

  const { data: project } = await adminSupabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single<Project>()

  if (!project) {
    notFound()
  }

  // Ambil daftar anggota beserta profilnya, riwayat review guru, komentar, dan timeline progres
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

  const isOwner = project.owner_id === user.id
  const myMembership = members.find((m) => m.user_id === user.id)

  // Proteksi akses ketat (Bab 7.1 & Bab 16.3):
  // Siswa yang bukan pemilik, atau anggota yang sudah menolak/dikeluarkan tidak boleh membuka halaman ini
  const canAccess =
    isOwner ||
    (myMembership &&
      (myMembership.invitation_status === 'accepted' ||
        myMembership.invitation_status === 'pending'))

  if (!canAccess) {
    notFound()
  }

  const isPendingInvitee =
    myMembership &&
    myMembership.member_role === 'member' &&
    myMembership.invitation_status === 'pending'

  const invitedMembers = members.filter((m) => m.member_role === 'member')
  const acceptedInvitedCount = invitedMembers.filter(
    (m) => m.invitation_status === 'accepted'
  ).length
  const declinedMembers = invitedMembers.filter(
    (m) => m.invitation_status === 'declined'
  )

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

  const latestSubmissionReview = reviews.find(
    (r) => r.review_type === 'project_submission'
  )

  // Peta catatan verifikasi/revisi terbaru untuk setiap laporan progres (reviews sudah urut terbaru)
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
  const isApproved = project.approval_status === 'approved'
  const canContributeWorkspace =
    isApproved &&
    (isOwner || myMembership?.invitation_status === 'accepted')
  const { sourceUrl, cleanNotes } = unpackProjectNotes(project.notes)

  return (
    <div className="space-y-6">
      {/* Header & Navigasi */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Daftar Project Saya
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#23a455] bg-[#eaf8ef] px-3.5 py-2 text-xs font-bold text-[#145e30] hover:bg-[#23a455] hover:text-white transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              Link Sumber / Lomba
            </a>
          )}
          {project.result_url && (
            <a
              href={project.result_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              Link Hasil / Demo
            </a>
          )}

          {isOwner && project.is_group && (
            <Link
              href={`/dashboard/projects/${project.id}/members`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
            >
              <Users className="h-4 w-4" />
              Kelola Anggota
            </Link>
          )}

          {isOwner && project.approval_status !== 'rejected' && (
            <Link
              href={`/dashboard/projects/${project.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors"
            >
              <Edit3 className="h-4 w-4" />
              {project.approval_status === 'revision_requested'
                ? 'Perbaiki & Ajukan Ulang'
                : 'Edit Project'}
            </Link>
          )}
        </div>
      </div>

      {/* Banner Konfirmasi Undangan jika siswa yang membuka adalah anggota yang belum menjawab */}
      {isPendingInvitee && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-amber-900">
              Anda Diundang Sebagai Anggota Project Kelompok Ini
            </h3>
            <p className="mt-1 text-xs text-amber-800">
              Project kelompok hanya dapat diteruskan ke antrean persetujuan Guru setelah seluruh anggota menerima undangan.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <form action={respondInvitationAction}>
              <input type="hidden" name="project_id" value={project.id} />
              <input type="hidden" name="decision" value="accepted" />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Terima Undangan
              </button>
            </form>
            <form action={respondInvitationAction}>
              <input type="hidden" name="project_id" value={project.id} />
              <input type="hidden" name="decision" value="declined" />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
                Tolak
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Peringatan jika ada anggota kelompok yang menolak undangan */}
      {project.is_group &&
        declinedMembers.length > 0 &&
        (project.approval_status === 'pending_members' ||
          project.approval_status === 'revision_requested') && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-red-900">
                  Terdapat Anggota Kelompok yang Menolak Undangan
                </h3>
                <p className="mt-1 text-xs text-red-800 leading-relaxed">
                  Pengajuan belum dapat diteruskan ke Guru karena{' '}
                  <strong>
                    {declinedMembers
                      .map((m) => m.profile?.full_name ?? 'Siswa')
                      .join(', ')}
                  </strong>{' '}
                  menolak undangan. Ketua kelompok perlu menghapus atau mengganti anggota tersebut di menu Kelola Anggota.
                </p>
              </div>
            </div>
            {isOwner && (
              <Link
                href={`/dashboard/projects/${project.id}/members`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors shrink-0"
              >
                <Users className="h-4 w-4" />
                Perbaiki Anggota
              </Link>
            )}
          </div>
        )}

      {/* Banner Catatan Revisi / Penolakan dari Guru */}
      {(project.approval_status === 'revision_requested' ||
        project.approval_status === 'rejected') &&
        latestSubmissionReview && (
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              project.approval_status === 'revision_requested'
                ? 'bg-orange-50 border-orange-200 text-orange-950'
                : 'bg-red-50 border-red-200 text-red-950'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-orange-600 shrink-0" />
                <h3 className="text-sm font-bold">
                  {project.approval_status === 'revision_requested'
                    ? 'Guru Meminta Revisi Pengajuan Project'
                    : 'Pengajuan Project Ditolak oleh Guru'}
                </h3>
              </div>

              {isOwner &&
                project.approval_status === 'revision_requested' && (
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/dashboard/projects/${project.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit Pengajuan
                    </Link>
                    <form action={resubmitRevisedProjectAction}>
                      <input
                        type="hidden"
                        name="project_id"
                        value={project.id}
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Ajukan Ulang Sekarang
                      </button>
                    </form>
                  </div>
                )}
            </div>

            {latestSubmissionReview.note && (
              <div className="rounded-xl bg-white/90 border border-orange-200/70 p-3.5 text-xs sm:text-sm text-slate-800 whitespace-pre-line">
                <span className="font-bold block text-xs text-slate-500 uppercase mb-1">
                  Catatan Guru ({latestSubmissionReview.reviewer?.full_name ?? 'Guru'}):
                </span>
                {latestSubmissionReview.note}
              </div>
            )}
          </div>
        )}

      {/* Banner Status Persetujuan Umum */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-3 ${approvalMeta.badgeClass}`}
      >
        {isApproved ? (
          <CheckCircle2 className="h-5 w-5 text-[#23a455] shrink-0 mt-0.5" />
        ) : (
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
        )}
        <div className="text-xs sm:text-sm flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">
              Status Persetujuan: {approvalMeta.label}
            </p>
            {project.is_group && (
              <span className="font-semibold">
                Konfirmasi Anggota: {acceptedInvitedCount} /{' '}
                {invitedMembers.length} Setuju
              </span>
            )}
          </div>
          <p className="mt-0.5 opacity-90">{approvalMeta.description}</p>
        </div>
      </div>

      {/* Konten Utama: 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri: Deskripsi, Timeline Progres, & Riwayat Verifikasi */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-[#23a455]" />
              Rincian & Deskripsi Project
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

          {/* Bagian Timeline Progres */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#23a455]" />
                  Timeline Laporan Progres ({timelineItems.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Riwayat perubahan project dan dokumentasi bukti visual (maks. 1 MB per gambar).
                </p>
              </div>

              {canContributeWorkspace && (
                <Link
                  href={`/dashboard/projects/${project.id}/progress/new`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors shadow-xs"
                >
                  <PlusCircle className="h-4 w-4" />
                  Tambah Progres
                </Link>
              )}
            </div>

            {!canContributeWorkspace && timelineItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                <Lock className="h-7 w-7 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">
                  Pengiriman Progres Masih Terkunci
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                  Sesuai aturan sistem, siswa baru dapat mengirim laporan progres dan bukti gambar setelah seluruh anggota kelompok menyetujui undangan dan pengajuan project berstatus{' '}
                  <span className="font-semibold text-[#23a455]">
                    Disetujui (approved)
                  </span>{' '}
                  oleh Guru Pengelola.
                </p>
              </div>
            ) : (
              <ProgressTimeline
                items={timelineItems}
                currentUserId={user.id}
                isProjectOwner={isOwner}
                latestReviewNotes={latestReviewNotes}
              />
            )}
          </div>

          {/* Riwayat Keputusan Verifikasi Guru */}
          <ReviewHistoryList reviews={reviews} />

          {/* Diskusi & Komentar Project */}
          <ProjectCommentsSection
            projectId={project.id}
            currentUserId={user.id}
            currentUserRole="student"
            comments={comments}
            progressOptions={timelineItems.map((item) => ({
              id: item.id,
              title: item.title,
            }))}
          />
        </div>

        {/* Kolom Kanan: Ketua & Anggota Kelompok */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                {project.is_group ? (
                  <Users className="h-5 w-5 text-[#23a455]" />
                ) : (
                  <User className="h-5 w-5 text-[#23a455]" />
                )}
                {project.is_group ? 'Tim Kelompok' : 'Pemilik Project'}
              </h3>
              {isOwner &&
                project.is_group &&
                (project.approval_status === 'pending_members' ||
                  project.approval_status === 'revision_requested') && (
                  <Link
                    href={`/dashboard/projects/${project.id}/members`}
                    className="text-xs font-semibold text-[#23a455] hover:underline"
                  >
                    Kelola
                  </Link>
                )}
            </div>

            <div className="space-y-3">
              {members.map((m) => {
                const invMeta = INVITATION_STATUS_META[m.invitation_status]
                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {m.profile?.full_name ?? 'Siswa'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.profile?.class_name || '-'} ·{' '}
                        {m.profile?.major || '-'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          m.member_role === 'leader'
                            ? 'bg-[#23a455] text-white'
                            : `border ${invMeta.badgeClass}`
                        }`}
                      >
                        {m.member_role === 'leader'
                          ? 'Ketua'
                          : invMeta.label}
                      </span>
                    </div>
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
