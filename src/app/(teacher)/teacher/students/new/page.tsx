import Link from 'next/link'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { CreateStudentForm } from '@/components/students/create-student-form'

export default function NewStudentPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/teacher/students"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Daftar Siswa
          </Link>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <UserPlus className="h-6 w-6 text-[#23a455]" />
            Tambah Akun Siswa Baru
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Akun siswa dibuat melalui server tepercaya dan otomatis terhubung ke tabel{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              profiles
            </code>{' '}
            dengan role <span className="font-semibold text-[#23a455]">student</span>.
          </p>
        </div>
      </div>

      <CreateStudentForm />
    </div>
  )
}
