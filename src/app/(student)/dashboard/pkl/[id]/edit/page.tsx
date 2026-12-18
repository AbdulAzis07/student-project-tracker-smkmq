import { notFound, redirect } from 'next/navigation'
import { requireGrade12Student } from '@/lib/auth/session'
import { fetchPklLogbooksWithEvidence } from '@/lib/queries/pkl'
import { toWIBDateKey } from '@/lib/utils/date'
import { PklLogbookForm } from '@/components/pkl/pkl-logbook-form'

export default async function EditPklLogbookPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { user } = await requireGrade12Student()
  const { id } = await params

  const logbooks = await fetchPklLogbooksWithEvidence({ studentId: user.id })
  const target = logbooks.find((item) => item.id === id)

  if (!target) {
    notFound()
  }

  if (target.review_status === 'approved') {
    redirect('/dashboard/pkl')
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          Edit Logbook Harian PKL
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Perbarui catatan kegiatan atau dokumentasi sebelum diverifikasi ulang oleh Guru.
        </p>
      </div>

      <PklLogbookForm
        mode="edit"
        defaultDate={toWIBDateKey(new Date())}
        initialLogbook={target}
        initialEvidence={target.evidence}
      />
    </div>
  )
}
