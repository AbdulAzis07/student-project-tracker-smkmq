import { z } from 'zod'
import {
  ALLOWED_EVIDENCE_MIME_TYPES,
  MAX_EVIDENCE_FILE_SIZE_BYTES,
  type AllowedImageMimeType,
} from '@/types/database.types'

export const loginSchema = z.object({
  email: z.string().email('Format email tidak valid.'),
  password: z.string().min(6, 'Password minimal 6 karakter.'),
})

export const EVIDENCE_SIZE_ERROR_MESSAGE =
  'Ukuran gambar maksimal 1 MB. Silakan pilih gambar lain atau kompres gambar terlebih dahulu.'

export const EVIDENCE_TYPE_ERROR_MESSAGE =
  'Format gambar harus berupa JPG/JPEG, PNG, atau WebP.'

/**
 * Validasi 1 file bukti gambar (digunakan di Frontend maupun Backend)
 */
export function validateEvidenceFile(file: File): {
  valid: boolean
  error?: string
} {
  if (
    !ALLOWED_EVIDENCE_MIME_TYPES.includes(file.type as AllowedImageMimeType)
  ) {
    return {
      valid: false,
      error: EVIDENCE_TYPE_ERROR_MESSAGE,
    }
  }

  if (file.size <= 0 || file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: EVIDENCE_SIZE_ERROR_MESSAGE,
    }
  }

  return { valid: true }
}
