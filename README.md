# 🎓 Student Project Tracker — SMK Madinatul Quran

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js-16.4-black?style=for-the-badge&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?style=for-the-badge&logo=vercel&logoColor=white)

**Sistem Informasi Monitoring, Evaluasi, dan Portofolio Karya Santri / Siswa SMK Madinatul Quran**

[Fitur Utama](#-fitur-utama) • [Tech Stack](#-teknologi-yang-digunakan) • [Instalasi Lokal](#-panduan-instalasi-lokal) • [Konfigurasi Environment](#-konfigurasi-environment-variables) • [Panduan Deploy](#-panduan-deploy-ke-vercel) • [Struktur Direktori](#-struktur-direktori-proyek)

</div>

---

## 📌 Tentang Proyek

**Student Project Tracker** adalah platform web modern berbasis **Next.js App Router** dan **Supabase** yang dirancang khusus untuk lingkungan pendidikan vokasi **SMK Madinatul Quran**. Sistem ini mendigitalkan proses pencatatan portofolio, pemantauan progres berkala, bimbingan guru, hingga persetujuan karya akhir siswa (baik tugas mandiri, proyek kelompok, maupun keikutsertaan kompetisi/lomba nasional).

Sistem ini menggantikan pencatatan manual berbasis formulir atau spreadsheet yang rentan hilang, dengan alur kerja yang terintegrasi, transparan, cepat, dan aman.

---

## ✨ Fitur Utama

### 👨‍🏫 Panel Guru & Administrator (`/teacher`)
- **Dashboard Analitik**: Ringkasan total proyek, status persetujuan, statistik kategori bidang minat, dan distribusi progres siswa.
- **Manajemen Akun Siswa**:
  - Penambahan santri secara mandiri atau **Impor Massal (Batch Import)** via file spreadsheet CSV/Excel.
  - Pencarian cepat berdasarkan Nama, NISN, atau Kelas.
  - Fitur reset kata sandi instan dengan generator password acak yang aman.
  - Pengaturan status aktif / non-aktif akun siswa.
- **Antrean Persetujuan Proyek (*Approvals Queue*)**:
  - Tinjauan detail pengajuan proyek baru dari siswa.
  - Keputusan langsung satu klik: **Setujui (Approved)** atau **Minta Revisi (Needs Revision)** disertai catatan perbaikan resmi.
- **Monitoring Seluruh Proyek & Filter Lanjutan**:
  - Filter berdasarkan status (`Draft`, `Submitted`, `Approved`, `Needs Revision`, `In Progress`, `Completed`).
  - Filter kategori keahlian (Web Development, Mobile App, IoT / Hardware, Cloud & Networking, UI/UX, AI/ML, Multimedia, dll.).
- **Log Audit & Riwayat Review**: Setiap perubahan status dan catatan guru tersimpan rapi dalam linimasa audit.

---

### 👨‍🎓 Portal Siswa / Santri (`/dashboard`)
- **Pengajuan Karya Baru**:
  - Form terstandarisasi mencakup judul, deskripsi, tanggal mulai, target selesai, dan kategori.
  - **Link Petunjuk / Asal Lomba / Sumber Kegiatan (Wajib)**: Memudahkan guru memeriksa silabus, juknis kompetisi, atau referensi materi.
  - **Link Hasil / Repository / Demo (Wajib)**: Tautan langsung ke GitHub, Figma, Google Drive, atau situs live demo.
- **Kolaborasi Tim (Proyek Kelompok)**: Mendukung penambahan anggota tim sesama santri SMK Madinatul Quran.
- **Linimasa Progres Vertikal (*Activity Timeline*)**:
  - Siswa dapat mengunggah catatan progres harian/mingguan secara berkala.
  - Dilengkapi unggah foto bukti pengerjaan (maksimal 1 MB per foto, otomatis dikompres dan diverifikasi tipe MIME).
- **Ruang Diskusi & Umpan Balik Guru**:
  - Kolom komentar dua arah langsung di halaman proyek untuk mempermudah sesi bimbingan antara guru dan santri.

---

### 🛡️ Keamanan & Performa Tinggi
- **Performa Responsif (< 250ms)**: Menggunakan optimasi React `cache()`, pemisahan verifikasi JWT sesi Supabase, prefetching tautan Next.js, dan skeleton loading instan.
- **Keamanan Data Berlapis (PostgreSQL RLS)**:
  - Kebijakan *Row Level Security* (RLS) aktif di seluruh tabel database.
  - Siswa hanya dapat memodifikasi proyek dan log milik diri sendiri atau timnya.
- **Penyimpanan Gambar Privat (Supabase Storage)**:
  - Bucket `project-evidence` bersifat privat (non-publik).
  - Gambar hanya dapat diakses melalui *Signed URLs* sementara (berlaku 1 jam) dengan otentikasi valid.
- **Header Keamanan Standar Industri**:
  - Perlindungan bawaan terhadap Clickjacking (`X-Frame-Options: DENY`), MIME-sniffing (`X-Content-Type-Options: nosniff`), XSS, serta `poweredByHeader: false`.

---

## 🛠️ Teknologi yang Digunakan

| Kategori | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Framework** | [Next.js 16 (App Router)](https://nextjs.org/) | React Server Components, Server Actions & Route Handlers |
| **Library UI** | [React 19](https://react.dev/) | Core UI Library |
| **Bahasa** | [TypeScript 5](https://www.typescriptlang.org/) | Type Safety end-to-end |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com/) | Utilitas styling modern dengan palet resmi SMK MQ (`#23a455`) |
| **Database & Auth** | [Supabase](https://supabase.com/) | PostgreSQL Database, Row Level Security, Auth SSR Cookies |
| **Object Storage** | [Supabase Storage](https://supabase.com/storage) | Private Bucket dengan Signed URLs |
| **Validasi Data** | [Zod](https://zod.dev/) | Skema validasi runtime input & form |
| **Ikonografi** | [Lucide React](https://lucide.dev/) | Set ikon SVG modern & konsisten |
| **Deployment** | [Vercel](https://vercel.com/) | Platform hosting serverless global |

---

## 🚀 Panduan Instalasi Lokal

Ikuti langkah-langkah berikut untuk menjalankan proyek ini di komputer lokal:

### 1. Prasyarat
Pastikan Anda telah menginstal:
- [Node.js](https://nodejs.org/) versi 18.18 atau lebih baru
- [Git](https://git-scm.com/)
- Akun aktif di [Supabase](https://supabase.com)

### 2. Clone Repository
```bash
git clone https://github.com/AbdulAzis07/student-project-tracker-smkmq.git
cd student-project-tracker-smkmq
```

### 3. Install Dependensi
```bash
npm install
```

### 4. Konfigurasi Environment Variables
Salin file template `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```
Buka file `.env.local` dan isi nilainya sesuai kredensial proyek Supabase Anda:
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 5. Jalankan Mode Development
```bash
npm run dev
```
Buka peramban Anda di [http://localhost:3000](http://localhost:3000).

---

## 🔐 Konfigurasi Environment Variables

| Variabel | Sifat | Keterangan |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Publik | URL API REST instance Supabase proyek Anda |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publik | Kunci API anonim Supabase (aman diakses dari browser klien) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Rahasia** | Kunci hak akses admin Supabase untuk bypass RLS pada registrasi siswa baru oleh Guru. **Jangan pernah diekspos ke sisi klien!** |

> [!WARNING]
> File `.env.local` **tidak boleh** di-commit ke GitHub. File tersebut sudah diikutsertakan di dalam aturan `.gitignore`.

---

## ☁️ Panduan Deploy ke Vercel

Sistem ini dirancang untuk bekerja secara mulus dengan **Vercel**:

1. **Buka Vercel**: Masuk ke [vercel.com](https://vercel.com) dan hubungkan akun GitHub Anda.
2. **Import Repository**: Pilih repository `student-project-tracker-smkmq`.
3. **Atur Environment Variables**:
   - Tambahkan 3 variabel berikut di menu **Environment Variables**:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
4. **Deploy**: Klik tombol **Deploy**. Vercel akan otomatis melakukan build dan memberikan tautan domain publik (`https://student-project-tracker-smkmq.vercel.app`).
5. **Konfigurasi Redirect URL di Supabase**:
   - Buka **Supabase Dashboard** > **Authentication** > **URL Configuration**.
   - Tambahkan domain Vercel Anda di kolom **Site URL** dan **Redirect URLs**:
     - `https://your-domain.vercel.app/**`
     - `https://your-domain.vercel.app/api/auth/callback`

---

## 📂 Struktur Direktori Proyek

```text
student_project_tracker/
├── public/                 # Aset statis & logo SMK MQ
├── src/
│   ├── app/                # Next.js App Router (Halaman & Layout)
│   │   ├── (auth)/         # Halaman Login & Autentikasi
│   │   ├── (student)/      # Portal Siswa (/dashboard, /projects, /profile)
│   │   ├── (teacher)/      # Panel Guru (/teacher/projects, /approvals, /students)
│   │   ├── api/            # Route Handlers API (Upload, Bukti, Auth)
│   │   ├── layout.tsx      # Root Layout & Metadata
│   │   └── page.tsx        # Landing Page
│   ├── components/         # Komponen UI Reusable
│   │   ├── auth/           # Form Login & Proteksi Sesi
│   │   ├── layout/         # Header, Sidebar & Navigasi Guru/Siswa
│   │   ├── projects/       # Form Proyek, Kartu, Filter & Linimasa
│   │   ├── students/       # Form Siswa & Impor CSV
│   │   └── ui/             # Badge, Button, Input, Modal, Alert
│   ├── lib/                # Konfigurasi & Utilitas Backend
│   │   ├── auth/           # Helper Sesi & Verifikasi Role
│   │   ├── constants/      # Konstanta Status, Kategori & Parser Catatan
│   │   ├── supabase/       # Klien Supabase (Client, Server, Admin)
│   │   └── utils/          # Formatter Tanggal, String & Helpers
│   └── proxy.ts            # Middleware Pemantau Sesi
├── supabase/               # Migrasi SQL & Konfigurasi RLS
├── .env.example            # Template Environment Variables aman
├── next.config.ts          # Konfigurasi Next.js & Security Headers
└── package.json            # Daftar Dependensi & Script Proyek
```

---

## 👨‍💻 Kontributor & Pengembang

Dikembangkan untuk:
**SMK Madinatul Quran**
*Mencetak Generasi Qur'ani yang Mandiri, Terampil, dan Berakhlak Mulia.*

---

## 📄 Lisensi

Proyek ini didistribusikan di bawah lisensi internal SMK Madinatul Quran. Seluruh hak cipta dilindungi undang-undang.
