import { requireGrade12Student } from '@/lib/auth/session'
import { toWIBDateKey } from '@/lib/utils/date'
import { PklLogbookForm } from '@/components/pkl/pkl-logbook-form'

export default async function NewPklLogbookPage() {
  await requireGrade12Student()
  const todayWib = toWIBDateKey(new Date())

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          Isi Logbook Harian PKL
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Catat tanggal, total durasi kerja, deskripsi kegiatan, dan dokumentasi foto bukti PKL hari ini.
        </p>
      </div>

      <PklLogbookForm mode="create" defaultDate={todayWib} />
    </div>
  )
}
