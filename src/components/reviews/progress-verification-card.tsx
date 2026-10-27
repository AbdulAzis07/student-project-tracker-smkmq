'use client'

import { useState, useTransition } from 'react'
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
} from 'lucide-react'

interface ProgressVerificationCardProps {
  projectId: string
  progressId: string
  currentReviewStatus: 'pending' | 'approved' | 'revision_requested'
  latestNote?: string | null
}

export function ProgressVerificationCard({
  projectId,
  progressId,
  currentReviewStatus,
  latestNote,
}: ProgressVerificationCardProps) {
  const [isOpen, setIsOpen] = useState(currentReviewStatus === 'pending')
  const [decision, setDecision] = useState<'approved' | 'revision_requested'>(
    currentReviewStatus === 'revision_requested' ? 'revision_requested' : 'approved'
  )
  const [note, setNote] = useState(latestNote ?? '')
  const [state, setState] = useState<ReviewActionState>({})
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setState({})

    const fd = new FormData()
    fd.set('project_id', projectId)
    fd.set('progress_id', progressId)
    fd.set('decision', decision)
    fd.set('note', note)

    startTransition(async () => {
      const res = await reviewProgressUpdateAction({}, fd)
      setState(res)
      if (res.success) {
        setIsOpen(false)
      }
    })
  }

  return (
    <div className="rounded-xl border border-[#23a455]/30 bg-[#eaf8ef]/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#145e30] flex items-center gap-1.5 uppercase tracking-wider">
          <CheckCircle2 className="h-4 w-4 text-[#23a455]" />
          Verifikasi Laporan Progres oleh Guru
        </span>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="text-xs font-semibold text-[#23a455] hover:underline cursor-pointer"
        >
          {isOpen ? 'Tutup Panel' : 'Ubah / Verifikasi Progres'}
        </button>
      </div>

      {state.error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 flex items-start gap-2 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{state.error}</span>
        </div>
      )}

      {state.success && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 flex items-start gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#23a455]" />
          <span>{state.success}</span>
        </div>
      )}

      {isOpen ? (
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer text-xs font-bold transition-colors ${
                decision === 'approved'
                  ? 'border-[#23a455] bg-white text-[#145e30] shadow-xs'
                  : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name={`decision-${progressId}`}
                value="approved"
                checked={decision === 'approved'}
                onChange={() => setDecision('approved')}
                className="text-[#23a455] focus:ring-[#23a455]"
              />
              <CheckCircle2 className="h-4 w-4 text-[#23a455]" />
              Setujui Progres Ini
            </label>

            <label
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer text-xs font-bold transition-colors ${
                decision === 'revision_requested'
                  ? 'border-orange-400 bg-white text-orange-900 shadow-xs'
                  : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name={`decision-${progressId}`}
                value="revision_requested"
                checked={decision === 'revision_requested'}
                onChange={() => setDecision('revision_requested')}
                className="text-orange-500 focus:ring-orange-500"
              />
              <RotateCcw className="h-4 w-4 text-orange-600" />
              Minta Revisi Progres
            </label>
          </div>

          <div>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                decision === 'revision_requested'
                  ? 'Tuliskan catatan apa saja yang harus diperbaiki oleh siswa (wajib min. 5 karakter)...'
                  : 'Catatan tambahan atau feedback guru (opsional)...'
              }
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {isPending ? 'Menyimpan...' : 'Simpan Keputusan Verifikasi'}
            </button>
          </div>
        </form>
      ) : (
        latestNote && (
          <div className="flex items-start gap-2 text-xs text-slate-700 bg-white/90 p-2.5 rounded-lg border border-slate-200/80">
            <MessageSquareQuote className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
            <p className="italic">&ldquo;{latestNote}&rdquo;</p>
          </div>
        )
      )}
    </div>
  )
}
