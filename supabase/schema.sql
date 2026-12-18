-- ============================================================================
-- STUDENT PROJECT TRACKER — SMK MADINATUL QURAN
-- Skema Database, Trigger Otomatis, Row Level Security (RLS), & Storage Policy
-- ============================================================================

-- Aktifkan ekstensi UUID jika belum aktif
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABEL UTAMA
-- ============================================================================

-- 1.1 Tabel profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  class_name TEXT,
  major TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('teacher', 'student')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Tabel projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  project_type TEXT NOT NULL CHECK (project_type IN ('school', 'personal')),
  platform TEXT NOT NULL,
  is_group BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  result_url TEXT,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'on_hold')),
  approval_status TEXT NOT NULL DEFAULT 'pending_admin' CHECK (
    approval_status IN ('pending_members', 'pending_admin', 'revision_requested', 'approved', 'rejected')
  ),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.3 Tabel project_members
CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'member' CHECK (member_role IN ('leader', 'member')),
  invitation_status TEXT NOT NULL DEFAULT 'pending' CHECK (invitation_status IN ('pending', 'accepted', 'declined')),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

-- Pastikan hanya ada 1 leader per project
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_leader_per_project
  ON public.project_members (project_id)
  WHERE (member_role = 'leader');

-- 1.4 Tabel progress_updates
CREATE TABLE IF NOT EXISTS public.progress_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('planned', 'in_progress', 'completed', 'on_hold')),
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'revision_requested')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.5 Tabel progress_evidence (Batas maksimal 1 MB = 1.048.576 bytes per gambar)
CREATE TABLE IF NOT EXISTS public.progress_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  progress_update_id UUID NOT NULL REFERENCES public.progress_updates(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  caption TEXT,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 1048576),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.6 Tabel project_comments
CREATE TABLE IF NOT EXISTS public.project_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  progress_update_id UUID REFERENCES public.progress_updates(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.7 Tabel project_reviews
CREATE TABLE IF NOT EXISTS public.project_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  progress_update_id UUID REFERENCES public.progress_updates(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  review_type TEXT NOT NULL CHECK (review_type IN ('project_submission', 'progress_update')),
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'revision_requested')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEX UNTUK PERFORMA PENCARIAN & FILTER
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON public.projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_approval_status ON public.projects(approval_status);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON public.projects(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON public.project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON public.project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_progress_updates_project_id ON public.progress_updates(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_progress_evidence_update_id ON public.progress_evidence(progress_update_id);
CREATE INDEX IF NOT EXISTS idx_project_comments_project_id ON public.project_comments(project_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_project_reviews_project_id ON public.project_reviews(project_id, created_at DESC);

-- ============================================================================
-- 3. TRIGGER UPDATED_AT & LOGIKA OTOMATIS ANGGOTA KELOMPOK
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_projects_updated_at ON public.projects;
CREATE TRIGGER set_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_project_comments_updated_at ON public.project_comments;
CREATE TRIGGER set_project_comments_updated_at
  BEFORE UPDATE ON public.project_comments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Trigger: Jika seluruh anggota kelompok sudah 'accepted', otomatis ubah
-- approval_status project dari 'pending_members' menjadi 'pending_admin'
CREATE OR REPLACE FUNCTION public.sync_group_member_approvals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_members INT;
  v_accepted_members INT;
  v_current_approval TEXT;
BEGIN
  SELECT approval_status INTO v_current_approval
  FROM public.projects
  WHERE id = NEW.project_id;

  IF v_current_approval = 'pending_members' THEN
    SELECT COUNT(*), COUNT(*) FILTER (WHERE invitation_status = 'accepted')
    INTO v_total_members, v_accepted_members
    FROM public.project_members
    WHERE project_id = NEW.project_id;

    IF v_total_members > 0 AND v_total_members = v_accepted_members THEN
      UPDATE public.projects
      SET approval_status = 'pending_admin', updated_at = NOW()
      WHERE id = NEW.project_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_group_member_approvals ON public.project_members;
CREATE TRIGGER trg_sync_group_member_approvals
  AFTER INSERT OR UPDATE OF invitation_status ON public.project_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_group_member_approvals();

-- ============================================================================
-- 4. FUNGSI HELPER KEAMANAN (MENCEGAH REKURSI RLS)
-- ============================================================================

-- Cek apakah user yang login adalah teacher
CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'teacher'
  );
$$;

-- Cek apakah user adalah pemilik project atau anggota yang diundang/diterima (untuk melihat detail/undangan)
CREATE OR REPLACE FUNCTION public.can_view_project(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_teacher()
  OR EXISTS (
    SELECT 1 FROM public.projects
    WHERE id = p_project_id AND owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = p_project_id
      AND user_id = auth.uid()
      AND invitation_status IN ('pending', 'accepted')
  );
$$;

-- Cek apakah user adalah anggota aktif yang sudah diterima (atau pemilik) pada project yang sudah disetujui
CREATE OR REPLACE FUNCTION public.can_contribute_to_project(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id
      AND p.approval_status = 'approved'
      AND (
        p.owner_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.project_members pm
          WHERE pm.project_id = p.id
            AND pm.user_id = auth.uid()
            AND pm.invitation_status = 'accepted'
        )
      )
  );
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) PADA SELURUH TABEL
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_reviews ENABLE ROW LEVEL SECURITY;

-- 5.1 RLS profiles
-- Semua user terautentikasi dapat melihat daftar profil dasar siswa (diperlukan untuk fitur undang anggota kelompok)
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- Hanya teacher yang bisa membuat/mengubah profil secara langsung (siswa tidak bisa ubah role sendiri)
DROP POLICY IF EXISTS "profiles_all_teacher" ON public.profiles;
CREATE POLICY "profiles_all_teacher"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_teacher())
  WITH CHECK (public.is_teacher());

-- 5.2 RLS projects
DROP POLICY IF EXISTS "projects_select_policy" ON public.projects;
CREATE POLICY "projects_select_policy"
  ON public.projects FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid() OR public.can_view_project(id));

