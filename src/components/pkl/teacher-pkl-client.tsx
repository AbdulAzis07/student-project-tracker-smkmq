'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ImageIcon,
  MessageSquareWarning,
  RotateCcw,
  Search,
  User,
} from 'lucide-react'
import { reviewPklLogbookAction } from '@/lib/actions/pkl'
import {
  formatDurationMinutes,
  PKL_REVIEW_STATUS_META,
} from '@/lib/constants/pkl'
import type { PklLogbookWithRelations } from '@/lib/queries/pkl'
import { formatDateTimeWIB, formatDateWIB } from '@/lib/utils/date'
import type { PklProfile, Profile } from '@/types/database.types'
import { PklExportButton } from '@/components/pkl/pkl-export-button'

interface TeacherPklClientProps {
  logbooks: PklLogbookWithRelations[]
  students: Array<Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>>
  pklProfilesByStudent: Record<string, PklProfile>
}

export function TeacherPklClient({
  logbooks,
  students,
  pklProfilesByStudent,
}: TeacherPklClientProps) {
  const [search, setSearch] = useState('')
  const [studentFilter, setStudentFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [revisionTargetId, setRevisionTargetId] = useState<string | null>(null)
  const [revisionNotes, setRevisionNotes] = useState<Record<string, string>>({})
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  )
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logbooks.filter((item) => {
      if (studentFilter !== 'all' && item.student_id !== studentFilter) {
        return false
      }
      if (statusFilter !== 'all' && item.review_status !== statusFilter) {
        return false
      }
      if (fromDate && item.log_date < fromDate) return false
      if (toDate && item.log_date > toDate) return false
      if (q) {
        const company = pklProfilesByStudent[item.student_id]?.company_name ?? ''
        const studentName = item.student?.full_name ?? ''
        const hay = `${studentName} ${company} ${item.title} ${item.description}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [logbooks, studentFilter, statusFilter, fromDate, toDate, search, pklProfilesByStudent])

  const filteredMinutes = useMemo(
    () => filtered.reduce((acc, item) => acc + item.duration_minutes, 0),
    [filtered]
  )

  const handleReview = (
    logbookId: string,
    decision: 'approved' | 'revision_requested'
  ) => {
    setFeedback(null)
    setActiveId(logbookId)
    const note = revisionNotes[logbookId] ?? ''

    startTransition(async () => {
      const res = await reviewPklLogbookAction(logbookId, decision, note)
      setActiveId(null)
      if (res.error) {
        setFeedback({ type: 'error', text: res.error })
      } else {
        setFeedback({
          type: 'success',
          text: res.success ?? 'Verifikasi berhasil disimpan.',
        })
        if (decision === 'revision_requested') {
          setRevisionTargetId(null)
        }
      }
    })
  }

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search aria-hidden="true" className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              aria-label="Cari logbook PKL"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa, DUDI, judul, atau deskripsi..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <select
            value={studentFilter}
            aria-label="Filter siswa"
            onChange={(e) => setStudentFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="all">Semua Siswa Kelas XII</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.class_name || '-'})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            aria-label="Filter status verifikasi"
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          >
            <option value="all">Semua Status</option>
            <option value="pending">Menunggu Verifikasi</option>
            <option value="approved">Terverifikasi</option>
            <option value="revision_requested">Perlu Revisi</option>
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fromDate}
              aria-label="Dari tanggal"
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
            <span className="text-xs text-slate-500">–</span>
            <input
              type="date"
              value={toDate}
              aria-label="Sampai tanggal"
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          {studentFilter !== 'all' && (
            <PklExportButton
              studentId={studentFilter}
              from={fromDate || undefined}
              to={toDate || undefined}
              status={statusFilter}
              label="Export .docx Siswa"
            />
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span>
            Menampilkan <strong className="text-slate-800">{filtered.length}</strong> logbook
          </span>
          <span>
            Total durasi terfilter:{' '}
            <strong className="text-brand-dark">
              {formatDurationMinutes(filteredMinutes)}
            </strong>
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-brand-light border-brand/30 text-brand-dark'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Tidak ada logbook PKL yang sesuai dengan filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const statusMeta = PKL_REVIEW_STATUS_META[item.review_status]
            const pklInfo = pklProfilesByStudent[item.student_id]
            const isRevisionOpen = revisionTargetId === item.id
            const isWorking = isPending && activeId === item.id

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 text-white px-2.5 py-1 font-semibold">
                        <User className="h-3.5 w-3.5" />
                        {item.student?.full_name ?? 'Siswa'}
                      </span>
                      <span className="text-slate-500 font-medium">
                        {[item.student?.class_name, item.student?.major]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {pklInfo?.company_name && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 font-medium">
                          <Building2 className="h-3.5 w-3.5 text-slate-500" />
                          {pklInfo.company_name}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        <Calendar className="h-3.5 w-3.5 text-slate-500" />
                        {formatDateWIB(item.log_date)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-brand-light px-2.5 py-1 text-xs font-semibold text-brand-dark">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDurationMinutes(item.duration_minutes)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-slate-900 pt-1">
                      {item.title}
                    </h4>
                  </div>

                  {/* Aksi Verifikasi Guru */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <PklExportButton
                      studentId={item.student_id}
                      label="Export .docx"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    />

                    {item.review_status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isWorking}
                        onClick={() => handleReview(item.id, 'approved')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isWorking ? 'Menyimpan...' : 'Setujui'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isWorking}
                      onClick={() =>
                        setRevisionTargetId(isRevisionOpen ? null : item.id)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-800 hover:bg-orange-100 disabled:opacity-60 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Minta Revisi
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {item.description}
                </p>

                {isRevisionOpen && (
                  <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-3.5 space-y-2.5">
                    <label className="block text-xs font-semibold text-orange-900">
                      Catatan Revisi untuk Siswa
                    </label>
                    <textarea
                      rows={2}
                      aria-label="Catatan revisi untuk siswa"
                      value={revisionNotes[item.id] ?? ''}
                      onChange={(e) =>
                        setRevisionNotes((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Tuliskan bagian yang perlu dilengkapi atau diperbaiki siswa..."
                      className="w-full rounded-xl border border-orange-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRevisionTargetId(null)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isWorking}
                        onClick={() => handleReview(item.id, 'revision_requested')}
                        className="rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60 cursor-pointer"
                      >
                        Kirim Permintaan Revisi
                      </button>
                    </div>
                  </div>
                )}

                {item.review_note && !isRevisionOpen && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 flex items-start gap-2">
                    <MessageSquareWarning className="h-4 w-4 shrink-0 mt-0.5 text-slate-500" />
                    <div>
                      <span className="font-semibold">Catatan Verifikasi: </span>
                      <span>{item.review_note}</span>
                    </div>
                  </div>
                )}

                {item.evidence.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-2">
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
                            <p className="px-2 py-1.5 text-xs text-slate-600 line-clamp-2">
                              {ev.caption}
                            </p>
                          )}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span>Dikirim {formatDateTimeWIB(item.created_at)}</span>
                  {item.reviewed_at && (
                    <span>
                      Diverifikasi {formatDateTimeWIB(item.reviewed_at)}
                      {item.reviewer ? ` oleh ${item.reviewer.full_name}` : ''}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
