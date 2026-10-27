'use client'

import { useActionState } from 'react'
import {
  updateStudentByTeacherAction,
  type UpdateStudentState,
} from '@/lib/actions/students'
import { CLASS_SUGGESTIONS, MAJOR_SUGGESTIONS } from '@/lib/constants/project'
import { DeleteStudentButton } from '@/components/students/delete-student-button'
import type { Profile } from '@/types/database.types'
import { CheckCircle2, AlertCircle, Save, KeyRound } from 'lucide-react'

interface EditStudentFormProps {
  student: Profile
  email: string
}

const initialState: UpdateStudentState = {}

export function EditStudentForm({ student, email }: EditStudentFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateStudentByTeacherAction,
    initialState
  )

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
      <h3 className="text-base font-bold text-slate-900">
        Kelola Profil & Password Siswa
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        Perbarui data akademik siswa atau atur ulang password jika siswa lupa kredensial login.
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700">{state.error}</p>
        </div>
      )}

      {state.success && (
        <div className="mt-4 rounded-xl bg-[#eaf8ef] border border-[#23a455]/30 p-3.5 flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-[#145e30]">{state.success}</p>
        </div>
      )}

      <form action={formAction} className="mt-5 space-y-4">
        <input type="hidden" name="student_id" value={student.id} />

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Email Login (Terkunci)
          </label>
          <input
            type="text"
            disabled
            value={email}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-600 font-mono cursor-not-allowed"
          />
        </div>

        <div>
          <label
            htmlFor="full_name"
            className="block text-sm font-semibold text-slate-700"
          >
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            required
            defaultValue={student.full_name}
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="class_name"
              className="block text-sm font-semibold text-slate-700"
            >
              Kelas <span className="text-red-500">*</span>
            </label>
            <select
              id="class_name"
              name="class_name"
              required
              defaultValue={student.class_name ?? 'X'}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            >
              {CLASS_SUGGESTIONS.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="major"
              className="block text-sm font-semibold text-slate-700"
            >
              Jurusan <span className="text-red-500">*</span>
            </label>
            <select
              id="major"
              name="major"
              required
              defaultValue={student.major ?? 'RPL/PPLG'}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            >
              {MAJOR_SUGGESTIONS.map((mjr) => (
                <option key={mjr} value={mjr}>
                  {mjr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <label
            htmlFor="new_password"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-700"
          >
            <KeyRound className="h-4 w-4 text-[#23a455]" />
            Reset Password Siswa (Opsional)
          </label>
          <input
            id="new_password"
            name="new_password"
            type="text"
            placeholder="Kosongkan jika tidak ingin mengubah password"
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20 font-mono"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#23a455] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1c8745] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-100">
        <DeleteStudentButton
          studentId={student.id}
          studentName={student.full_name}
          redirectAfter
        />
      </div>
    </div>
  )
}
