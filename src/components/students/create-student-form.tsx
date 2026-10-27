'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import {
  createStudentAccountAction,
  type CreateStudentState,
} from '@/lib/actions/students'
import { CLASS_SUGGESTIONS, MAJOR_SUGGESTIONS } from '@/lib/constants/project'
import {
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  ArrowLeft,
} from 'lucide-react'

const initialState: CreateStudentState = {}

export function CreateStudentForm() {
  const [state, formAction, isPending] = useActionState(
    createStudentAccountAction,
    initialState
  )
  const [showPassword, setShowPassword] = useState(true)
  const [passwordValue, setPasswordValue] = useState('')
  const [copied, setCopied] = useState(false)

  const handleGeneratePassword = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000)
    setPasswordValue(`SmkMQ@${randomNum}`)
  }

  const handleCopyCredentials = async () => {
    if (!state.createdStudent) return
    const text = `Akun Student Project Tracker (SMK Madinatul Quran)\nNama: ${state.createdStudent.full_name}\nKelas: ${state.createdStudent.class_name} (${state.createdStudent.major})\nEmail Login: ${state.createdStudent.email}\nPassword Awal: ${state.createdStudent.password}`
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <div className="space-y-6">
      {state.success && state.createdStudent && (
        <div className="rounded-2xl bg-[#eaf8ef] border border-[#23a455]/30 p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#23a455] shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-base font-bold text-[#145e30]">
                Akun Siswa Berhasil Dibuat!
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-700">
                Akun Supabase Auth dan profil siswa telah terhubung dengan UUID yang sama. Bagikan kredensial berikut kepada siswa:
              </p>

              <div className="mt-4 rounded-xl bg-white border border-[#23a455]/20 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">
                    Nama Lengkap
                  </span>
                  <span className="font-semibold text-slate-900">
                    {state.createdStudent.full_name}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Kelas & Jurusan
                  </span>
                  <span className="font-semibold text-slate-900">
                    {state.createdStudent.class_name} ·{' '}
                    {state.createdStudent.major}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Email Login
                  </span>
                  <span className="font-mono font-semibold text-[#23a455]">
                    {state.createdStudent.email}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Password Awal
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {state.createdStudent.password}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c8745] transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" />
                      Kredensial Disalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Salin Info Login Siswa
                    </>
                  )}
                </button>
                <Link
                  href={`/teacher/students/${state.createdStudent.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Lihat Detail Siswa
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8">
        {state.error && (
          <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{state.error}</p>
          </div>
        )}

        <form action={formAction} className="space-y-5">
          <div>
            <label
              htmlFor="full_name"
              className="block text-sm font-semibold text-slate-700"
            >
              Nama Lengkap Siswa <span className="text-red-500">*</span>
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              required
              placeholder="Contoh: Ahmad Fauzan"
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                defaultValue="X"
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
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
                defaultValue="RPL/PPLG"
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
              >
                {MAJOR_SUGGESTIONS.map((mjr) => (
                  <option key={mjr} value={mjr}>
                    {mjr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-slate-700"
              >
                Email Login Siswa <span className="text-red-500">*</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder="fauzan@siswa.smkmq.sch.id"
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                Digunakan siswa saat login ke sistem.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Password Awal <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#23a455] hover:underline cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Buat Otomatis
                </button>
              </div>
              <div className="mt-1.5 relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={passwordValue}
                  onChange={(e) => setPasswordValue(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="block w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Role otomatis ditetapkan sebagai{' '}
                <code className="font-mono text-[#23a455] font-semibold">
                  student
                </code>
                .
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <Link
              href="/teacher/students"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Daftar Siswa
            </Link>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1c8745] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              {isPending ? 'Membuat Akun Siswa...' : 'Buat Akun Siswa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
