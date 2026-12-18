export type UserRole = 'teacher' | 'student'
export type ProjectType = 'school' | 'personal'
export type ProjectWorkStatus = 'planned' | 'in_progress' | 'completed' | 'on_hold'
export type ProjectApprovalStatus =
  | 'pending_members'
  | 'pending_admin'
  | 'revision_requested'
  | 'approved'
  | 'rejected'
export type MemberRole = 'leader' | 'member'
export type InvitationStatus = 'pending' | 'accepted' | 'declined'
export type ProgressReviewStatus = 'pending' | 'approved' | 'revision_requested'
export type ReviewType = 'project_submission' | 'progress_update'
export type ReviewDecision = 'approved' | 'rejected' | 'revision_requested'
export type AllowedImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp'

export const MAX_EVIDENCE_FILE_SIZE_BYTES = 1048576 // 1 MB
export const ALLOWED_EVIDENCE_MIME_TYPES: AllowedImageMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

export interface Profile {
  id: string
  full_name: string
  class_name: string | null
  major: string | null
  role: UserRole
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  owner_id: string
  name: string
  description: string
  project_type: ProjectType
  platform: string
  is_group: boolean
  notes: string | null
  result_url: string | null
  status: ProjectWorkStatus
  approval_status: ProjectApprovalStatus
  approved_by: string | null
  approved_at: string | null
  created_at: string
  updated_at: string
}

export interface ProjectMember {
  id: string
  project_id: string
  user_id: string
  member_role: MemberRole
  invitation_status: InvitationStatus
  responded_at: string | null
  created_at: string
}

export interface ProgressUpdate {
  id: string
  project_id: string
  submitted_by: string
  title: string
  description: string
  status: ProjectWorkStatus
  review_status: ProgressReviewStatus
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export interface ProgressEvidence {
  id: string
  progress_update_id: string
  storage_path: string
  caption: string | null
  mime_type: AllowedImageMimeType
  file_size: number
  created_at: string
}

export interface ProjectComment {
  id: string
  project_id: string
  progress_update_id: string | null
  author_id: string
  body: string
  created_at: string
  updated_at: string
}

export interface ProjectReview {
  id: string
  project_id: string
  progress_update_id: string | null
  reviewer_id: string
  review_type: ReviewType
  decision: ReviewDecision
  note: string | null
  created_at: string
}

export interface PklProfile {
  student_id: string
  company_name: string
  company_address: string | null
  field_supervisor: string | null
  division: string | null
  start_date: string | null
  end_date: string | null
  created_at: string
  updated_at: string
}

export interface PklLogbook {
  id: string
  student_id: string
  log_date: string
  duration_minutes: number
  title: string
  description: string
  review_status: ProgressReviewStatus
  review_note: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface PklLogbookEvidence {
  id: string
  logbook_id: string
  storage_path: string
  caption: string | null
  mime_type: AllowedImageMimeType
  file_size: number
  created_at: string
}
