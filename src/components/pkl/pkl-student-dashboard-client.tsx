'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { Dialog } from '@/components/ui/dialog'
import {
  Calendar,
  Clock,
  Edit3,
  ImageIcon,
  MessageSquareWarning,
  Search,
  Trash2,
} from 'lucide-react'
import { deletePklLogbookAction } from '@/lib/actions/pkl'
import {
  formatDurationMinutes,
  PKL_REVIEW_STATUS_META,
} from '@/lib/constants/pkl'
import type { PklLogbookWithRelations } from '@/lib/queries/pkl'
import { formatDateTimeWIB, formatDateWIB } from '@/lib/utils/date'
import { PklExportButton } from '@/components/pkl/pkl-export-button'

interface PklStudentDashboardClientProps {
  logbooks: PklLogbookWithRelations[]
}

export function PklStudentDashboardClient({
  logbooks,
}: PklStudentDashboardClientProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{
    id: string
    title: string
  } | null>(null)
  const [isPending, startTransition] = useTransition()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logbooks.filter((item) => {
      if (statusFilter !== 'all' && item.review_status !== statusFilter) {
        return false
      }
      if (fromDate && item.log_date < fromDate) return false
      if (toDate && item.log_date > toDate) return false
      if (q) {
        const hay = `${item.title} ${item.description}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [logbooks, search, statusFilter, fromDate, toDate])

  const filteredMinutes = useMemo(
    () => filtered.reduce((acc, item) => acc + item.duration_minutes, 0),
    [filtered]
  )

  const handleDelete = (id: string) => {
    setPendingDelete(null)
    setDeleteError(null)
    setDeletingId(id)
    startTransition(async () => {
      const res = await deletePklLogbookAction(id)
      setDeletingId(null)
      if (res?.error) {
        setDeleteError(res.error)
      }
    })
  }

  return (
    <div className="space-y-4">
      {/* Toolbar Filter & Export */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul atau deskripsi kegiatan..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Menunggu Verifikasi</option>
              <option value="approved">Terverifikasi Guru</option>
              <option value="revision_requested">Perlu Revisi</option>
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                title="Dari tanggal"
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
              <span className="text-xs text-slate-500">–</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                title="Sampai tanggal"
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <PklExportButton
            from={fromDate || undefined}
            to={toDate || undefined}
            status={statusFilter}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span>
            Menampilkan <strong className="text-slate-800">{filtered.length}</strong> dari{' '}
            {logbooks.length} logbook
          </span>
          <span>
            Akumulasi durasi terfilter:{' '}
            <strong className="text-brand-dark">
              {formatDurationMinutes(filteredMinutes)}
            </strong>
          </span>
        </div>
      </div>

      {deleteError && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {deleteError}
        </div>
      )}

      {/* Daftar Logbook */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Belum ada logbook PKL yang sesuai.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Klik tombol &ldquo;Isi Logbook Hari Ini&rdquo; untuk mulai mencatat kegiatan PKL Anda.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const statusMeta = PKL_REVIEW_STATUS_META[item.review_status]
            const canModify = item.review_status !== 'approved'

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        <Calendar className="h-3.5 w-3.5 text-slate-500" />
                        {formatDateWIB(item.log_date)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-brand-light px-2.5 py-1 text-xs font-semibold text-brand-dark">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDurationMinutes(item.duration_minutes)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-900">
                      {item.title}
                    </h4>
                  </div>

                  {canModify && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/dashboard/pkl/${item.id}/edit`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <button
                        type="button"
                        disabled={isPending && deletingId === item.id}
                        onClick={() =>
                          setPendingDelete({ id: item.id, title: item.title })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {item.description}
                </p>

                {item.review_note && (
                  <div
                    className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                      item.review_status === 'revision_requested'
                        ? 'bg-orange-50 border-orange-200 text-orange-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <MessageSquareWarning className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        Catatan Guru{item.reviewer ? ` (${item.reviewer.full_name})` : ''}:
                      </p>
                      <p className="mt-0.5 whitespace-pre-line">{item.review_note}</p>
                    </div>
                  </div>
                )}

                {item.evidence.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-2.5">
                      <ImageIcon className="h-3.5 w-3.5" />
                      Dokumentasi Kegiatan ({item.evidence.length})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {item.evidence.map((ev) => (
                        <a
                          key={ev.id}
                          href={ev.signed_url ?? '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="group block rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                        >
                          <div className="aspect-video bg-slate-200 overflow-hidden">
                            {ev.signed_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={ev.signed_url}
                                alt={ev.caption || 'Dokumentasi PKL'}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                              />
                            ) : null}
                          </div>
                          {ev.caption && (
                            <p className="px-2 py-1.5 text-[11px] text-slate-600 line-clamp-2">
                              {ev.caption}
                            </p>
                          )}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span>Dicatat pada {formatDateTimeWIB(item.created_at)}</span>
                  {item.reviewed_at && (
                    <span>
                      Diperiksa {formatDateTimeWIB(item.reviewed_at)}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {pendingDelete && (
        <Dialog
          labelledBy="pkl-delete-title"
          onClose={() => setPendingDelete(null)}
          panelClassName="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        >
          <div className="p-5 space-y-2">
            <h3
              id="pkl-delete-title"
              className="text-base font-bold text-slate-900"
            >
              Hapus logbook ini?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Logbook &ldquo;{pendingDelete.title}&rdquo; akan dihapus
              permanen beserta dokumentasinya. Tindakan ini tidak bisa
              dibatalkan.
            </p>
          </div>
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              data-autofocus
              onClick={() => setPendingDelete(null)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => handleDelete(pendingDelete.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Hapus Logbook
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
