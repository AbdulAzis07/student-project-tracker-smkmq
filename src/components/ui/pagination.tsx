import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export const DEFAULT_PAGE_SIZE = 20

/** Ambil nomor halaman dari query string, dibatasi ke rentang yang valid. */
export function clampPage(raw: string | undefined, totalPages: number) {
  const n = Number.parseInt(raw ?? '1', 10)
  if (!Number.isFinite(n) || n < 1) return 1
  return Math.min(n, Math.max(1, totalPages))
}

/** Daftar nomor halaman dengan elipsis: 1 … 4 5 [6] 7 8 … 20 */
function pageWindow(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set<number>([1, total, current - 1, current, current + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap')
    out.push(p)
  })
  return out
}

interface PaginationProps {
  page: number
  totalPages: number
  totalItems: number
  pageSize?: number
  /** Bangun URL untuk nomor halaman tertentu (mempertahankan filter aktif). */
  buildHref: (page: number) => string
  itemLabel?: string
}

const BASE =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors'

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize = DEFAULT_PAGE_SIZE,
  buildHref,
  itemLabel = 'data',
}: PaginationProps) {
  if (totalItems === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, totalItems)

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-600" aria-live="polite">
        Menampilkan {from}–{to} dari {totalItems} {itemLabel}
      </p>

      {totalPages > 1 && (
        <nav aria-label="Navigasi halaman" className="flex flex-wrap items-center gap-1.5">
          {page > 1 ? (
            <Link
              href={buildHref(page - 1)}
              rel="prev"
              className={`${BASE} border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Halaman sebelumnya</span>
            </Link>
          ) : (
            <span aria-hidden="true" className={`${BASE} border-slate-100 bg-slate-50 text-slate-400`}>
              <ChevronLeft className="h-4 w-4" />
            </span>
          )}

          {pageWindow(page, totalPages).map((p, i) =>
            p === 'gap' ? (
              <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-slate-500">
                …
              </span>
            ) : p === page ? (
              <span
                key={p}
                aria-current="page"
                className={`${BASE} border-brand bg-brand text-white`}
              >
                <span className="sr-only">Halaman </span>
                {p}
              </span>
            ) : (
              <Link
                key={p}
                href={buildHref(p)}
                className={`${BASE} border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand`}
              >
                <span className="sr-only">Halaman </span>
                {p}
              </Link>
            )
          )}

          {page < totalPages ? (
            <Link
              href={buildHref(page + 1)}
              rel="next"
              className={`${BASE} border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand`}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Halaman berikutnya</span>
            </Link>
          ) : (
            <span aria-hidden="true" className={`${BASE} border-slate-100 bg-slate-50 text-slate-400`}>
              <ChevronRight className="h-4 w-4" />
            </span>
          )}
        </nav>
      )}
    </div>
  )
}
