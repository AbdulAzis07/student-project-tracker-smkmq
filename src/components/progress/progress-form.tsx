'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import {
  createProgressUpdateAction,
  updateProgressUpdateAction,
  type TimelineEvidenceItem,
} from '@/lib/actions/progress'
import {
  EVIDENCE_SIZE_ERROR_MESSAGE,
  EVIDENCE_TYPE_ERROR_MESSAGE,
} from '@/lib/validations/auth'
import {
  MAX_IMAGES_PER_PROGRESS,
  MAX_PROGRESS_DESCRIPTION_LENGTH,
} from '@/lib/validations/progress'
import {
  ALLOWED_EVIDENCE_MIME_TYPES,
  MAX_EVIDENCE_FILE_SIZE_BYTES,
  type AllowedImageMimeType,
  type ProgressUpdate,
  type ProjectWorkStatus,
} from '@/types/database.types'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'

interface SelectedEvidenceItem {
  id: string
  file: File
  previewUrl: string
  caption: string
  error?: string
  isCompressing?: boolean
}

interface ExistingEvidenceDraft {
  id: string
  signedUrl: string | null
  caption: string
  mimeType: string
  fileSize: number
}

interface ProgressFormProps {
  projectId: string
  projectName: string
  currentWorkStatus: ProjectWorkStatus
  mode?: 'create' | 'edit'
  initialProgress?: Pick<
    ProgressUpdate,
    'id' | 'title' | 'description' | 'status'
  >
  initialEvidence?: TimelineEvidenceItem[]
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB`
}

/**
 * Kompresi gambar di browser menggunakan HTML5 Canvas agar memenuhi batas <= 1 MB
 */
async function compressImageUnder1MB(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const canvas = document.createElement('canvas')
      let { width, height } = img
      const maxDim = 1600

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width)
          width = maxDim
        } else {
          width = Math.round((width * maxDim) / height)
          height = maxDim
        }
      }

      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Gagal membaca konteks canvas.'))
        return
      }
      ctx.drawImage(img, 0, 0, width, height)

      const tryCompress = (quality: number) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Gagal mengompres gambar.'))
              return
            }
            if (blob.size <= MAX_EVIDENCE_FILE_SIZE_BYTES || quality <= 0.35) {
              const baseName = file.name.replace(/\.[^.]+$/, '')
              const compressedFile = new File([blob], `${baseName}.webp`, {
                type: 'image/webp',
                lastModified: Date.now(),
              })
              resolve(compressedFile)
            } else {
              tryCompress(quality - 0.15)
            }
          },
          'image/webp',
          quality
        )
      }

      tryCompress(0.82)
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('File gambar tidak dapat dibaca.'))
    }

    img.src = objectUrl
  })
}

export function ProgressForm({
  projectId,
  projectName,
  currentWorkStatus,
  mode = 'create',
  initialProgress,
  initialEvidence = [],
}: ProgressFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [keptEvidence, setKeptEvidence] = useState<ExistingEvidenceDraft[]>(
    () =>
      initialEvidence.map((ev) => ({
        id: ev.id,
        signedUrl: ev.signed_url,
        caption: ev.caption ?? '',
        mimeType: ev.mime_type,
        fileSize: ev.file_size,
      }))
  )
  const [items, setItems] = useState<SelectedEvidenceItem[]>([])
  const [descriptionLen, setDescriptionLen] = useState(
    (initialProgress?.description ?? '').length
  )
  const [serverError, setServerError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const totalImageCount = keptEvidence.length + items.length

  const validateSingleFile = (file: File): string | undefined => {
    if (
      !ALLOWED_EVIDENCE_MIME_TYPES.includes(file.type as AllowedImageMimeType)
    ) {
      return EVIDENCE_TYPE_ERROR_MESSAGE
    }
    if (file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
      return EVIDENCE_SIZE_ERROR_MESSAGE
    }
    return undefined
  }

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return

    setServerError(null)
    const remainingSlots = MAX_IMAGES_PER_PROGRESS - totalImageCount
    if (remainingSlots <= 0) {
      setServerError(
        `Maksimal ${MAX_IMAGES_PER_PROGRESS} gambar per laporan progres.`
      )
      e.target.value = ''
      return
    }

    const pickedFiles = Array.from(fileList).slice(0, remainingSlots)
    const newItems: SelectedEvidenceItem[] = pickedFiles.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
      error: validateSingleFile(file),
    }))

    setItems((prev) => [...prev, ...newItems])
    e.target.value = ''
  }

  const handleRemoveKeptEvidence = (id: string) => {
    setKeptEvidence((prev) => prev.filter((item) => item.id !== id))
  }

  const handleKeptCaptionChange = (id: string, caption: string) => {
    setKeptEvidence((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item))
    )
  }

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((i) => i.id !== id)
    })
  }

  const handleCaptionChange = (id: string, caption: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item))
    )
  }

  const handleCompressItem = async (id: string) => {
    const target = items.find((i) => i.id === id)
    if (!target) return

    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isCompressing: true } : item
      )
    )

    try {
      const compressed = await compressImageUnder1MB(target.file)
      const newPreviewUrl = URL.createObjectURL(compressed)
      URL.revokeObjectURL(target.previewUrl)

      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                file: compressed,
                previewUrl: newPreviewUrl,
                error: validateSingleFile(compressed),
                isCompressing: false,
              }
            : item
        )
      )
    } catch {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, isCompressing: false } : item
        )
      )
    }
  }

  const hasInvalidFiles = items.some((i) => Boolean(i.error))

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setServerError(null)

    if (totalImageCount === 0) {
      setServerError(
        'Pilih minimal 1 gambar bukti perubahan sebelum menyimpan laporan progres.'
      )
      return
    }

    if (hasInvalidFiles) {
      setServerError(EVIDENCE_SIZE_ERROR_MESSAGE)
      return
    }

    const formEl = e.currentTarget
    const rawForm = new FormData(formEl)
    const fd = new FormData()
    fd.set('project_id', projectId)
    fd.set('title', String(rawForm.get('title') ?? ''))
    fd.set('description', String(rawForm.get('description') ?? ''))
    fd.set('status', String(rawForm.get('status') ?? 'in_progress'))

    if (mode === 'edit' && initialProgress) {
      fd.set('progress_id', initialProgress.id)
      keptEvidence.forEach((ev) => {
        fd.append('kept_evidence_ids', ev.id)
        fd.append('kept_evidence_captions', ev.caption)
      })
    }

    items.forEach((item) => {
      fd.append('evidence_files', item.file)
      fd.append('evidence_captions', item.caption)
    })

    startTransition(async () => {
      const res =
        mode === 'edit'
          ? await updateProgressUpdateAction({}, fd)
          : await createProgressUpdateAction({}, fd)
      if (res?.error) {
        setServerError(res.error)
      }
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8">
      {serverError && (
        <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-sm text-red-700 leading-relaxed">{serverError}</p>
        </div>
      )}

      {hasInvalidFiles && (
        <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm text-red-800 space-y-1">
            <p className="font-bold">{EVIDENCE_SIZE_ERROR_MESSAGE}</p>
            <p className="text-xs text-red-700">
              Anda dapat menghapus gambar yang melebihi 1 MB di bawah, atau klik tombol{' '}
              <strong>&quot;Kompres Otomatis (&lt; 1 MB)&quot;</strong> pada gambar tersebut.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-xl bg-[#eaf8ef]/70 border border-[#23a455]/25 p-4 flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#145e30] block">
              Project Aktif
            </span>
            <p className="text-sm font-bold text-slate-900">{projectName}</p>
          </div>
          <span className="rounded-full bg-[#23a455] px-3 py-1 text-xs font-semibold text-white">
            Max 1 MB / Gambar
          </span>
        </div>

        {/* 1. Judul Perubahan */}
        <div>
          <label
            htmlFor="title"
            className="block text-sm font-semibold text-slate-700"
          >
            1. Judul Perubahan / Milestone Progres{' '}
            <span className="text-red-500">*</span>
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            defaultValue={initialProgress?.title ?? ''}
            placeholder="Contoh: Pembuatan Halaman Login & Integrasi Database"
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        {/* 2. Status Pengerjaan Saat Ini */}
        <div>
          <label
            htmlFor="status"
            className="block text-sm font-semibold text-slate-700"
          >
            2. Status Pengerjaan Project Saat Ini{' '}
            <span className="text-red-500">*</span>
          </label>
          <select
            id="status"
            name="status"
            defaultValue={
              initialProgress?.status ??
              (currentWorkStatus === 'planned'
                ? 'in_progress'
                : currentWorkStatus)
            }
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          >
            <option value="in_progress">Sedang Dikerjakan</option>
            <option value="completed">Selesai Dikerjakan</option>
            <option value="on_hold">Ditunda Sementara</option>
            <option value="planned">Masih Tahap Perencanaan</option>
          </select>
        </div>

        {/* 3. Deskripsi Perubahan */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="description"
              className="block text-sm font-semibold text-slate-700"
            >
              3. Penjelasan Perubahan yang Telah Dilakukan{' '}
              <span className="text-red-500">*</span>
            </label>
            <span
              className={`text-xs font-mono ${
                descriptionLen > MAX_PROGRESS_DESCRIPTION_LENGTH * 0.9
                  ? 'text-orange-600 font-bold'
                  : 'text-slate-400'
              }`}
            >
              {descriptionLen.toLocaleString('id-ID')} /{' '}
              {MAX_PROGRESS_DESCRIPTION_LENGTH.toLocaleString('id-ID')} karakter
            </span>
          </div>
          <textarea
            id="description"
            name="description"
            rows={4}
            required
            maxLength={MAX_PROGRESS_DESCRIPTION_LENGTH}
            defaultValue={initialProgress?.description ?? ''}
            onChange={(e) => setDescriptionLen(e.target.value.length)}
            placeholder="Jelaskan fitur apa saja yang sudah dikerjakan, kendala yang dihadapi, atau hasil pengujian..."
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        {/* 4. Upload Bukti Gambar (Maks. 1 MB per Gambar) */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                4. Bukti Visual (Screenshot / Foto Perubahan){' '}
                <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-slate-500 mt-0.5">
                Format: <strong>JPG/JPEG, PNG, atau WebP</strong> · Maksimal{' '}
                <strong>1 MB untuk setiap gambar</strong> (Bisa unggah hingga{' '}
                {MAX_IMAGES_PER_PROGRESS} gambar).
              </p>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={totalImageCount >= MAX_IMAGES_PER_PROGRESS}
              className="inline-flex items-center gap-2 rounded-xl border border-[#23a455] bg-[#eaf8ef] px-4 py-2 text-xs font-bold text-[#145e30] hover:bg-[#23a455] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ImagePlus className="h-4 w-4" />
              Tambah Gambar ({totalImageCount}/{MAX_IMAGES_PER_PROGRESS})
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />
          </div>

          {totalImageCount === 0 ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:border-[#23a455] hover:bg-[#eaf8ef]/30 p-8 text-center cursor-pointer transition-colors"
            >
              <ImagePlus className="h-8 w-8 text-[#23a455] mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">
                Klik untuk memilih satu atau beberapa foto / screenshot bukti progres
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Setiap gambar maksimal 1 MB (JPG, PNG, WebP).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Gambar lama yang sudah tersimpan (Saat mode edit) */}
              {keptEvidence.map((ev, idx) => (
                <div
                  key={ev.id}
                  className="rounded-2xl border border-[#23a455]/30 bg-[#eaf8ef]/25 p-3.5 space-y-3"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-200 border border-slate-200">
                    {ev.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ev.signedUrl}
                        alt={ev.caption || `Bukti #${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-xs text-slate-500">
                        Gambar Tersimpan
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveKeptEvidence(ev.id)}
                      title="Hapus gambar ini dari laporan"
                      className="absolute top-2 right-2 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <span className="absolute bottom-2 left-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-mono text-white">
                      #{idx + 1} · {formatFileSize(ev.fileSize)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Gambar Tersimpan ({ev.mimeType.replace('image/', '').toUpperCase()})
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf8ef] px-2.5 py-0.5 text-[11px] font-bold text-[#145e30] shrink-0">
                      <CheckCircle2 className="h-3 w-3 text-[#23a455]" />
                      Sudah Diunggah
                    </span>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={ev.caption}
                      onChange={(e) =>
                        handleKeptCaptionChange(ev.id, e.target.value)
                      }
                      placeholder="Caption gambar (opsional, misal: Tampilan halaman utama)..."
                      className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
                    />
                  </div>
                </div>
              ))}

              {/* Gambar baru yang dipilih dari perangkat */}
              {items.map((item, idx) => {
                const isError = Boolean(item.error)
                const numberLabel = keptEvidence.length + idx + 1
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 space-y-3 ${
                      isError
                        ? 'border-red-300 bg-red-50/50'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-200 border border-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        title="Hapus gambar ini"
                        className="absolute top-2 right-2 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <span className="absolute bottom-2 left-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-mono text-white">
                        #{numberLabel} · {formatFileSize(item.file.size)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {item.file.name}
                      </span>
                      {isError ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700 shrink-0">
                          <AlertCircle className="h-3 w-3" />
                          Melebihi 1 MB / Invalid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf8ef] px-2.5 py-0.5 text-[11px] font-bold text-[#145e30] shrink-0">
                          <CheckCircle2 className="h-3 w-3 text-[#23a455]" />
                          Siap Unggah (&le; 1 MB)
                        </span>
                      )}
                    </div>

                    {isError && (
                      <div className="rounded-xl bg-white border border-red-200 p-2.5 space-y-2">
                        <p className="text-[11px] font-semibold text-red-700 leading-relaxed">
                          {item.error}
                        </p>
                        {item.file.size > MAX_EVIDENCE_FILE_SIZE_BYTES && (
                          <button
                            type="button"
                            disabled={item.isCompressing}
                            onClick={() => handleCompressItem(item.id)}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#23a455] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1c8745] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {item.isCompressing
                              ? 'Mengompres Gambar...'
                              : 'Kompres Otomatis (< 1 MB)'}
                          </button>
                        )}
                      </div>
                    )}

                    <div>
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) =>
                          handleCaptionChange(item.id, e.target.value)
                        }
                        placeholder="Caption gambar (opsional, misal: Tampilan halaman utama)..."
                        className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <Link
            href={`/dashboard/projects/${projectId}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Batal
          </Link>

          <button
            type="submit"
            disabled={isPending || totalImageCount === 0 || hasInvalidFiles}
            className="inline-flex items-center gap-2 rounded-xl bg-[#23a455] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1c8745] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {mode === 'edit' ? (
              <>
                <Save className="h-4 w-4" />
                {isPending
                  ? 'Menyimpan Perubahan...'
                  : 'Simpan Perubahan Progres'}
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                {isPending
                  ? 'Mengunggah Bukti & Menyimpan...'
                  : 'Kirim Laporan Progres'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
