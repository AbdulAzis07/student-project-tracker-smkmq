import {
  UserCircle2,
  ShieldCheck,
  GraduationCap,
  Mail,
  BookOpen,
  Building2,
} from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { StudentPasswordForm } from '@/components/students/student-password-form'

export default async function StudentProfilePage() {
  const { user, profile } = await requireRole('student')

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <UserCircle2 className="h-6 w-6 text-[#23a455]" />
          Profil Akun Siswa
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Informasi identitas akun Anda yang terhubung dengan seluruh data project dan riwayat progres.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            <div className="h-14 w-14 rounded-2xl bg-[#23a455] flex items-center justify-center text-white text-xl font-bold shadow-sm">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {profile.full_name}
              </h3>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#eaf8ef] border border-[#23a455]/30 px-2.5 py-0.5 text-xs font-semibold text-[#145e30]">
                <GraduationCap className="h-3.5 w-3.5 text-[#23a455]" />
                Siswa Aktif (`student`)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#23a455]" />
                Email Login
              </span>
              <p className="mt-1 font-mono font-semibold text-slate-900 break-all">
                {user.email ?? '-'}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-[#23a455]" />
                Kelas
              </span>
              <p className="mt-1 font-semibold text-slate-900">
                {profile.class_name || 'Belum diatur'}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100 sm:col-span-2">
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#23a455]" />
                Jurusan
              </span>
              <p className="mt-1 font-semibold text-slate-900">
                {profile.major || 'Belum diatur'}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#eaf8ef]/70 border border-[#23a455]/20 p-4 flex items-start gap-3 text-xs text-slate-700">
            <ShieldCheck className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#145e30]">
                Data Identitas Dikelola Sekolah
              </p>
              <p className="mt-0.5 leading-relaxed">
                Nama lengkap, kelas, jurusan, dan role akun dikelola oleh Guru Pengelola untuk menjaga konsistensi data project. Hubungi guru jika terdapat kesalahan penulisan nama atau perpindahan kelas.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <StudentPasswordForm />
        </div>
      </div>
    </div>
  )
}
