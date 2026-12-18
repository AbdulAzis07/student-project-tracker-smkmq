import { createAdminClient } from '@/lib/supabase/server'
import { PKL_EVIDENCE_BUCKET } from '@/lib/constants/pkl'
import type {
  PklLogbook,
  PklLogbookEvidence,
  PklProfile,
  Profile,
} from '@/types/database.types'

export interface PklEvidenceItem extends PklLogbookEvidence {
  signed_url: string | null
}

export interface PklLogbookWithRelations extends PklLogbook {
  evidence: PklEvidenceItem[]
  reviewer: Pick<Profile, 'id' | 'full_name'> | null
  student?: Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'> | null
}

/**
 * Mengambil logbook PKL beserta signed URL dokumentasi dan info reviewer/siswa.
 */
export async function fetchPklLogbooksWithEvidence(options: {
  studentId?: string
  from?: string
  to?: string
  status?: string
  includeStudent?: boolean
}): Promise<PklLogbookWithRelations[]> {
  const adminSupabase = createAdminClient()

  let query = adminSupabase
    .from('pkl_logbooks')
    .select('*')
    .order('log_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (options.studentId) {
    query = query.eq('student_id', options.studentId)
  }
  if (options.from) {
    query = query.gte('log_date', options.from)
  }
  if (options.to) {
    query = query.lte('log_date', options.to)
  }
  if (options.status && options.status !== 'all') {
    query = query.eq('review_status', options.status)
  }

  const { data: logbooks, error } = await query.returns<PklLogbook[]>()
  if (error || !logbooks || logbooks.length === 0) {
    return []
  }

  const logbookIds = logbooks.map((l) => l.id)
  const reviewerIds = Array.from(
    new Set(logbooks.map((l) => l.reviewed_by).filter((id): id is string => Boolean(id)))
  )
  const studentIds = options.includeStudent
    ? Array.from(new Set(logbooks.map((l) => l.student_id)))
    : []

  const profileIdsToFetch = Array.from(new Set([...reviewerIds, ...studentIds]))

  const [{ data: evidenceRows }, { data: profiles }] = await Promise.all([
    adminSupabase
      .from('pkl_logbook_evidence')
      .select('*')
      .in('logbook_id', logbookIds)
      .order('created_at', { ascending: true })
      .returns<PklLogbookEvidence[]>(),
    profileIdsToFetch.length > 0
      ? adminSupabase
          .from('profiles')
          .select('id, full_name, class_name, major')
          .in('id', profileIdsToFetch)
          .returns<Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>[]>()
      : Promise.resolve({ data: [] as Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>[] }),
  ])

  const evidenceList = evidenceRows ?? []
  const storagePaths = evidenceList.map((e) => e.storage_path)

  const signedUrlMap = new Map<string, string | null>()
  if (storagePaths.length > 0) {
    const { data: signedData } = await adminSupabase.storage
      .from(PKL_EVIDENCE_BUCKET)
      .createSignedUrls(storagePaths, 3600)

    if (signedData) {
      for (const item of signedData) {
        if (item.path) {
          signedUrlMap.set(item.path, item.signedUrl ?? null)
        }
      }
    }
  }

  const evidenceByLogbook = new Map<string, PklEvidenceItem[]>()
  for (const ev of evidenceList) {
    const list = evidenceByLogbook.get(ev.logbook_id) ?? []
    list.push({
      ...ev,
      signed_url: signedUrlMap.get(ev.storage_path) ?? null,
    })
    evidenceByLogbook.set(ev.logbook_id, list)
  }

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, p])
  )

  return logbooks.map((logbook) => {
    const rev = logbook.reviewed_by ? profileMap.get(logbook.reviewed_by) : null
    const stu = options.includeStudent ? profileMap.get(logbook.student_id) ?? null : undefined

    return {
      ...logbook,
      evidence: evidenceByLogbook.get(logbook.id) ?? [],
      reviewer: rev ? { id: rev.id, full_name: rev.full_name } : null,
      ...(options.includeStudent ? { student: stu } : {}),
    }
  })
}

export async function fetchPklProfile(studentId: string): Promise<PklProfile | null> {
  const adminSupabase = createAdminClient()
  const { data } = await adminSupabase
    .from('pkl_profiles')
    .select('*')
    .eq('student_id', studentId)
    .maybeSingle<PklProfile>()
  return data ?? null
}
