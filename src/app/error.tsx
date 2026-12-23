'use client'

import { AlertTriangle } from 'lucide-react'

export default function GlobalRouteError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div
        role="alert"
        className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-xs"
      >
        <AlertTriangle
          className="mx-auto h-8 w-8 text-red-600"
          aria-hidden="true"
        />
        <h1 className="mt-3 text-base font-bold text-slate-900">
          Terjadi kesalahan saat memuat halaman
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Data Anda tidak berubah. Coba muat ulang halaman ini. Jika masalah
          berlanjut, hubungi guru pengelola.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
        >
          Coba Lagi
        </button>
      </div>
    </div>
  )
}
