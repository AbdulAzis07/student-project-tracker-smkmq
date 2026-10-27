'use client'

import { useActionState, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  createProjectAction,
  updateProjectAction,
  type ProjectActionState,
} from '@/lib/actions/projects'
import {
  PLATFORM_OPTIONS,
  unpackProjectNotes,
} from '@/lib/constants/project'
import type { Profile, Project } from '@/types/database.types'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FolderPlus,
  Save,
  Search,
  UserCheck,
  Users,
  User,
  X,
} from 'lucide-react'

interface ProjectFormProps {
  mode: 'create' | 'edit'
  availableStudents?: Pick<
    Profile,
    'id' | 'full_name' | 'class_name' | 'major'
  >[]
  existingProject?: Project
  cancelHref: string
}

const initialState: ProjectActionState = {}

export function ProjectForm({
  mode,
  availableStudents = [],
  existingProject,
  cancelHref,
}: ProjectFormProps) {
  const actionFn =
    mode === 'create' ? createProjectAction : updateProjectAction
  const [state, formAction, isPending] = useActionState(actionFn, initialState)

  const { sourceUrl: initialSourceUrl, cleanNotes: initialCleanNotes } =
    unpackProjectNotes(existingProject?.notes)

  // Cek apakah platform existing ada di daftar standar atau termasuk 'Lainnya'
  const isInitialCustomPlatform =
    existingProject &&
    !PLATFORM_OPTIONS.slice(0, -1).includes(
      existingProject.platform as (typeof PLATFORM_OPTIONS)[number]
    )

  const [selectedPlatform, setSelectedPlatform] = useState<string>(
    existingProject
      ? isInitialCustomPlatform
        ? 'Lainnya'
        : existingProject.platform
      : 'Website'
  )

  const [customPlatform, setCustomPlatform] = useState<string>(
    isInitialCustomPlatform ? (existingProject?.platform ?? '') : ''
  )

  const [workMode, setWorkMode] = useState<'individual' | 'group'>(
    existingProject?.is_group ? 'group' : 'individual'
  )

  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const [memberSearch, setMemberSearch] = useState('')

  const filteredStudents = useMemo(() => {
    const q = memberSearch.trim().toLowerCase()
    if (!q) return availableStudents
    return availableStudents.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.class_name ?? '').toLowerCase().includes(q) ||
        (s.major ?? '').toLowerCase().includes(q)
    )
  }, [availableStudents, memberSearch])

  const selectedStudents = useMemo(
    () => availableStudents.filter((s) => selectedMemberIds.includes(s.id)),
    [availableStudents, selectedMemberIds]
  )

  const toggleMember = (studentId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8">
      {state.error && (
        <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{state.error}</p>
        </div>
      )}

      <form action={formAction} className="space-y-6">
        {mode === 'edit' && existingProject && (
          <input type="hidden" name="project_id" value={existingProject.id} />
        )}

        {/* 1. Jenis Project & 2. Platform */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="project_type"
              className="block text-sm font-semibold text-slate-700"
            >
              1. Jenis Project <span className="text-red-500">*</span>
            </label>
            <select
              id="project_type"
              name="project_type"
              defaultValue={existingProject?.project_type ?? 'school'}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            >
              <option value="school">
                Project Sekolah (Kegiatan / Tugas Sekolah)
              </option>
              <option value="personal">
                Project Pribadi (Inisiatif Mandiri)
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="platform_select"
              className="block text-sm font-semibold text-slate-700"
            >
              2. Platform / Teknologi <span className="text-red-500">*</span>
            </label>
            <select
              id="platform_select"
              name="platform_select"
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            >
              {PLATFORM_OPTIONS.map((plt) => (
                <option key={plt} value={plt}>
                  {plt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Kolom tambahan jika memilih 'Lainnya' */}
        {selectedPlatform === 'Lainnya' && (
          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
            <label
              htmlFor="custom_platform"
              className="block text-sm font-semibold text-slate-700"
            >
              Sebutkan Platform Lainnya <span className="text-red-500">*</span>
            </label>
            <input
              id="custom_platform"
              name="custom_platform"
              type="text"
              required
              value={customPlatform}
              onChange={(e) => setCustomPlatform(e.target.value)}
              placeholder="Contoh: Game Unity, Bot Telegram, Desain UI/UX Figma"
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            />
          </div>
        )}

        {/* 3. Nama Project */}
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-semibold text-slate-700"
          >
            3. Nama Project <span className="text-red-500">*</span>
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            defaultValue={existingProject?.name ?? ''}
            placeholder="Contoh: Sistem Absensi QR Code Asrama SMK MQ"
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        {/* 4. Deskripsi */}
        <div>
          <label
            htmlFor="description"
            className="block text-sm font-semibold text-slate-700"
          >
            4. Deskripsi Tujuan & Fungsi Project{' '}
            <span className="text-red-500">*</span>
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            required
            defaultValue={existingProject?.description ?? ''}
            placeholder="Jelaskan masalah yang ingin diselesaikan, fitur utama, dan target pengguna project ini..."
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        {/* 5. Link Petunjuk / Asal Lomba (Wajib) & 6. Link Hasil / Repository / Demo (Wajib) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="source_url"
              className="block text-sm font-semibold text-slate-700"
            >
              5. Link Petunjuk / Asal Lomba / Sumber Kegiatan{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              id="source_url"
              name="source_url"
              type="url"
              required
              defaultValue={initialSourceUrl}
              placeholder="https://puspresnas.kemdikbud.go.id/... atau link juknis/info lomba"
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Wajib diisi agar Guru / Validator mengetahui lomba apa yang diikuti dan sumber/panduan kegiatannya dari mana.
            </p>
          </div>

          <div>
            <label
              htmlFor="result_url"
              className="block text-sm font-semibold text-slate-700"
            >
              6. Link Hasil / Repository / Demo{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              id="result_url"
              name="result_url"
              type="url"
              required
              defaultValue={existingProject?.result_url ?? ''}
              placeholder="https://github.com/... atau https://..."
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Wajib diisi dengan link repository GitHub, Figma, Google Drive, atau demo project.
            </p>
          </div>
        </div>

        {/* 7. Keterangan Tambahan (Opsional) */}
        <div>
          <label
            htmlFor="notes"
            className="block text-sm font-semibold text-slate-700"
          >
            7. Keterangan Tambahan (Opsional)
          </label>
          <input
            id="notes"
            name="notes"
            type="text"
            defaultValue={initialCleanNotes}
            placeholder="Catatan nama penyelenggara lomba, mata pelajaran, guru pembimbing, dsb."
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        {/* Status Pengerjaan hanya muncul saat Edit & Project sudah Approved */}
        {mode === 'edit' &&
          existingProject &&
          existingProject.approval_status === 'approved' && (
            <div className="rounded-xl bg-[#eaf8ef]/60 border border-[#23a455]/25 p-4">
              <label
                htmlFor="status"
                className="block text-sm font-semibold text-[#145e30]"
              >
                Status Pengerjaan Project Saat Ini
              </label>
              <select
                id="status"
                name="status"
                defaultValue={existingProject.status}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
              >
                <option value="planned">
                  Direncanakan (Belum mulai dikerjakan)
                </option>
                <option value="in_progress">Sedang Dikerjakan</option>
                <option value="completed">Selesai</option>
                <option value="on_hold">Ditunda Sementara</option>
              </select>
            </div>
          )}

        {/* Opsi ulangi konfirmasi anggota kelompok saat revisi ruang lingkup (Bab 5.5) */}
        {mode === 'edit' &&
          existingProject &&
          existingProject.is_group &&
          existingProject.approval_status === 'revision_requested' && (
            <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="reset_member_confirmations"
                  value="true"
                  className="mt-1 accent-[#23a455]"
                />
                <div className="text-xs sm:text-sm">
                  <span className="font-bold text-amber-900 block">
                    Ulangi Konfirmasi Persetujuan Seluruh Anggota Kelompok
                  </span>
                  <span className="text-amber-800 mt-0.5 block leading-relaxed">
                    Biarkan tidak dicentang jika perbaikan hanya menyangkut deskripsi/catatan (persetujuan anggota sebelumnya tetap dipertahankan). Centang jika ruang lingkup penting project berubah sehingga anggota perlu menyetujui ulang.
                  </span>
                </div>
              </label>
            </div>
          )}

        {/* 8. Jenis Pengerjaan: Individu atau Kelompok (Hanya saat Create) */}
        {mode === 'create' && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div>
              <span className="block text-sm font-semibold text-slate-700">
                8. Jenis Pengerjaan <span className="text-red-500">*</span>
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                Project individu langsung masuk ke antrean persetujuan guru. Project kelompok memerlukan konfirmasi seluruh anggota terlebih dahulu.
              </p>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                    workMode === 'individual'
                      ? 'border-[#23a455] bg-[#eaf8ef]/60 ring-1 ring-[#23a455]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="work_mode"
                    value="individual"
                    checked={workMode === 'individual'}
                    onChange={() => setWorkMode('individual')}
                    className="mt-1 accent-[#23a455]"
                  />
                  <div>
                    <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <User className="h-4 w-4 text-[#23a455]" />
                      Project Individu
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-600">
                      Dikerjakan sendiri. Status awal: Menunggu Persetujuan Guru.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                    workMode === 'group'
                      ? 'border-[#23a455] bg-[#eaf8ef]/60 ring-1 ring-[#23a455]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="work_mode"
                    value="group"
                    checked={workMode === 'group'}
                    onChange={() => setWorkMode('group')}
                    className="mt-1 accent-[#23a455]"
                  />
                  <div>
                    <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Users className="h-4 w-4 text-[#23a455]" />
                      Project Kelompok
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-600">
                      Anda bertindak sebagai Ketua (`leader`) dan mengundang siswa lain sebagai anggota.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* 9. Pemilih Anggota Kelompok */}
            {workMode === 'group' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      9. Undang Anggota Kelompok{' '}
                      <span className="text-red-500">*</span>
                    </h4>
                    <p className="text-xs text-slate-500">
                      Cari dan pilih siswa yang menjadi anggota kelompok Anda. Setiap anggota wajib menyetujui undangan melalui akunnya masing-masing.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#23a455] px-3 py-1 text-xs font-semibold text-white">
                    <UserCheck className="h-3.5 w-3.5" />
                    {selectedMemberIds.length} Anggota Dipilih
                  </span>
                </div>

                {/* Hidden inputs untuk dikirim ke Server Action */}
                {selectedMemberIds.map((id) => (
                  <input key={id} type="hidden" name="member_ids" value={id} />
                ))}

                {/* Badge Anggota Terpilih */}
                {selectedStudents.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedStudents.map((stu) => (
                      <span
                        key={stu.id}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#23a455]/40 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs"
                      >
                        <span>{stu.full_name}</span>
                        <span className="text-slate-400">
                          ({stu.class_name || '-'})
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleMember(stu.id)}
                          className="ml-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Kotak Pencarian Siswa */}
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Cari nama siswa, kelas, atau jurusan..."
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
                  />
                </div>

                {/* Daftar Siswa */}
                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      Tidak ditemukan siswa lain yang cocok dengan pencarian.
                    </div>
                  ) : (
                    filteredStudents.map((stu) => {
                      const isSelected = selectedMemberIds.includes(stu.id)
                      return (
                        <button
                          key={stu.id}
                          type="button"
                          onClick={() => toggleMember(stu.id)}
                          className={`w-full px-4 py-2.5 flex items-center justify-between text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#eaf8ef]/80 text-[#145e30]'
                              : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div>
                            <span className="font-semibold block">
                              {stu.full_name}
                            </span>
                            <span className="text-xs text-slate-500">
                              Kelas: {stu.class_name || '-'} · Jurusan:{' '}
                              {stu.major || '-'}
                            </span>
                          </div>
                          <div
                            className={`h-5 w-5 rounded-md flex items-center justify-center border ${
                              isSelected
                                ? 'bg-[#23a455] border-[#23a455] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <Link
            href={cancelHref}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Batal
          </Link>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1c8745] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {mode === 'create' ? (
              <>
                <FolderPlus className="h-4 w-4" />
                {isPending ? 'Mengirim Pengajuan...' : 'Ajukan Project'}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {isPending
                  ? 'Menyimpan Perubahan...'
                  : existingProject?.approval_status === 'revision_requested'
                    ? 'Simpan & Ajukan Ulang'
                    : 'Simpan Perubahan'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
