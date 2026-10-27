'use client'

import { useActionState } from 'react'
import { loginAction, type AuthActionState } from '@/lib/actions/auth'
import { GraduationCap, Lock, Mail, AlertCircle, ShieldCheck } from 'lucide-react'

const initialState: AuthActionState = {}

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  )

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-[#23a455] flex items-center justify-center shadow-lg shadow-[#23a455]/25">
          <GraduationCap className="h-8 w-8 text-white" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
          Student Project Tracker
        </h1>
        <p className="mt-1.5 text-sm font-semibold text-[#23a455]">
          SMK Madinatul Quran · Sistem Internal Sekolah
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Masuk menggunakan akun Guru atau akun Siswa yang telah terdaftar oleh pengelola.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-sm ring-1 ring-slate-200/80 rounded-2xl sm:px-10">
          {state?.error && (
            <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 leading-relaxed">
                {state.error}
              </p>
            </div>
          )}

          <form action={formAction} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700"
              >
                Email Akun
              </label>
              <div className="mt-1.5 relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="nama@smkmadinatulquran.sch.id"
                  className="block w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="mt-1.5 relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  className="block w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full flex justify-center items-center py-2.5 px-4 rounded-xl shadow-sm text-sm font-semibold text-white bg-[#23a455] hover:bg-[#1c8745] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#23a455] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isPending ? 'Memverifikasi akun...' : 'Masuk ke Sistem'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 flex items-center gap-2.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-[#23a455] shrink-0" />
            <span>
              Pendaftaran publik dinonaktifkan. Hubungi Guru Pengelola jika Anda belum memiliki akun siswa.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
