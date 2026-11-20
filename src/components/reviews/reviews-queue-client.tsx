'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  bulkApproveCompleteProgressAction,
  getProgressReviewDetailAction,
  reviewProgressUpdateAction,
  type DrawerProgressDetailResult,
} from '@/lib/actions/reviews'
import {
  PROGRESS_REVIEW_STATUS_META,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import { formatDateTimeWIB } from '@/lib/utils/date'
import type { ProgressRevisionMeta } from '@/lib/utils/progress-revision'
import type {
  ProgressReviewStatus,
  ProjectWorkStatus,
} from '@/types/database.types'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileImage,
  GitCompareArrows,
  History,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  User,
  X,
} from 'lucide-react'

export interface QueueReviewItem {
  id: string
  project_id: string
  project_name: string
  project_platform: string
  project_is_group: boolean
  title: string
  clean_description: string
  revision_meta: ProgressRevisionMeta | null
  fingerprint: string
  status: ProjectWorkStatus
  review_status: ProgressReviewStatus
  created_at: string
  evidence_count: number
  student_name: string
  student_class: string
  student_major: string
}

interface ReviewsQueueClientProps {
  items: QueueReviewItem[]
  activeTab: string
  eligibleBulkItems: Array<{
    progress_id: string
    project_id: string
    expected_fingerprint: string
    student_name: string
    project_name: string
    title: string
    evidence_count: number
  }>
  totalPendingInFilter: number
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

export function ReviewsQueueClient({
  items,
  activeTab,
  eligibleBulkItems,
  totalPendingInFilter,
}: ReviewsQueueClientProps) {
  const router = useRouter()

  // State lokal agar status langsung update instan di daftar tanpa menunggu reload penuh
  const [localStatusMap, setLocalStatusMap] = useState<
    Record<string, ProgressReviewStatus>
  >({})

  // State Drawer Verifikasi Langsung
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [drawerLoading, setDrawerLoading] = useState(false)
  const [drawerDetail, setDrawerDetail] =
    useState<DrawerProgressDetailResult | null>(null)
  const [decision, setDecision] = useState<
    '' | 'approved' | 'revision_requested'
  >('')
  const [note, setNote] = useState('')
  const [autoNext, setAutoNext] = useState(true)
  const [actionError, setActionError] = useState<string | null>(null)
  const [versionConflict, setVersionConflict] = useState(false)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [isSaving, startSaving] = useTransition()

  // Lightbox gambar di dalam drawer
  const [lightboxImage, setLightboxImage] = useState<{
    url: string
    caption: string | null
    title: string
    size: number
  } | null>(null)

  // State Modal Setujui Massal
  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkMessage, setBulkMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [isBulkPending, startBulkTransition] = useTransition()

  const activeItem = activeIndex !== null ? items[activeIndex] ?? null : null

  const loadDrawerItem = useCallback(async (item: QueueReviewItem) => {
    setDrawerLoading(true)
    setDrawerDetail(null)
    setDecision('')
    setNote('')
    setActionError(null)
    setActionSuccess(null)
    setVersionConflict(false)

    const result = await getProgressReviewDetailAction(item.project_id, item.id)
    setDrawerDetail(result)
    setDrawerLoading(false)
  }, [])

  const openDrawerAt = (idx: number) => {
    const target = items[idx]
    if (!target) return
    setActiveIndex(idx)
    void loadDrawerItem(target)
  }

  const closeDrawer = () => {
    setActiveIndex(null)
    setDrawerDetail(null)
    setLightboxImage(null)
    router.refresh()
  }

  // Tutup drawer dengan tombol Escape
  useEffect(() => {
    if (activeIndex === null) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) {
          setLightboxImage(null)
        } else {
          setActiveIndex(null)
          setDrawerDetail(null)
          router.refresh()
        }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [activeIndex, lightboxImage, router])

  const handleDrawerSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!activeItem || !drawerDetail?.item) return
    if (!decision) {
      setActionError(
        'Silakan pilih salah satu keputusan terlebih dahulu (Setujui atau Minta Revisi).'
      )
      return
    }

    setActionError(null)
    setActionSuccess(null)
    setVersionConflict(false)

    const fd = new FormData()
    fd.set('project_id', activeItem.project_id)
    fd.set('progress_id', activeItem.id)
    fd.set('decision', decision)
    fd.set('note', note)
    fd.set('expected_fingerprint', drawerDetail.item.fingerprint)

