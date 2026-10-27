'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import {
  deleteProgressUpdateAction,
  type TimelineProgressItem,
} from '@/lib/actions/progress'
import {
  PROGRESS_REVIEW_STATUS_META,
  WORK_STATUS_META,
} from '@/lib/constants/project'
import {
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  FileImage,
  RotateCcw,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react'
import { ProgressVerificationCard } from '@/components/reviews/progress-verification-card'

interface ProgressTimelineProps {
  items: TimelineProgressItem[]
  currentUserId?: string
  isProjectOwner?: boolean
  isTeacher?: boolean
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

export function ProgressTimeline({
  items,
  currentUserId,
  isProjectOwner = false,
  isTeacher = false,
}: ProgressTimelineProps) {
  const [lightboxImage, setLightboxImage] = useState<{
    url: string
    caption: string | null
    title: string
    size: number
  } | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [isDeleting, startDeleteTransition] = useTransition()

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
        <p className="text-sm font-semibold text-slate-700">
          Belum Ada Laporan Progres
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Setiap laporan progres baru akan tercatat sebagai riwayat berurutan di timeline ini tanpa menimpa laporan sebelumnya.
        </p>
      </div>
    )
  }

  const totalCount = items.length

  const handleConfirmDelete = (progressId: string, projectId: string) => {
    const fd = new FormData()
    fd.set('progress_id', progressId)
    fd.set('project_id', projectId)

    startDeleteTransition(async () => {
      await deleteProgressUpdateAction(fd)
      setConfirmDeleteId(null)
    })
  }

  return (
    <>
      <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:top-3 before:bottom-3 before:left-2.5 sm:before:left-3.5 before:w-0.5 before:bg-[#23a455]/25">
        {items.map((item, idx) => {
          const reportNumber = totalCount - idx
          const workMeta = WORK_STATUS_META[item.status]
          const reviewMeta = PROGRESS_REVIEW_STATUS_META[item.review_status]
          const formattedDate = new Date(item.created_at).toLocaleString(
            'id-ID',
            {
              dateStyle: 'medium',
              timeStyle: 'short',
            }
          )

          const canModifyItem =
            Boolean(currentUserId) &&
            item.review_status !== 'approved' &&
            (item.submitted_by === currentUserId || isProjectOwner)

          return (
            <div key={item.id} className="relative">
              {/* Titik Timeline */}
              <div className="absolute -left-6 sm:-left-8 top-1.5 h-5 w-5 sm:h-6 sm:w-6 rounded-full bg-[#23a455] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-white shadow-xs">
                {reportNumber}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 space-y-4">
                {/* Header Laporan */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#23a455]">
                        Laporan #{reportNumber}
                      </span>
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
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-slate-900">
                      {item.title}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formattedDate}
                    </span>

                    {canModifyItem && (
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/dashboard/projects/${item.project_id}/progress/${item.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#23a455] hover:text-[#23a455] transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId(
                              confirmDeleteId === item.id ? null : item.id
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Konfirmasi Hapus Laporan Progres */}
                {confirmDeleteId === item.id && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-red-800 font-medium">
                      Yakin ingin menghapus <strong>Laporan #{reportNumber}</strong> beserta seluruh gambar buktinya?
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() =>
                          handleConfirmDelete(item.id, item.project_id)
                        }
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        {isDeleting ? 'Menghapus...' : 'Ya, Hapus Laporan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                {/* Identitas Pengirim (Penting untuk Timeline Bersama Kelompok) */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 bg-white rounded-xl px-3 py-2 border border-slate-200/80">
                  <UserCircle2 className="h-4 w-4 text-[#23a455] shrink-0" />
                  <span>
                    Dikirim oleh:{' '}
                    <strong className="text-slate-900">
                      {item.submitter?.full_name ?? 'Siswa'}
                    </strong>
                    {item.submitter?.class_name && (
                      <span className="text-slate-500">
                        {' '}
                        ({item.submitter.class_name} ·{' '}
                        {item.submitter.major || '-'})
                      </span>
                    )}
                  </span>
                </div>

                {/* Deskripsi Perubahan */}
                <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {item.description}
                </p>

                {/* Banner Status Verifikasi Guru untuk Siswa jika diminta revisi */}
                {!isTeacher && item.review_status === 'revision_requested' && (
                  <div className="rounded-xl bg-orange-50 border border-orange-200 p-3.5 space-y-1">
                    <span className="text-xs font-bold text-orange-900 flex items-center gap-1.5">
                      <RotateCcw className="h-4 w-4 text-orange-600" />
                      Guru Meminta Revisi pada Laporan Progres Ini
                    </span>
                    <p className="text-xs text-orange-800">
                      Silakan klik tombol <strong>Edit</strong> di kanan atas untuk memperbaiki laporan pengerjaan atau mengganti bukti gambar sesuai arahan guru.
                    </p>
                  </div>
                )}

                {/* Panel Verifikasi Progres untuk Guru */}
                {isTeacher && (
                  <ProgressVerificationCard
                    projectId={item.project_id}
                    progressId={item.id}
                    currentReviewStatus={item.review_status}
                  />
                )}

                {/* Galeri Bukti Gambar */}
                {item.evidence.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-200/70">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <FileImage className="h-4 w-4 text-[#23a455]" />
                      Bukti Visual ({item.evidence.length} Gambar)
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {item.evidence.map((ev) => (
                        <div
                          key={ev.id}
                          className="group rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs flex flex-col justify-between"
                        >
                          <div className="relative aspect-video bg-slate-100 overflow-hidden">
                            {ev.signed_url ? (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={ev.signed_url}
                                  alt={ev.caption || item.title}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxImage({
                                      url: ev.signed_url!,
                                      caption: ev.caption,
                                      title: item.title,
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
                            {ev.caption ? (
                              <p className="text-xs font-medium text-slate-800 line-clamp-2">
                                {ev.caption}
                              </p>
                            ) : (
                              <p className="text-xs italic text-slate-400">
                                Tanpa caption
                              </p>
                            )}
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>
                                {ev.mime_type.replace('image/', '').toUpperCase()}
                              </span>
                              <span>{formatBytes(ev.file_size)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Modal Lightbox Perbesar Gambar */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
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
