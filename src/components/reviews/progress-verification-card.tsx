'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  reviewProgressUpdateAction,
  type ReviewActionState,
} from '@/lib/actions/reviews'
import {
  CheckCircle2,
  RotateCcw,
  Send,
  AlertCircle,
  MessageSquareQuote,
  RefreshCw,
} from 'lucide-react'

interface ProgressVerificationCardProps {
  projectId: string
  progressId: string
  currentReviewStatus: 'pending' | 'approved' | 'revision_requested'
  fingerprint: string
  latestNote?: string | null
  onVerified?: (decision: 'approved' | 'revision_requested') => void
}

export function ProgressVerificationCard({
  projectId,
  progressId,
  currentReviewStatus,
  fingerprint,
  latestNote,
  onVerified,
}: ProgressVerificationCardProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(currentReviewStatus === 'pending')
  // Tidak ada pilihan bawaan (kosong) agar Guru memilih Setujui atau Revisi secara sadar
  const [decision, setDecision] = useState<
    '' | 'approved' | 'revision_requested'
  >('')
  const [note, setNote] = useState('')
  const [state, setState] = useState<ReviewActionState>({})
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!decision) {
      setState({
        error:
          'Silakan pilih salah satu keputusan terlebih dahulu (Setujui atau Minta Revisi).',
      })
      return
    }
    setState({})

    const fd = new FormData()
    fd.set('project_id', projectId)
    fd.set('progress_id', progressId)
    fd.set('decision', decision)
    fd.set('note', note)
    fd.set('expected_fingerprint', fingerprint)

    startTransition(async () => {
      const res = await reviewProgressUpdateAction({}, fd)
      setState(res)
      if (res.success) {
        setIsOpen(false)
        setDecision('')
        setNote('')
        onVerified?.(decision)
      }
    })
  }

  return (
    <div className="rounded-xl border border-brand/30 bg-brand-light/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-brand-dark flex items-center gap-1.5 uppercase tracking-wider">
          <CheckCircle2 className="h-4 w-4 text-brand" />
          Verifikasi Laporan Progres oleh Guru
        </span>

        <button
          type="button"
          onClick={() => {
            setIsOpen((prev) => !prev)
            setState({})
          }}
          className="text-xs font-semibold text-brand hover:underline cursor-pointer"
        >
          {isOpen ? 'Tutup Panel' : 'Ubah / Verifikasi Progres'}
        </button>
      </div>

      {state.error && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-3 space-y-2 text-xs text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{state.error}</span>
          </div>
          {state.versionConflict && (
            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang Versi Terbaru
            </button>
          )}
        </div>
      )}

      {state.success && (
        <div role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 flex items-start gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-brand" />
          <span>{state.success}</span>
        </div>
      )}

      {isOpen ? (
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <p className="text-xs font-medium text-slate-600">
            Pilih salah satu keputusan di bawah secara sadar sebelum menyimpan:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer text-xs font-bold transition-colors ${
                decision === 'approved'
                  ? 'border-brand bg-white text-brand-dark ring-1 ring-brand shadow-xs'
                  : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name={`decision-${progressId}`}
                value="approved"
                checked={decision === 'approved'}
                onChange={() => setDecision('approved')}
                className="accent-brand h-4 w-4"
              />
              <CheckCircle2 className="h-4 w-4 text-brand" />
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
                name={`decision-${progressId}`}
                value="revision_requested"
                checked={decision === 'revision_requested'}
                onChange={() => setDecision('revision_requested')}
                className="accent-orange-600 h-4 w-4"
              />
              <RotateCcw className="h-4 w-4 text-orange-600" />
              Minta Revisi Progres
            </label>
          </div>

          <div>
            <textarea
              rows={2}
              aria-label="Catatan guru untuk siswa"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required={decision === 'revision_requested'}
              placeholder={
                decision === 'revision_requested'
                  ? 'Tuliskan catatan apa saja yang harus diperbaiki oleh siswa (wajib min. 5 karakter)...'
                  : 'Catatan tambahan atau feedback guru (opsional)...'
              }
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isPending || !decision}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                decision === 'revision_requested'
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-brand hover:bg-brand-hover'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              {isPending
                ? 'Menyimpan...'
                : !decision
                  ? 'Pilih Keputusan Terlebih Dahulu'
                  : decision === 'revision_requested'
                    ? 'Kirim Permintaan Revisi'
                    : 'Setujui Progres Ini'}
            </button>
          </div>
        </form>
      ) : (
        latestNote && (
          <div className="flex items-start gap-2 text-xs text-slate-700 bg-white/90 p-2.5 rounded-lg border border-slate-200/80">
            <MessageSquareQuote className="h-4 w-4 text-brand shrink-0 mt-0.5" />
            <p className="italic">&ldquo;{latestNote}&rdquo;</p>
          </div>
        )
      )}
    </div>
  )
}
