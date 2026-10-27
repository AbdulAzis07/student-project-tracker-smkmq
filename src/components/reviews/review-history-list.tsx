import {
  Bookmark,
  CheckCircle2,
  History,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import type { Profile, ProjectReview } from '@/types/database.types'

export interface ReviewHistoryItem extends ProjectReview {
  reviewer?: Pick<Profile, 'id' | 'full_name'> | null
  progress_update?: {
    id: string
    title: string
  } | null
}

interface ReviewHistoryListProps {
  reviews: ReviewHistoryItem[]
}

export function ReviewHistoryList({ reviews }: ReviewHistoryListProps) {
  const decisionMeta = {
    approved: {
      label: 'Disetujui Guru',
      badgeClass: 'bg-[#eaf8ef] text-[#145e30] border-[#23a455]/30',
      icon: CheckCircle2,
      iconClass: 'text-[#23a455]',
    },
    revision_requested: {
      label: 'Diminta Revisi',
      badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
      icon: RotateCcw,
      iconClass: 'text-orange-600',
    },
    rejected: {
      label: 'Ditolak',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      icon: XCircle,
      iconClass: 'text-red-600',
    },
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="h-5 w-5 text-[#23a455]" />
            Riwayat Keputusan Verifikasi & Review ({reviews.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Seluruh catatan verifikasi resmi dari Guru Pengelola, baik untuk pengajuan project maupun laporan progres.
          </p>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
          <History className="h-7 w-7 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            Belum Ada Riwayat Verifikasi
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Setelah Guru memberikan keputusan persetujuan atau catatan revisi, riwayatnya akan tersimpan secara otomatis di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => {
            const meta = decisionMeta[rev.decision]
            const Icon = meta.icon
            const formattedDate = new Date(rev.created_at).toLocaleString(
              'id-ID',
              {
                dateStyle: 'medium',
                timeStyle: 'short',
              }
            )

            return (
              <div
                key={rev.id}
                className="rounded-2xl border border-slate-200 bg-white p-4.5 space-y-3 shadow-2xs hover:border-[#23a455]/40 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      <Icon className={`h-3.5 w-3.5 ${meta.iconClass}`} />
                      {meta.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 bg-slate-100 rounded-md px-2 py-0.5">
                      {rev.review_type === 'project_submission'
                        ? 'Pengajuan Project'
                        : 'Laporan Progres'}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {formattedDate}
                  </span>
                </div>

                {rev.progress_update && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#eaf8ef]/60 px-2.5 py-1 text-xs font-medium text-[#145e30] border border-[#23a455]/20">
                    <Bookmark className="h-3 w-3 text-[#23a455]" />
                    Pada Laporan: {rev.progress_update.title}
                  </div>
                )}

                {rev.note && (
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                    <span className="font-bold text-[11px] uppercase tracking-wider text-slate-500 block mb-1">
                      Catatan Guru:
                    </span>
                    {rev.note}
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <span>
                    Pemeriksa:{' '}
                    <strong className="text-slate-800">
                      {rev.reviewer?.full_name ?? 'Guru Pengelola'}
                    </strong>
                  </span>
                  <span className="capitalize text-slate-400">
                    Tipe: {rev.review_type.replace('_', ' ')}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
