'use client'

import { useActionState } from 'react'
import {
  updateStudentOwnPasswordAction,
  type UpdateStudentState,
} from '@/lib/actions/students'
import { KeyRound, CheckCircle2, AlertCircle, Save } from 'lucide-react'

const initialState: UpdateStudentState = {}

export function StudentPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    updateStudentOwnPasswordAction,
    initialState
  )

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
      <div className="flex items-center gap-2.5">
        <div className="h-9 w-9 rounded-xl bg-brand-light flex items-center justify-center">
          <KeyRound className="h-5 w-5 text-brand" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Ubah Password Akun
          </h3>
          <p className="text-xs text-slate-500">
            Ganti password awal dari guru dengan password pribadi yang aman.
          </p>
        </div>
      </div>

      {state.error && (
        <div role="alert" className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700">{state.error}</p>
        </div>
      )}

      {state.success && (
        <div role="status" className="mt-4 rounded-xl bg-brand-light border border-brand/30 p-3.5 flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-brand-dark">{state.success}</p>
        </div>
      )}

      <form action={formAction} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="password"
            className="block text-sm font-semibold text-slate-700"
          >
            Password Baru <span className="text-red-500">*</span>
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={6}
            placeholder="Minimal 6 karakter"
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <div>
          <label
            htmlFor="confirm_password"
            className="block text-sm font-semibold text-slate-700"
          >
            Konfirmasi Password Baru <span className="text-red-500">*</span>
          </label>
          <input
            id="confirm_password"
            name="confirm_password"
            type="password"
            required
            minLength={6}
            placeholder="Ulangi password baru"
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {isPending ? 'Menyimpan Password...' : 'Perbarui Password'}
        </button>
      </form>
    </div>
  )
}
