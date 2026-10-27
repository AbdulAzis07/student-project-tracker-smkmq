import { z } from 'zod'

export const createCommentSchema = z.object({
  project_id: z.string().uuid('ID project tidak valid.'),
  progress_update_id: z
    .string()
    .uuid('ID laporan progres tidak valid.')
    .optional()
    .nullable()
    .or(z.literal('')),
  body: z
    .string()
    .trim()
    .min(2, 'Komentar minimal 2 karakter.')
    .max(1000, 'Komentar maksimal 1000 karakter.'),
})

export const deleteCommentSchema = z.object({
  comment_id: z.string().uuid('ID komentar tidak valid.'),
  project_id: z.string().uuid('ID project tidak valid.'),
})
