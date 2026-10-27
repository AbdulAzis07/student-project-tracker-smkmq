'use client'

import { useState, useTransition } from 'react'
import { Trash2, AlertTriangle } from 'lucide-react'
import { deleteStudentByTeacherAction } from '@/lib/actions/students'

interface DeleteStudentButtonProps {
  studentId: string
  studentName: string
  redirectAfter?: boolean
  compact?: boolean
}

export function DeleteStudentButton({
  studentId,
  studentName,
  redirectAfter = false,
  compact = false,
}: DeleteStudentButtonProps) {
  const [confirming, setConfirming] = useState(false)
  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    const fd = new FormData()
    fd.set('student_id', studentId)
    fd.set('redirect_after', redirectAfter ? 'true' : 'false')

    startTransition(async () => {
      await deleteStudentByTeacherAction(fd)
    })
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={
          compact
            ? 'inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer'
            : 'w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer'
        }
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{compact ? 'Hapus' : 'Hapus Akun Siswa Ini'}</span>
      </button>
    )
  }

  return (
    <div
      className={
        compact
          ? 'inline-flex items-center gap-1.5 rounded-xl bg-red-50 border border-red-200 px-2.5 py-1'
          : 'rounded-xl bg-red-50 border border-red-200 p-3.5 space-y-2.5'
      }
    >
      {!compact && (
        <div className="flex items-start gap-2 text-xs text-red-800">
          <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <p>
            Hapus permanen akun <strong>{studentName}</strong> beserta data terkaitnya?
          </p>
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={isPending}
          onClick={handleDelete}
          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {isPending ? 'Menghapus...' : 'Ya, Hapus'}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setConfirming(false)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Batal
        </button>
      </div>
    </div>
  )
}
