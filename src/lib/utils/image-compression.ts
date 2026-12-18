import { MAX_EVIDENCE_FILE_SIZE_BYTES } from '@/types/database.types'

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB`
}

/**
 * Kompresi gambar di browser menggunakan HTML5 Canvas agar memenuhi batas <= 1 MB
 */
export async function compressImageUnder1MB(file: File): Promise<File> {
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
              const compressedFile = new File([blob], `${baseName}.jpg`, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              })
              resolve(compressedFile)
            } else {
              tryCompress(quality - 0.15)
            }
          },
          'image/jpeg',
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
