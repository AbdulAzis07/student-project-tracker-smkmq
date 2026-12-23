'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import {
  createPklLogbookAction,
  updatePklLogbookAction,
} from '@/lib/actions/pkl'
import type { PklEvidenceItem } from '@/lib/queries/pkl'
import { PKL_DURATION_PRESETS } from '@/lib/constants/pkl'
import {
  EVIDENCE_SIZE_ERROR_MESSAGE,
  EVIDENCE_TYPE_ERROR_MESSAGE,
} from '@/lib/validations/auth'
import {
  MAX_IMAGES_PER_PROGRESS,
  MAX_PROGRESS_DESCRIPTION_LENGTH,
} from '@/lib/validations/progress'
import {
  compressImageUnder1MB,
  formatFileSize,
} from '@/lib/utils/image-compression'
import {
  ALLOWED_EVIDENCE_MIME_TYPES,
  MAX_EVIDENCE_FILE_SIZE_BYTES,
  type AllowedImageMimeType,
  type PklLogbook,
} from '@/types/database.types'
import {
  AlertCircle,
  ArrowLeft,
  Clock,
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

interface PklLogbookFormProps {
  mode?: 'create' | 'edit'
  defaultDate: string
  initialLogbook?: Pick<
    PklLogbook,
    'id' | 'log_date' | 'duration_minutes' | 'title' | 'description'
  >
  initialEvidence?: PklEvidenceItem[]
}

export function PklLogbookForm({
  mode = 'create',
  defaultDate,
  initialLogbook,
  initialEvidence = [],
}: PklLogbookFormProps) {
  const isEditMode = mode === 'edit' && Boolean(initialLogbook)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const initialHours = initialLogbook
    ? Math.floor(initialLogbook.duration_minutes / 60)
    : 8
  const initialMinutes = initialLogbook
    ? initialLogbook.duration_minutes % 60
    : 0

  const [hours, setHours] = useState<number>(initialHours)
  const [minutes, setMinutes] = useState<number>(initialMinutes)
  const [descriptionLength, setDescriptionLength] = useState<number>(
    initialLogbook?.description.length ?? 0
  )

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
  const [formError, setFormError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const totalImagesCount = keptEvidence.length + items.length

  const handleSelectFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setFormError(null)

    const remainingSlots = MAX_IMAGES_PER_PROGRESS - totalImagesCount
    if (remainingSlots <= 0) {
      setFormError(
        `Maksimal ${MAX_IMAGES_PER_PROGRESS} foto dokumentasi per logbook.`
      )
      return
    }

    const pickedFiles = Array.from(fileList).slice(0, remainingSlots)

    for (const rawFile of pickedFiles) {
      if (
        !ALLOWED_EVIDENCE_MIME_TYPES.includes(
          rawFile.type as AllowedImageMimeType
        )
      ) {
        setFormError(`${rawFile.name}: ${EVIDENCE_TYPE_ERROR_MESSAGE}`)
        continue
      }

      const id = crypto.randomUUID()
      const previewUrl = URL.createObjectURL(rawFile)

      if (rawFile.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
        setItems((prev) => [
          ...prev,
          {
            id,
            file: rawFile,
            previewUrl,
            caption: '',
            isCompressing: true,
          },
        ])

        try {
          const compressed = await compressImageUnder1MB(rawFile)
          const compressedPreview = URL.createObjectURL(compressed)
          URL.revokeObjectURL(previewUrl)

          setItems((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    file: compressed,
                    previewUrl: compressedPreview,
                    isCompressing: false,
                    error:
                      compressed.size > MAX_EVIDENCE_FILE_SIZE_BYTES
                        ? EVIDENCE_SIZE_ERROR_MESSAGE
                        : undefined,
                  }
                : item
            )
          )
        } catch {
          setItems((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    isCompressing: false,
                    error: EVIDENCE_SIZE_ERROR_MESSAGE,
                  }
                : item
            )
          )
        }
      } else {
        setItems((prev) => [
          ...prev,
          {
            id,
            file: rawFile,
            previewUrl,
            caption: '',
          },
        ])
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const removeNewItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((i) => i.id !== id)
    })
  }

  const removeKeptItem = (id: string) => {
    setKeptEvidence((prev) => prev.filter((i) => i.id !== id))
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)

    if (items.some((i) => i.isCompressing)) {
      setFormError('Mohon tunggu hingga kompresi gambar selesai.')
      return
    }
    if (items.some((i) => Boolean(i.error))) {
      setFormError('Terdapat file dokumentasi yang melebihi batas ukuran 1 MB.')
      return
    }
    if (hours * 60 + minutes <= 0) {
      setFormError('Total durasi kerja minimal 1 menit.')
      return
    }

    const formEl = e.currentTarget
    const fd = new FormData(formEl)
    fd.delete('evidence_files')
    fd.delete('evidence_captions')
    fd.delete('kept_evidence_ids')

    if (isEditMode && initialLogbook) {
      fd.set('logbook_id', initialLogbook.id)
      for (const kept of keptEvidence) {
        fd.append('kept_evidence_ids', kept.id)
        fd.set(`kept_evidence_caption_${kept.id}`, kept.caption)
      }
    }

    for (const item of items) {
      fd.append('evidence_files', item.file)
      fd.append('evidence_captions', item.caption)
    }

    startTransition(async () => {
      const result = isEditMode
        ? await updatePklLogbookAction({}, fd)
        : await createPklLogbookAction({}, fd)

      if (result?.error) {
        setFormError(result.error)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/dashboard/pkl"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Dashboard PKL
        </Link>
      </div>

      {formError && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tanggal Kegiatan <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="log_date"
              required
              defaultValue={initialLogbook?.log_date ?? defaultDate}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Durasi Kerja (Log Time) <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center rounded-xl border border-slate-200 px-3 py-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
                <input
                  type="number"
                  name="hours"
                  min={0}
                  max={24}
                  value={hours}
                  onChange={(e) => setHours(Math.max(0, Math.min(24, Number(e.target.value) || 0)))}
                  className="w-full text-sm text-slate-800 focus:outline-none"
                />
                <span className="text-xs font-medium text-slate-500 ml-1">jam</span>
              </div>
              <div className="flex-1 flex items-center rounded-xl border border-slate-200 px-3 py-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
                <input
                  type="number"
                  name="minutes"
                  min={0}
                  max={59}
                  value={minutes}
                  onChange={(e) => setMinutes(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                  className="w-full text-sm text-slate-800 focus:outline-none"
                />
                <span className="text-xs font-medium text-slate-500 ml-1">menit</span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 mr-1">
                <Clock className="h-3 w-3" /> Cepat:
              </span>
              {PKL_DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setHours(preset.hours)
                    setMinutes(preset.minutes)
                  }}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    hours === preset.hours && minutes === preset.minutes
                      ? 'bg-brand-light border-brand text-brand-dark'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Judul Aktivitas Harian <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="title"
            required
            minLength={3}
            maxLength={120}
            defaultValue={initialLogbook?.title ?? ''}
            placeholder="Contoh: Setup Jaringan LAN & Konfigurasi Router Mikrotik"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Deskripsi Pelaporan Kegiatan <span className="text-red-500">*</span>
            </label>
            <span className="text-[11px] text-slate-500">
              {descriptionLength.toLocaleString('id-ID')} /{' '}
              {MAX_PROGRESS_DESCRIPTION_LENGTH.toLocaleString('id-ID')}
            </span>
          </div>
          <textarea
            name="description"
            required
            minLength={10}
            maxLength={MAX_PROGRESS_DESCRIPTION_LENGTH}
            rows={6}
            defaultValue={initialLogbook?.description ?? ''}
            onChange={(e) => setDescriptionLength(e.target.value.length)}
            placeholder="Jelaskan kegiatan yang dikerjakan hari ini, tools/teknologi yang digunakan, kendala, serta hasil yang dicapai..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        {/* Upload Dokumentasi */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Upload Dokumentasi Kegiatan (Opsional, maks. {MAX_IMAGES_PER_PROGRESS} foto)
              </label>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                <Sparkles className="h-3 w-3 text-brand" />
                Format JPEG/PNG/WebP. Foto &gt; 1 MB otomatis dikompresi di browser.
              </p>
            </div>

            <button
              type="button"
              disabled={totalImagesCount >= MAX_IMAGES_PER_PROGRESS}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-brand bg-brand-light/60 px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-light disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ImagePlus className="h-4 w-4" />
              Pilih Foto ({totalImagesCount}/{MAX_IMAGES_PER_PROGRESS})
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => handleSelectFiles(e.target.files)}
            />
          </div>

          {(keptEvidence.length > 0 || items.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
              {keptEvidence.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-200 p-2.5 bg-slate-50/70 space-y-2"
                >
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-200">
                    {ev.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ev.signedUrl}
                        alt={ev.caption || 'Dokumentasi PKL'}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeKeptItem(ev.id)}
                      className="absolute top-1.5 right-1.5 rounded-lg bg-red-600/90 p-1.5 text-white hover:bg-red-700 cursor-pointer"
                      title="Hapus foto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={ev.caption}
                    maxLength={160}
                    onChange={(e) =>
                      setKeptEvidence((prev) =>
                        prev.map((row) =>
                          row.id === ev.id
                            ? { ...row, caption: e.target.value }
                            : row
                        )
                      )
                    }
                    placeholder="Keterangan foto (opsional)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                  <p className="text-[11px] text-slate-500">
                    Tersimpan · {formatFileSize(ev.fileSize)}
                  </p>
                </div>
              ))}

              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-2.5 bg-white space-y-2"
                >
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeNewItem(item.id)}
                      className="absolute top-1.5 right-1.5 rounded-lg bg-red-600/90 p-1.5 text-white hover:bg-red-700 cursor-pointer"
                      title="Hapus foto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={item.caption}
                    maxLength={160}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row) =>
                          row.id === item.id
                            ? { ...row, caption: e.target.value }
                            : row
                        )
                      )
                    }
                    placeholder="Keterangan foto (opsional)"
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                  <div className="text-[11px]">
                    {item.isCompressing ? (
                      <span className="text-amber-600 font-medium">
                        Mengompres gambar...
                      </span>
                    ) : item.error ? (
                      <span className="text-red-600 font-medium">{item.error}</span>
                    ) : (
                      <span className="text-slate-500">
                        Siap unggah · {formatFileSize(item.file.size)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Link
          href="/dashboard/pkl"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-brand-hover disabled:opacity-60 transition-colors cursor-pointer"
        >
          {isEditMode ? <Save className="h-4 w-4" /> : <Send className="h-4 w-4" />}
          <span>
            {isPending
              ? 'Menyimpan...'
              : isEditMode
                ? 'Simpan Perubahan'
                : 'Simpan Logbook PKL'}
          </span>
        </button>
      </div>
    </form>
  )
}