    startSaving(async () => {
      const res = await reviewProgressUpdateAction({}, fd)
      if (res.error) {
        setActionError(res.error)
        setVersionConflict(Boolean(res.versionConflict))
        return
      }

      setLocalStatusMap((prev) => ({
        ...prev,
        [activeItem.id]: decision,
      }))
      setActionSuccess(res.success ?? 'Keputusan verifikasi berhasil disimpan.')
      setDecision('')
      setNote('')

      if (autoNext && activeIndex !== null && activeIndex + 1 < items.length) {
        const nextIdx = activeIndex + 1
        setActiveIndex(nextIdx)
        void loadDrawerItem(items[nextIdx])
      } else {
        // Reload detail terbaru pada item yang sama agar badge status di drawer terupdate
        void loadDrawerItem(activeItem)
      }
    })
  }

  const handleBulkApprove = () => {
    setBulkMessage(null)
    const payload = eligibleBulkItems.map((it) => ({
      progress_id: it.progress_id,
      project_id: it.project_id,
      expected_fingerprint: it.expected_fingerprint,
    }))

    startBulkTransition(async () => {
      const res = await bulkApproveCompleteProgressAction(payload)
      setBulkModalOpen(false)
      if (res.error) {
        setBulkMessage({ type: 'error', text: res.error })
      } else {
        if (res.approvedIds && res.approvedIds.length > 0) {
          setLocalStatusMap((prev) => {
            const next = { ...prev }
            res.approvedIds!.forEach((id) => {
              next[id] = 'approved'
            })
            return next
          })
        }
        setBulkMessage({
          type: 'success',
          text: res.success ?? 'Persetujuan massal berhasil dijalankan.',
        })
        router.refresh()
      }
    })
  }

  const remainingEligibleCount = eligibleBulkItems.filter(
    (it) => localStatusMap[it.progress_id] !== 'approved'
  ).length

  return (
    <>
      {/* Baris Aksi Cepat (Verifikasi Alur Cepat & Setujui Massal) */}
      {(activeTab === 'pending' || items.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <ClipboardCheck className="h-4 w-4 text-[#23a455]" />
            <span>
              Klik <strong>Periksa &amp; Verifikasi</strong> untuk memeriksa
              bukti gambar dan memutuskan langsung di halaman ini tanpa
              bolak-balik halaman.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => openDrawerAt(0)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#23a455] bg-[#eaf8ef] px-3.5 py-2 text-xs font-bold text-[#145e30] hover:bg-[#23a455] hover:text-white transition-colors cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                Mulai Periksa Berurutan
              </button>
            )}

            {activeTab === 'pending' && remainingEligibleCount > 0 && (
              <button
                type="button"
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1c8745] transition-colors shadow-xs cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" />
                Setujui Semua yang Lengkap ({remainingEligibleCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Notifikasi Hasil Persetujuan Massal */}
      {bulkMessage && (
        <div
          className={`rounded-2xl border p-4 flex items-start justify-between gap-3 text-xs sm:text-sm ${
            bulkMessage.type === 'success'
              ? 'bg-[#eaf8ef] border-[#23a455]/30 text-[#145e30]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {bulkMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span className="font-medium">{bulkMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBulkMessage(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Daftar Kartu Laporan */}
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada laporan progres yang cocok dengan filter ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeTab === 'pending'
              ? 'Semua laporan progres siswa pada kriteria ini telah selesai diverifikasi oleh Guru.'
              : 'Coba ubah tab status atau tekan Reset Filter untuk melihat laporan lainnya.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {items.map((u, idx) => {
            const effectiveReviewStatus = localStatusMap[u.id] ?? u.review_status
            const workMeta = WORK_STATUS_META[u.status]
            const reviewMeta =
              PROGRESS_REVIEW_STATUS_META[effectiveReviewStatus]

            return (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-[#23a455]/40 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/teacher/projects/${u.project_id}?from=reviews`}
                      className="text-base font-bold text-slate-900 hover:text-[#23a455] transition-colors"
                    >
                      {u.project_name}
                    </Link>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${reviewMeta.badgeClass}`}
                    >
                      {reviewMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${workMeta.badgeClass}`}
                    >
                      Status Kerja: {workMeta.label}
                    </span>
                    {u.revision_meta && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                        <History className="h-3 w-3 text-indigo-600" />
                        Direvisi
                        {u.revision_meta.revisionCount > 1
                          ? ` (${u.revision_meta.revisionCount}x)`
                          : ''}{' '}
                        · {formatDateTimeWIB(u.revision_meta.revisedAt)}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {u.title}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 mt-0.5 break-words">
                      {u.clean_description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <User className="h-3.5 w-3.5 text-[#23a455]" />
                      {u.student_name} ({u.student_class} · {u.student_major})
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium ${
                        u.evidence_count > 0
                          ? 'text-[#145e30]'
                          : 'text-slate-400'
                      }`}
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      {u.evidence_count} Bukti Gambar
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatDateTimeWIB(u.created_at)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openDrawerAt(idx)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1c8745] transition-colors shadow-xs cursor-pointer"
                  >
                    <Eye className="h-4 w-4" />
                    Periksa &amp; Verifikasi
                  </button>
                  <Link
                    href={`/teacher/projects/${u.project_id}?from=reviews`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
                  >
                    Project
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* SLIDE-OVER DRAWER VERIFIKASI LANGSUNG */}
      {activeIndex !== null && activeItem && (
        <div
          onClick={closeDrawer}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header Drawer */}
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-[#eaf8ef] px-2 py-0.5 text-[11px] font-bold text-[#145e30]">
                    Item {activeIndex + 1} / {items.length}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 truncate">
                    {activeItem.project_name}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate mt-1">
                  {activeItem.title}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => openDrawerAt(activeIndex - 1)}
                  title="Laporan Sebelumnya"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= items.length - 1}
                  onClick={() => openDrawerAt(activeIndex + 1)}
                  title="Laporan Berikutnya"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className="hidden sm:inline">Berikutnya</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Tutup panel"
                  className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer ml-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Konten Scrollable Drawer */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {drawerLoading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
                  <Loader2 className="h-7 w-7 animate-spin text-[#23a455]" />
                  <p className="text-xs font-medium">
                    Memuat detail laporan dan bukti gambar privat...
                  </p>
                </div>
              ) : drawerDetail?.error || !drawerDetail?.item ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {drawerDetail?.error ?? 'Gagal memuat detail laporan.'}
                  </span>
                </div>
              ) : (
                <>
                  {/* Meta Info Siswa & Status */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          PROGRESS_REVIEW_STATUS_META[
                            localStatusMap[drawerDetail.item.id] ??
                              drawerDetail.item.review_status
                          ].badgeClass
                        }`}
                      >
                        {
                          PROGRESS_REVIEW_STATUS_META[
                            localStatusMap[drawerDetail.item.id] ??
                              drawerDetail.item.review_status
                          ].label
                        }
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          WORK_STATUS_META[drawerDetail.item.status].badgeClass
                        }`}
                      >
                        Status Kerja:{' '}
                        {WORK_STATUS_META[drawerDetail.item.status].label}
                      </span>
                      {drawerDetail.item.revision_meta && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                          <History className="h-3 w-3 text-indigo-600" />
                          Direvisi (
                          {drawerDetail.item.revision_meta.revisionCount}x) ·{' '}
                          {formatDateTimeWIB(
                            drawerDetail.item.revision_meta.revisedAt
                          )}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {drawerDetail.item.submitter?.full_name ??
                          activeItem.student_name}{' '}
                        <span className="font-normal text-slate-500">
                          ({drawerDetail.item.submitter?.class_name || '-'} ·{' '}
                          {drawerDetail.item.submitter?.major || '-'})
                        </span>
                      </span>
                      <span className="text-slate-500">
                        Dikirim:{' '}
                        {formatDateTimeWIB(drawerDetail.item.created_at)}
                      </span>
                    </div>

                    <div className="pt-1">
                      <Link
                        href={`/teacher/projects/${drawerDetail.item.project_id}?from=reviews`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#23a455] hover:underline"
                      >
                        Buka halaman penuh project ({drawerDetail.project?.name})
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>

                  {/* Perbandingan Revisi (Otomatis Tampil Jika Laporan Pernah Direvisi) */}
                  {drawerDetail.item.revision_meta && (
                    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                          <GitCompareArrows className="h-4 w-4 text-indigo-600" />
                          Laporan Ini Direvisi — Perbandingan Isi Lama vs Baru
                        </span>
                        <span className="text-[11px] font-medium text-indigo-700">
                          Kirim ulang:{' '}
                          {formatDateTimeWIB(
                            drawerDetail.item.revision_meta.revisedAt
                          )}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-red-200 bg-white p-3 space-y-1.5">
                          <span className="inline-block rounded bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                            Versi Sebelumnya
                          </span>
                          <p className="text-xs font-bold text-slate-700">
                            {drawerDetail.item.revision_meta.previousTitle}
                          </p>
                          <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto">
                            {
                              drawerDetail.item.revision_meta
                                .previousDescription
                            }
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#23a455]/40 bg-white p-3 space-y-1.5">
                          <span className="inline-block rounded bg-[#eaf8ef] px-2 py-0.5 text-[10px] font-bold uppercase text-[#145e30]">
                            Versi Terbaru
                          </span>
                          <p className="text-xs font-bold text-slate-900">
                            {drawerDetail.item.title}
                          </p>
                          <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto">
                            {drawerDetail.item.clean_description}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Penjelasan Lengkap Laporan */}
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Penjelasan Laporan Progres
                    </h4>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed break-words max-h-72 overflow-y-auto">
                      {drawerDetail.item.clean_description}
                    </div>
                  </div>

                  {/* Galeri Bukti Gambar */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <FileImage className="h-4 w-4 text-[#23a455]" />
                      Bukti Gambar ({drawerDetail.item.evidence.length})
                    </h4>

                    {drawerDetail.item.evidence.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-900">
                        Laporan ini <strong>tidak memiliki bukti gambar</strong>{' '}
                        (0 gambar).
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {drawerDetail.item.evidence.map((ev) => (
                          <div
                            key={ev.id}
                            className="group rounded-xl border border-slate-200 bg-white overflow-hidden"
                          >
                            <div className="relative aspect-video bg-slate-100 overflow-hidden">
                              {ev.signed_url ? (
                                <>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={ev.signed_url}
                                    alt={ev.caption || drawerDetail.item!.title}
                                    className="h-full w-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        url: ev.signed_url!,
                                        caption: ev.caption,
                                        title: drawerDetail.item!.title,
                                        size: ev.file_size,
                                      })
                                    }
                                    className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                  >
                                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm">
                                      <Eye className="h-3.5 w-3.5 text-[#23a455]" />
                                      Perbesar
                                    </span>
                                  </button>
                                </>
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-xs text-slate-400">
                                  Gambar tidak tersedia
                                </div>
                              )}
                            </div>
                            <div className="p-2.5 space-y-1">
                              {ev.caption && (
                                <p className="text-xs font-medium text-slate-800">
                                  {ev.caption}
                                </p>
                              )}
                              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                                <span>
                                  {ev.mime_type
                                    .replace('image/', '')
                                    .toUpperCase()}
                                </span>
                                <span>{formatBytes(ev.file_size)}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Riwayat Keputusan Khusus Laporan Ini */}
                  {drawerDetail.reviews && drawerDetail.reviews.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Riwayat Keputusan Laporan Ini (
                        {drawerDetail.reviews.length})
                      </h4>
                      <div className="space-y-2">
                        {drawerDetail.reviews.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`font-bold ${
                                  r.decision === 'approved'
                                    ? 'text-[#145e30]'
                                    : 'text-orange-700'
                                }`}
                              >
                                {r.decision === 'approved'
                                  ? 'Disetujui Guru'
                                  : 'Diminta Revisi'}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {formatDateTimeWIB(r.created_at)}
                              </span>
                            </div>
                            {r.note && (
                              <p className="text-slate-700 whitespace-pre-line">
                                {r.note}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer Form Keputusan Verifikasi di Drawer */}
            {!drawerLoading && drawerDetail?.item && (
              <form
                onSubmit={handleDrawerSubmit}
                className="border-t border-slate-200 bg-[#eaf8ef]/40 p-4 sm:p-5 space-y-3 shrink-0"
              >
                {actionError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2 text-xs text-red-700">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{actionError}</span>
                    </div>
                    {versionConflict && (
                      <button
                        type="button"
                        onClick={() => void loadDrawerItem(activeItem)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Muat Versi Terbaru
                      </button>
                    )}
                  </div>
                )}

                {actionSuccess && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0" />
                    <span>{actionSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer text-xs font-bold transition-colors ${
                      decision === 'approved'
                        ? 'border-[#23a455] bg-white text-[#145e30] ring-1 ring-[#23a455] shadow-xs'
                        : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="drawer-decision"
                      value="approved"
                      checked={decision === 'approved'}
                      onChange={() => setDecision('approved')}
                      className="accent-[#23a455] h-4 w-4"
                    />
                    <CheckCircle2 className="h-4 w-4 text-[#23a455]" />
                    Setujui Progres Ini
                  </label>

                  <label
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer text-xs font-bold transition-colors ${
                      decision === 'revision_requested'
                        ? 'border-orange-500 bg-white text-orange-900 ring-1 ring-orange-500 shadow-xs'
                        : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="drawer-decision"
                      value="revision_requested"
                      checked={decision === 'revision_requested'}
                      onChange={() => setDecision('revision_requested')}
                      className="accent-orange-600 h-4 w-4"
                    />
                    <RotateCcw className="h-4 w-4 text-orange-600" />
                    Minta Revisi Progres
                  </label>
                </div>

                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  required={decision === 'revision_requested'}
                  placeholder={
                    decision === 'revision_requested'
                      ? 'Tuliskan alasan revisi dan bagian yang harus diperbaiki siswa (wajib min. 5 karakter)...'
                      : 'Catatan tambahan untuk siswa (opsional)...'
                  }
                  className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoNext}
                      onChange={(e) => setAutoNext(e.target.checked)}
                      className="accent-[#23a455] rounded h-3.5 w-3.5"
                    />
                    Otomatis buka laporan berikutnya setelah disimpan
                  </label>

                  <button
                    type="submit"
                    disabled={isSaving || !decision}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      decision === 'revision_requested'
                        ? 'bg-orange-600 hover:bg-orange-700'
                        : 'bg-[#23a455] hover:bg-[#1c8745]'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {isSaving
                      ? 'Menyimpan...'
                      : !decision
                        ? 'Pilih Keputusan Dahulu'
                        : decision === 'revision_requested'
                          ? 'Kirim Permintaan Revisi'
                          : 'Simpan & Setujui'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI SETUJUI MASSAL */}
      {bulkModalOpen && (
        <div
          onClick={() => !isBulkPending && setBulkModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <CheckCheck className="h-5 w-5 text-[#23a455]" />
                Konfirmasi Setujui Massal ({remainingEligibleCount} Laporan)
              </h3>
              <button
                type="button"
                disabled={isBulkPending}
                onClick={() => setBulkModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
              <p className="leading-relaxed">
                Sistem hanya akan menyetujui laporan berstatus{' '}
                <strong>Menunggu Verifikasi</strong> yang sudah memenuhi kedua
                syarat berikut:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600">
                <li>
                  Memiliki minimal <strong>1 bukti gambar</strong> terlampir.
                </li>
                <li>
                  Memiliki <strong>penjelasan keterangan lengkap</strong> (min.
                  10 karakter) dan tidak sedang diubah siswa.
                </li>
              </ul>

              {totalPendingInFilter > remainingEligibleCount && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  Catatan:{' '}
                  <strong>
                    {totalPendingInFilter - remainingEligibleCount} laporan
                  </strong>{' '}
                  menunggu lainnya tidak memenuhi syarat otomatis (mis. tanpa
                  bukti gambar) dan akan dibiarkan untuk diperiksa manual.
                </div>
              )}

              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                {eligibleBulkItems
                  .filter((it) => localStatusMap[it.progress_id] !== 'approved')
                  .map((it) => (
                    <div
                      key={it.progress_id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">
                          {it.student_name} — {it.project_name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {it.title}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#eaf8ef] px-2 py-0.5 text-[10px] font-bold text-[#145e30]">
                        {it.evidence_count} gambar
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isBulkPending}
                onClick={() => setBulkModalOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isBulkPending || remainingEligibleCount === 0}
                onClick={handleBulkApprove}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-bold text-white hover:bg-[#1c8745] disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" />
                {isBulkPending
                  ? 'Memproses...'
                  : `Ya, Setujui ${remainingEligibleCount} Laporan`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LIGHTBOX PERBESAR GAMBAR DI DRAWER */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {lightboxImage.title}
                </h4>
                <p className="text-xs text-slate-500">
                  {lightboxImage.caption || 'Bukti Visual Progres'} · Ukuran:{' '}
                  {formatBytes(lightboxImage.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-slate-900 max-h-[75vh] flex items-center justify-center overflow-auto p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption || lightboxImage.title}
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
