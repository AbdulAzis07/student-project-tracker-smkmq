import { z } from 'zod'

export const createProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Nama project minimal 3 karakter.')
      .max(120, 'Nama project maksimal 120 karakter.'),
    project_type: z.enum(['school', 'personal'], {
      message: 'Pilih jenis project (Sekolah atau Pribadi).',
    }),
    platform_select: z.string().trim().min(1, 'Platform wajib dipilih.'),
    custom_platform: z.string().trim().optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Deskripsi tujuan dan fungsi project minimal 10 karakter.'),
    source_url: z
      .string()
      .trim()
      .min(1, 'Link Petunjuk / Asal Lomba / Sumber Kegiatan wajib diisi.')
      .refine(
        (val) => /^https?:\/\/.+/i.test(val),
        'Link Petunjuk / Asal Lomba harus berupa URL valid (diawali http:// atau https://).'
      ),
    result_url: z
      .string()
      .trim()
      .min(1, 'Link Hasil / Repository / Demo wajib diisi.')
      .refine(
        (val) => /^https?:\/\/.+/i.test(val),
        'Link Hasil / Repository / Demo harus berupa URL valid (diawali http:// atau https://).'
      ),
    notes: z.string().trim().optional(),
    is_group: z.boolean(),
    member_ids: z.array(z.string().uuid()).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.platform_select === 'Lainnya' &&
      (!data.custom_platform || data.custom_platform.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tuliskan nama platform pada kolom Platform Lainnya.',
        path: ['custom_platform'],
      })
    }

    if (data.is_group && (!data.member_ids || data.member_ids.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Untuk project kelompok, pilih minimal 1 siswa lain sebagai anggota kelompok.',
        path: ['member_ids'],
      })
    }
  })

export const updateProjectSchema = z
  .object({
    project_id: z.string().uuid('ID project tidak valid.'),
    name: z
      .string()
      .trim()
      .min(3, 'Nama project minimal 3 karakter.')
      .max(120, 'Nama project maksimal 120 karakter.'),
    project_type: z.enum(['school', 'personal'], {
      message: 'Pilih jenis project (Sekolah atau Pribadi).',
    }),
    platform_select: z.string().trim().min(1, 'Platform wajib dipilih.'),
    custom_platform: z.string().trim().optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Deskripsi tujuan dan fungsi project minimal 10 karakter.'),
    source_url: z
      .string()
      .trim()
      .min(1, 'Link Petunjuk / Asal Lomba / Sumber Kegiatan wajib diisi.')
      .refine(
        (val) => /^https?:\/\/.+/i.test(val),
        'Link Petunjuk / Asal Lomba harus berupa URL valid (diawali http:// atau https://).'
      ),
    result_url: z
      .string()
      .trim()
      .min(1, 'Link Hasil / Repository / Demo wajib diisi.')
      .refine(
        (val) => /^https?:\/\/.+/i.test(val),
        'Link Hasil / Repository / Demo harus berupa URL valid (diawali http:// atau https://).'
      ),
    notes: z.string().trim().optional(),
    status: z
      .enum(['planned', 'in_progress', 'completed', 'on_hold'])
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.platform_select === 'Lainnya' &&
      (!data.custom_platform || data.custom_platform.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tuliskan nama platform pada kolom Platform Lainnya.',
        path: ['custom_platform'],
      })
    }
  })
