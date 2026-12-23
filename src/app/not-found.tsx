import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
        <h1 className="text-base font-bold text-slate-900">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Alamat yang Anda buka tidak ada atau sudah dipindahkan.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  )
}
