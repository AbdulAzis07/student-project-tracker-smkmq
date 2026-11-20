import { z } from 'zod'

export const projectSubmissionReviewSchema = z
  .object({
    project_id: z.string().uuid('ID project tidak valid.'),
    decision: z.enum(['approved', 'revision_requested', 'rejected'], {
      message: 'Keputusan verifikasi tidak valid.',
    }),
    note: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.decision === 'revision_requested' ||
        data.decision === 'rejected') &&
      (!data.note || data.note.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Catatan pemeriksaan wajib diisi (minimal 5 karakter) saat meminta revisi atau menolak pengajuan agar siswa memahami alasan keputusan.',
        path: ['note'],
      })
    }
  })

export const progressUpdateReviewSchema = z
  .object({
    project_id: z.string().uuid('ID project tidak valid.'),
    progress_id: z.string().uuid('ID laporan progres tidak valid.'),
    decision: z.enum(['approved', 'revision_requested'], {
      message:
        'Silakan pilih keputusan verifikasi terlebih dahulu (Setujui atau Minta Revisi).',
    }),
    note: z.string().trim().optional(),
    expected_fingerprint: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.decision === 'revision_requested' &&
      (!data.note || data.note.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Catatan verifikasi wajib diisi (minimal 5 karakter) saat meminta revisi progres agar siswa tahu bagian mana yang harus diperbaiki.',
        path: ['note'],
      })
    }
  })

export const bulkApproveProgressSchema = z.object({
  items: z
    .array(
      z.object({
        progress_id: z.string().uuid('ID laporan tidak valid.'),
        project_id: z.string().uuid('ID project tidak valid.'),
        expected_fingerprint: z.string().trim().min(1),
      })
    )
    .min(1, 'Tidak ada laporan yang dipilih untuk disetujui massal.')
    .max(100, 'Maksimal 100 laporan dalam satu kali persetujuan massal.'),
})
