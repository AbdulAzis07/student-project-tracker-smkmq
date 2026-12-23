'use client'

import { useState, useTransition } from 'react'
import { Trash2, AlertTriangle, X } from 'lucide-react'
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
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    const fd = new FormData()
    fd.set('student_id', studentId)
    fd.set('redirect_after', redirectAfter ? 'true' : 'false')

    startTransition(async () => {
      await deleteStudentByTeacherAction(fd)
      setConfirmOpen(false)
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className={
          compact
            ? 'inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer'
            : 'w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer'
        }
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{compact ? 'Hapus' : 'Hapus Akun Siswa Ini'}</span>
      </button>

      {confirmOpen && (
        <div
          onClick={() => !isPending && setConfirmOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 text-left whitespace-normal"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Konfirmasi Hapus Akun Siswa
                </h3>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs sm:text-sm text-slate-700">
              <p className="leading-relaxed">
                Anda akan menghapus akun siswa{' '}
                <strong className="text-slate-900">{studentName}</strong> secara
                permanen.
              </p>
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800 leading-relaxed">
                Seluruh data terkait akun ini (project yang dimiliki, riwayat
                progres, dan komentar yang dikirim oleh siswa ini) akan ikut
                terhapus dan <strong>tidak dapat dikembalikan</strong>.
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isPending ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
