import { z } from 'zod'
import { MAX_PROGRESS_DESCRIPTION_LENGTH } from '@/lib/validations/progress'

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const pklProfileSchema = z
  .object({
    company_name: z
      .string()
      .trim()
      .min(2, 'Nama tempat PKL / DUDI minimal 2 karakter.')
      .max(150, 'Nama tempat PKL maksimal 150 karakter.'),
    company_address: z
      .string()
      .trim()
      .max(300, 'Alamat tempat PKL maksimal 300 karakter.')
      .optional()
      .or(z.literal('')),
    field_supervisor: z
      .string()
      .trim()
      .max(120, 'Nama pembimbing lapangan maksimal 120 karakter.')
      .optional()
      .or(z.literal('')),
    division: z
      .string()
      .trim()
      .max(100, 'Nama divisi/bagian maksimal 100 karakter.')
      .optional()
      .or(z.literal('')),
    start_date: z
      .string()
      .trim()
      .regex(DATE_REGEX, 'Format tanggal mulai tidak valid.')
      .optional()
      .or(z.literal('')),
    end_date: z
      .string()
      .trim()
      .regex(DATE_REGEX, 'Format tanggal selesai tidak valid.')
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.start_date && data.end_date) {
        return data.end_date >= data.start_date
      }
      return true
    },
    {
      message: 'Tanggal selesai PKL harus sama atau setelah tanggal mulai.',
      path: ['end_date'],
    }
  )

export const pklLogbookSchema = z
  .object({
    log_date: z
      .string()
      .trim()
      .regex(DATE_REGEX, 'Tanggal kegiatan wajib diisi dengan format valid.'),
    hours: z.coerce
      .number()
      .int('Jam kerja harus berupa bilangan bulat.')
      .min(0, 'Jam kerja tidak boleh negatif.')
      .max(24, 'Jam kerja maksimal 24 jam per hari.'),
    minutes: z.coerce
      .number()
      .int('Menit kerja harus berupa bilangan bulat.')
      .min(0, 'Menit kerja minimal 0.')
      .max(59, 'Menit kerja maksimal 59.'),
    title: z
      .string()
      .trim()
      .min(3, 'Judul aktivitas minimal 3 karakter.')
      .max(120, 'Judul aktivitas maksimal 120 karakter.'),
    description: z
      .string()
      .trim()
      .min(10, 'Deskripsi pelaporan minimal 10 karakter.')
      .max(
        MAX_PROGRESS_DESCRIPTION_LENGTH,
        `Deskripsi pelaporan maksimal ${MAX_PROGRESS_DESCRIPTION_LENGTH.toLocaleString('id-ID')} karakter.`
      ),
  })
  .refine(
    (data) => {
      const total = data.hours * 60 + data.minutes
      return total > 0 && total <= 1440
    },
    {
      message: 'Total durasi kerja harian harus antara 1 menit hingga 24 jam.',
      path: ['hours'],
    }
  )

export const updatePklLogbookSchema = pklLogbookSchema.safeExtend({
  logbook_id: z.string().uuid('ID logbook tidak valid.'),
})

export const pklReviewSchema = z
  .object({
    logbook_id: z.string().uuid('ID logbook tidak valid.'),
    decision: z.enum(['approved', 'revision_requested'], {
      message: 'Pilih keputusan verifikasi.',
    }),
    review_note: z
      .string()
      .trim()
      .max(1000, 'Catatan verifikasi maksimal 1000 karakter.')
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.decision === 'revision_requested') {
        return (data.review_note ?? '').trim().length >= 3
      }
      return true
    },
    {
      message: 'Berikan catatan revisi minimal 3 karakter saat meminta revisi.',
      path: ['review_note'],
    }
  )
