import { z } from 'zod'
import {
  MAX_EVIDENCE_FILE_SIZE_BYTES,
  type AllowedImageMimeType,
} from '@/types/database.types'
import {
  EVIDENCE_SIZE_ERROR_MESSAGE,
  EVIDENCE_TYPE_ERROR_MESSAGE,
} from '@/lib/validations/auth'

export const MAX_IMAGES_PER_PROGRESS = 6
export const MAX_PROGRESS_DESCRIPTION_LENGTH = 4000

export const createProgressSchema = z.object({
  project_id: z.string().uuid('ID project tidak valid.'),
  title: z
    .string()
    .trim()
    .min(3, 'Judul perubahan minimal 3 karakter.')
    .max(120, 'Judul perubahan maksimal 120 karakter.'),
  description: z
    .string()
    .trim()
    .min(
      10,
      'Penjelasan perubahan yang telah dilakukan minimal 10 karakter.'
    )
    .max(
      MAX_PROGRESS_DESCRIPTION_LENGTH,
      `Penjelasan perubahan maksimal ${MAX_PROGRESS_DESCRIPTION_LENGTH.toLocaleString('id-ID')} karakter agar tetap ringkas dan mudah diperiksa guru.`
    ),
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold'], {
    message: 'Pilih status pengerjaan saat laporan dikirim.',
  }),
})

export const updateProgressSchema = createProgressSchema.extend({
  progress_id: z.string().uuid('ID laporan progres tidak valid.'),
})

/**
 * Validasi tipe gambar berdasarkan Magic Bytes (signature biner file) di Server
 * agar pengguna tidak bisa memalsukan ekstensi file (.exe diubah jadi .png).
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array
): AllowedImageMimeType | null {
  if (bytes.length < 12) return null

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png'
  }

  // WebP: "RIFF" (52 49 46 46) ... "WEBP" (57 45 42 50)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp'
  }

  return null
}

export async function validateServerEvidenceFile(file: File): Promise<{
  valid: boolean
  error?: string
  detectedMime?: AllowedImageMimeType
  buffer?: Uint8Array
}> {
  if (!file || file.size <= 0) {
    return {
      valid: false,
      error: 'File gambar tidak boleh kosong.',
    }
  }

  if (file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `${file.name}: ${EVIDENCE_SIZE_ERROR_MESSAGE}`,
    }
  }

  const arrayBuffer = await file.arrayBuffer()
  const uint8 = new Uint8Array(arrayBuffer)
  const detectedMime = detectImageMimeFromBytes(uint8)

  if (!detectedMime) {
    return {
      valid: false,
      error: `${file.name}: ${EVIDENCE_TYPE_ERROR_MESSAGE}`,
    }
  }

  return {
    valid: true,
    detectedMime,
    buffer: uint8,
  }
}
