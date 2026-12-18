-- ============================================================================
-- MIGRASI: FITUR LOGBOOK HARIAN PKL (KHUSUS SISWA KELAS XII)
-- Jalankan file ini di Supabase SQL Editor (atau via Supabase MCP/CLI).
-- ============================================================================

-- 1. Tabel pkl_profiles (Identitas Tempat PKL / DUDI per Siswa)
CREATE TABLE IF NOT EXISTS public.pkl_profiles (
  student_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  company_address TEXT,
  field_supervisor TEXT,
  division TEXT,
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel pkl_logbooks (Catatan Logbook Harian PKL)
CREATE TABLE IF NOT EXISTS public.pkl_logbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 1440),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'revision_requested')),
  review_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel pkl_logbook_evidence (Dokumentasi Foto Logbook PKL, maks 1 MB/gambar)
CREATE TABLE IF NOT EXISTS public.pkl_logbook_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  logbook_id UUID NOT NULL REFERENCES public.pkl_logbooks(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  caption TEXT,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 1048576),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Index PKL
CREATE INDEX IF NOT EXISTS idx_pkl_logbooks_student_date
  ON public.pkl_logbooks(student_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_pkl_logbooks_review_status
  ON public.pkl_logbooks(review_status, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_pkl_logbook_evidence_logbook_id
  ON public.pkl_logbook_evidence(logbook_id);

-- 5. Trigger updated_at
DROP TRIGGER IF EXISTS set_pkl_profiles_updated_at ON public.pkl_profiles;
CREATE TRIGGER set_pkl_profiles_updated_at
  BEFORE UPDATE ON public.pkl_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_pkl_logbooks_updated_at ON public.pkl_logbooks;
CREATE TRIGGER set_pkl_logbooks_updated_at
  BEFORE UPDATE ON public.pkl_logbooks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. Helper: Cek apakah user login adalah siswa Kelas XII
CREATE OR REPLACE FUNCTION public.is_grade_12_student()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'student'
      AND COALESCE(class_name, '') ILIKE '%XII%'
  );
$$;

-- 7. Row Level Security (RLS)
ALTER TABLE public.pkl_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkl_logbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkl_logbook_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pkl_profiles_select" ON public.pkl_profiles;
CREATE POLICY "pkl_profiles_select"
  ON public.pkl_profiles FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR public.is_teacher());

DROP POLICY IF EXISTS "pkl_profiles_insert_student" ON public.pkl_profiles;
CREATE POLICY "pkl_profiles_insert_student"
  ON public.pkl_profiles FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid() AND public.is_grade_12_student());

DROP POLICY IF EXISTS "pkl_profiles_update_student" ON public.pkl_profiles;
CREATE POLICY "pkl_profiles_update_student"
  ON public.pkl_profiles FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid() AND public.is_grade_12_student())
  WITH CHECK (student_id = auth.uid() AND public.is_grade_12_student());

DROP POLICY IF EXISTS "pkl_logbooks_select" ON public.pkl_logbooks;
CREATE POLICY "pkl_logbooks_select"
  ON public.pkl_logbooks FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR public.is_teacher());

DROP POLICY IF EXISTS "pkl_logbooks_insert_student" ON public.pkl_logbooks;
CREATE POLICY "pkl_logbooks_insert_student"
  ON public.pkl_logbooks FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND review_status = 'pending'
    AND public.is_grade_12_student()
  );

DROP POLICY IF EXISTS "pkl_logbooks_update" ON public.pkl_logbooks;
CREATE POLICY "pkl_logbooks_update"
  ON public.pkl_logbooks FOR UPDATE
  TO authenticated
  USING (
    public.is_teacher()
    OR (
      student_id = auth.uid()
      AND public.is_grade_12_student()
      AND review_status IN ('pending', 'revision_requested')
    )
  )
  WITH CHECK (
    public.is_teacher()
    OR (
      student_id = auth.uid()
      AND public.is_grade_12_student()
      AND review_status = 'pending'
    )
  );

DROP POLICY IF EXISTS "pkl_logbooks_delete_student" ON public.pkl_logbooks;
CREATE POLICY "pkl_logbooks_delete_student"
  ON public.pkl_logbooks FOR DELETE
  TO authenticated
  USING (
    student_id = auth.uid()
    AND public.is_grade_12_student()
    AND review_status IN ('pending', 'revision_requested')
  );

DROP POLICY IF EXISTS "pkl_logbook_evidence_select" ON public.pkl_logbook_evidence;
CREATE POLICY "pkl_logbook_evidence_select"
  ON public.pkl_logbook_evidence FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pkl_logbooks pl
      WHERE pl.id = logbook_id
        AND (pl.student_id = auth.uid() OR public.is_teacher())
    )
  );

DROP POLICY IF EXISTS "pkl_logbook_evidence_insert" ON public.pkl_logbook_evidence;
CREATE POLICY "pkl_logbook_evidence_insert"
  ON public.pkl_logbook_evidence FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pkl_logbooks pl
      WHERE pl.id = logbook_id
        AND pl.student_id = auth.uid()
        AND pl.review_status IN ('pending', 'revision_requested')
        AND public.is_grade_12_student()
    )
  );

DROP POLICY IF EXISTS "pkl_logbook_evidence_delete" ON public.pkl_logbook_evidence;
CREATE POLICY "pkl_logbook_evidence_delete"
  ON public.pkl_logbook_evidence FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pkl_logbooks pl
      WHERE pl.id = logbook_id
        AND pl.student_id = auth.uid()
        AND pl.review_status IN ('pending', 'revision_requested')
        AND public.is_grade_12_student()
    )
  );

-- 8. Bucket & Storage Policies (pkl-evidence)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pkl-evidence',
  'pkl-evidence',
  false,
  1048576,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "pkl_evidence_storage_select" ON storage.objects;
CREATE POLICY "pkl_evidence_storage_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'pkl-evidence'
    AND (
      public.is_teacher()
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "pkl_evidence_storage_insert" ON storage.objects;
CREATE POLICY "pkl_evidence_storage_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'pkl-evidence'
    AND public.is_grade_12_student()
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "pkl_evidence_storage_delete" ON storage.objects;
CREATE POLICY "pkl_evidence_storage_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'pkl-evidence'
    AND public.is_grade_12_student()
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Refresh schema cache PostgREST
NOTIFY pgrst, 'reload schema';
