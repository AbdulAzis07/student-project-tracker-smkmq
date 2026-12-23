'use client'

import { useActionState, useState } from 'react'
import { Building2, CalendarDays, MapPin, Pencil, UserCheck, X } from 'lucide-react'
import { upsertPklProfileAction, type PklActionState } from '@/lib/actions/pkl'
import { formatDateWIB } from '@/lib/utils/date'
import type { PklProfile } from '@/types/database.types'

interface PklProfileCardProps {
  profile: PklProfile | null
}

const initialState: PklActionState = {}

export function PklProfileCard({ profile }: PklProfileCardProps) {
  const [isEditing, setIsEditing] = useState(!profile)
  const [state, formAction, isPending] = useActionState(
    async (prevState: PklActionState, formData: FormData) => {
      const result = await upsertPklProfileAction(prevState, formData)
      if (result.success) {
        setIsEditing(false)
      }
      return result
    },
    initialState
  )

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Informasi Tempat PKL (DUDI)
            </h3>
            <p className="text-xs text-slate-500">
              Data ini otomatis dicantumkan pada header dokumen export laporan Word (.docx).
            </p>
          </div>
        </div>

        {profile && (
          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors self-start sm:self-auto cursor-pointer"
          >
            {isEditing ? (
              <>
                <X className="h-3.5 w-3.5" />
                Batal
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" />
                Ubah Info PKL
              </>
            )}
          </button>
        )}
      </div>

      {!isEditing && profile ? (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
          <div>
            <p className="text-slate-500 font-medium">Nama Perusahaan / DUDI</p>
            <p className="mt-0.5 font-semibold text-slate-800">{profile.company_name}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Divisi / Bagian</p>
            <p className="mt-0.5 font-semibold text-slate-800">
              {profile.division || '-'}
            </p>
          </div>
          <div className="flex items-start gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-slate-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-slate-500 font-medium">Pembimbing Lapangan</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {profile.field_supervisor || '-'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-slate-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-slate-500 font-medium">Periode PKL</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {profile.start_date || profile.end_date
                  ? `${profile.start_date ? formatDateWIB(profile.start_date) : '?'} – ${profile.end_date ? formatDateWIB(profile.end_date) : '?'}`
                  : '-'}
              </p>
            </div>
          </div>
          {profile.company_address && (
            <div className="sm:col-span-2 lg:col-span-4 flex items-start gap-1.5 pt-1">
              <MapPin className="h-3.5 w-3.5 text-slate-500 mt-0.5 shrink-0" />
              <p className="text-slate-600">{profile.company_address}</p>
            </div>
          )}
        </div>
      ) : (
        <form action={formAction} className="mt-4 pt-4 border-t border-slate-100 space-y-4">
          {state.error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {state.error}
            </div>
          )}
          {state.success && (
            <div className="rounded-xl bg-brand-light border border-brand/30 px-3.5 py-2.5 text-xs text-brand-dark">
              {state.success}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Perusahaan / DUDI <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="company_name"
                required
                defaultValue={profile?.company_name ?? ''}
                placeholder="Contoh: PT Teknologi Nusantara"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Divisi / Bagian
              </label>
              <input
                type="text"
                name="division"
                defaultValue={profile?.division ?? ''}
                placeholder="Contoh: IT Support / Web Developer"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Pembimbing Lapangan
              </label>
              <input
                type="text"
                name="field_supervisor"
                defaultValue={profile?.field_supervisor ?? ''}
                placeholder="Nama pembimbing di tempat PKL"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  name="start_date"
                  defaultValue={profile?.start_date ?? ''}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  name="end_date"
                  defaultValue={profile?.end_date ?? ''}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Tempat PKL
              </label>
              <input
                type="text"
                name="company_address"
                defaultValue={profile?.company_address ?? ''}
                placeholder="Alamat lengkap instansi/perusahaan"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isPending ? 'Menyimpan...' : 'Simpan Info Tempat PKL'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
