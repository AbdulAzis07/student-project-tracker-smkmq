'use client'

import { useActionState } from 'react'
import {
  addProjectMemberAction,
  type ProjectActionState,
} from '@/lib/actions/projects'
import type { Profile } from '@/types/database.types'
import { UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react'

interface AddMemberFormProps {
  projectId: string
  candidates: Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>[]
}

const initialState: ProjectActionState = {}

export function AddMemberForm({ projectId, candidates }: AddMemberFormProps) {
  const [state, formAction, isPending] = useActionState(
    addProjectMemberAction,
    initialState
  )

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-[#23a455]" />
          Undang Siswa Tambahan
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Pilih siswa untuk ditambahkan ke kelompok. Anggota baru wajib menyetujui undangannya sendiri.
        </p>
      </div>

      {state.error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700">{state.error}</p>
        </div>
      )}

      {state.success && (
        <div className="rounded-xl bg-[#eaf8ef] border border-[#23a455]/30 p-3 flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-[#145e30]">{state.success}</p>
        </div>
      )}

      <form action={formAction} className="flex flex-col sm:flex-row gap-3">
        <input type="hidden" name="project_id" value={projectId} />
        <select
          name="user_id"
          required
          defaultValue=""
          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
        >
          <option value="" disabled>
            -- Pilih siswa untuk diundang --
          </option>
          {candidates.map((stu) => (
            <option key={stu.id} value={stu.id}>
              {stu.full_name} ({stu.class_name || '-'} · {stu.major || '-'})
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={isPending || candidates.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#23a455] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1c8745] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          {isPending ? 'Mengundang...' : 'Kirim Undangan'}
        </button>
      </form>
    </div>
  )
}