DROP POLICY IF EXISTS "projects_insert_student" ON public.projects;
CREATE POLICY "projects_insert_student"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND approval_status IN ('pending_members', 'pending_admin')
    AND approved_by IS NULL
    AND approved_at IS NULL
  );

DROP POLICY IF EXISTS "projects_update_owner" ON public.projects;
CREATE POLICY "projects_update_owner"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid() OR public.is_teacher())
  WITH CHECK (owner_id = auth.uid() OR public.is_teacher());

-- 5.3 RLS project_members
DROP POLICY IF EXISTS "project_members_select_policy" ON public.project_members;
CREATE POLICY "project_members_select_policy"
  ON public.project_members FOR SELECT
  TO authenticated
  USING (public.can_view_project(project_id));

DROP POLICY IF EXISTS "project_members_insert_owner" ON public.project_members;
CREATE POLICY "project_members_insert_owner"
  ON public.project_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_teacher()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id
        AND p.owner_id = auth.uid()
        AND p.approval_status IN ('pending_members', 'revision_requested')
    )
  );

-- Siswa yang diundang hanya boleh merespons undangannya sendiri
DROP POLICY IF EXISTS "project_members_update_invitee" ON public.project_members;
CREATE POLICY "project_members_update_invitee"
  ON public.project_members FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_teacher())
  WITH CHECK (user_id = auth.uid() OR public.is_teacher());

DROP POLICY IF EXISTS "project_members_delete_owner" ON public.project_members;
CREATE POLICY "project_members_delete_owner"
  ON public.project_members FOR DELETE
  TO authenticated
  USING (
    public.is_teacher()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id
        AND p.owner_id = auth.uid()
        AND p.approval_status IN ('pending_members', 'revision_requested')
    )
  );

-- 5.4 RLS progress_updates
DROP POLICY IF EXISTS "progress_updates_select" ON public.progress_updates;
CREATE POLICY "progress_updates_select"
  ON public.progress_updates FOR SELECT
  TO authenticated
  USING (public.can_view_project(project_id));

DROP POLICY IF EXISTS "progress_updates_insert" ON public.progress_updates;
CREATE POLICY "progress_updates_insert"
  ON public.progress_updates FOR INSERT
  TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND review_status = 'pending'
    AND public.can_contribute_to_project(project_id)
  );

DROP POLICY IF EXISTS "progress_updates_update_teacher" ON public.progress_updates;
CREATE POLICY "progress_updates_update_teacher"
  ON public.progress_updates FOR UPDATE
  TO authenticated
  USING (public.is_teacher())
  WITH CHECK (public.is_teacher());

-- 5.5 RLS progress_evidence
DROP POLICY IF EXISTS "progress_evidence_select" ON public.progress_evidence;
CREATE POLICY "progress_evidence_select"
  ON public.progress_evidence FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.progress_updates pu
      WHERE pu.id = progress_update_id
        AND public.can_view_project(pu.project_id)
    )
  );

