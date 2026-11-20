import type { ProjectWorkStatus } from '@/types/database.types'

export interface ProgressRevisionMeta {
  revisionCount: number
  revisedAt: string
  previousTitle: string
  previousDescription: string
  previousStatus: ProjectWorkStatus
}

const REV_META_MARKER = '\n\n<!--REV_META:'
const REV_META_REGEX = /\n\n<!--REV_META:([\s\S]+?)-->$/

/**
 * Menyisipkan metadata jejak revisi (jumlah revisi, waktu kirim ulang, dan snapshot isi lama)
 * secara aman ke kolom description agar langsung bekerja tanpa migrasi skema berisiko.
 */
export function packProgressDescription(
  cleanDescription: string,
  revisionMeta?: ProgressRevisionMeta | null
): string {
  const trimmed = cleanDescription.trim()
  if (!revisionMeta) return trimmed

  // Batasi panjang snapshot isi lama agar payload database tetap ringkas
  const safeMeta: ProgressRevisionMeta = {
    revisionCount: revisionMeta.revisionCount,
    revisedAt: revisionMeta.revisedAt,
    previousTitle: revisionMeta.previousTitle.slice(0, 150),
    previousDescription: revisionMeta.previousDescription.slice(0, 3000),
    previousStatus: revisionMeta.previousStatus,
  }

  const encoded = Buffer.from(JSON.stringify(safeMeta), 'utf8').toString(
    'base64'
  )
  return `${trimmed}${REV_META_MARKER}${encoded}-->`
}

/**
 * Memisahkan isi teks bersih laporan progres dari metadata revisi tersembunyi.
 * Mendukung 100% data lama yang belum memiliki metadata revisi.
 */
export function unpackProgressDescription(rawDescription?: string | null): {
  cleanDescription: string
  revisionMeta: ProgressRevisionMeta | null
} {
  if (!rawDescription) {
    return { cleanDescription: '', revisionMeta: null }
  }

  const match = rawDescription.match(REV_META_REGEX)
  if (!match) {
    return { cleanDescription: rawDescription, revisionMeta: null }
  }

  const cleanDescription = rawDescription.slice(0, match.index).trim()
  try {
    const base64Str = match[1].trim()
    let jsonStr: string
    if (typeof window === 'undefined') {
      jsonStr = Buffer.from(base64Str, 'base64').toString('utf8')
    } else {
      const binary = atob(base64Str)
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
      jsonStr = new TextDecoder().decode(bytes)
    }
    const parsed = JSON.parse(jsonStr) as Partial<ProgressRevisionMeta>
    if (
      typeof parsed.revisionCount === 'number' &&
      typeof parsed.revisedAt === 'string' &&
      typeof parsed.previousTitle === 'string' &&
      typeof parsed.previousDescription === 'string'
    ) {
      return {
        cleanDescription,
        revisionMeta: {
          revisionCount: parsed.revisionCount,
          revisedAt: parsed.revisedAt,
          previousTitle: parsed.previousTitle,
          previousDescription: parsed.previousDescription,
          previousStatus: (parsed.previousStatus ??
            'in_progress') as ProjectWorkStatus,
        },
      }
    }
  } catch {
    // Fallback aman bila metadata korup
  }

  return { cleanDescription, revisionMeta: null }
}

/**
 * Menghasilkan fingerprint deterministik dari konten laporan (judul + isi + status)
 * untuk proteksi optimistic locking saat Guru memverifikasi, agar isi yang disetujui
 * selalu sama persis dengan versi yang dibaca Guru.
 */
export function computeProgressFingerprint(
  title: string,
  rawDescription: string,
  status: string
): string {
  const input = `${title.trim()}|${status.trim()}|${rawDescription.trim()}`
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= ch + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0)
    .toString(16)
    .padStart(8, '0')}`
}
