import { z } from 'zod'

export const createStudentSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(3, 'Nama lengkap siswa minimal 3 karakter.')
    .max(100, 'Nama lengkap terlalu panjang.'),
  class_name: z.enum(['X', 'XI', 'XII'], {
    message: 'Pilih kelas yang valid (X, XI, atau XII).',
  }),
  major: z.enum(['TKJ/TKJT', 'RPL/PPLG'], {
    message: 'Pilih jurusan yang valid (TKJ/TKJT atau RPL/PPLG).',
  }),
  email: z.string().trim().email('Format email login siswa tidak valid.'),
  password: z
    .string()
    .min(6, 'Password awal minimal 6 karakter.')
    .max(72, 'Password maksimal 72 karakter.'),
})

export const updateStudentByTeacherSchema = z.object({
  student_id: z.string().uuid('ID siswa tidak valid.'),
  full_name: z
    .string()
    .trim()
    .min(3, 'Nama lengkap siswa minimal 3 karakter.')
    .max(100, 'Nama lengkap terlalu panjang.'),
  class_name: z.enum(['X', 'XI', 'XII'], {
    message: 'Pilih kelas yang valid (X, XI, atau XII).',
  }),
  major: z.enum(['TKJ/TKJT', 'RPL/PPLG'], {
    message: 'Pilih jurusan yang valid (TKJ/TKJT atau RPL/PPLG).',
  }),
  new_password: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 6, {
      message: 'Jika diisi, password baru minimal 6 karakter.',
    }),
})

export const updateOwnPasswordSchema = z
  .object({
    password: z.string().min(6, 'Password baru minimal 6 karakter.'),
    confirm_password: z.string().min(6, 'Konfirmasi password minimal 6 karakter.'),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Konfirmasi password tidak cocok dengan password baru.',
    path: ['confirm_password'],
  })