DROP POLICY IF EXISTS "progress_evidence_insert" ON public.progress_evidence;
CREATE POLICY "progress_evidence_insert"
  ON public.progress_evidence FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.progress_updates pu
      WHERE pu.id = progress_update_id
        AND pu.submitted_by = auth.uid()
        AND public.can_contribute_to_project(pu.project_id)
    )
  );

-- 5.6 RLS project_comments
DROP POLICY IF EXISTS "project_comments_select" ON public.project_comments;
CREATE POLICY "project_comments_select"
  ON public.project_comments FOR SELECT
  TO authenticated
  USING (public.can_view_project(project_id));

DROP POLICY IF EXISTS "project_comments_insert" ON public.project_comments;
CREATE POLICY "project_comments_insert"
  ON public.project_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.can_view_project(project_id)
  );

-- 5.7 RLS project_reviews
DROP POLICY IF EXISTS "project_reviews_select" ON public.project_reviews;
CREATE POLICY "project_reviews_select"
  ON public.project_reviews FOR SELECT
  TO authenticated
  USING (public.can_view_project(project_id));

DROP POLICY IF EXISTS "project_reviews_insert_teacher" ON public.project_reviews;
CREATE POLICY "project_reviews_insert_teacher"
  ON public.project_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid()
    AND public.is_teacher()
  );

-- ============================================================================
-- 6. KONFIGURASI BUCKET & STORAGE POLICIES (project-evidence)
-- ============================================================================

-- Set batas ukuran file 1 MB (1048576 bytes) dan tipe MIME gambar pada bucket project-evidence
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 1048576,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'project-evidence';

-- Policy membaca bukti gambar di Storage: hanya guru atau anggota project terkait
DROP POLICY IF EXISTS "evidence_storage_select" ON storage.objects;
CREATE POLICY "evidence_storage_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'project-evidence'
    AND public.can_view_project(((storage.foldername(name))[1])::uuid)
  );

-- Policy upload bukti gambar di Storage: hanya anggota aktif pada project yang sudah approved
DROP POLICY IF EXISTS "evidence_storage_insert" ON storage.objects;
CREATE POLICY "evidence_storage_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'project-evidence'
    AND public.can_contribute_to_project(((storage.foldername(name))[1])::uuid)
  );

-- ============================================================================
-- 7. FITUR LOGBOOK HARIAN PKL (KHUSUS SISWA KELAS XII)
-- ============================================================================

-- 7.1 Tabel pkl_profiles (Identitas Tempat PKL / DUDI per Siswa)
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

-- 7.2 Tabel pkl_logbooks (Catatan Logbook Harian PKL)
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

-- 7.3 Tabel pkl_logbook_evidence (Dokumentasi Foto Logbook PKL, maks 1 MB/gambar)
CREATE TABLE IF NOT EXISTS public.pkl_logbook_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  logbook_id UUID NOT NULL REFERENCES public.pkl_logbooks(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  caption TEXT,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 1048576),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index PKL
CREATE INDEX IF NOT EXISTS idx_pkl_logbooks_student_date
  ON public.pkl_logbooks(student_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_pkl_logbooks_review_status
  ON public.pkl_logbooks(review_status, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_pkl_logbook_evidence_logbook_id
  ON public.pkl_logbook_evidence(logbook_id);

-- Trigger updated_at untuk pkl_profiles dan pkl_logbooks
DROP TRIGGER IF EXISTS set_pkl_profiles_updated_at ON public.pkl_profiles;
CREATE TRIGGER set_pkl_profiles_updated_at
  BEFORE UPDATE ON public.pkl_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_pkl_logbooks_updated_at ON public.pkl_logbooks;
CREATE TRIGGER set_pkl_logbooks_updated_at
  BEFORE UPDATE ON public.pkl_logbooks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Helper: Cek apakah user login adalah siswa Kelas XII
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

-- RLS PKL
ALTER TABLE public.pkl_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkl_logbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkl_logbook_evidence ENABLE ROW LEVEL SECURITY;

-- 7.4 RLS pkl_profiles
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

-- 7.5 RLS pkl_logbooks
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

-- 7.6 RLS pkl_logbook_evidence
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

-- 7.7 Bucket & Storage Policies untuk dokumentasi PKL (pkl-evidence)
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
