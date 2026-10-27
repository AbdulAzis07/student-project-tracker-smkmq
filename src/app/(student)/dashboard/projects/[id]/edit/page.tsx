import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Edit3 } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { ProjectForm } from '@/components/projects/project-form'
import type { Project } from '@/types/database.types'

interface EditProjectPageProps {
  params: Promise<{ id: string }>
}

export default async function EditProjectPage({
  params,
}: EditProjectPageProps) {
  const { user } = await requireRole('student')
  const { id } = await params
  const supabase = await createClient()

  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single<Project>()

  if (!project) {
    notFound()
  }

  if (project.owner_id !== user.id) {
    redirect(`/dashboard/projects/${project.id}`)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href={`/dashboard/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23a455] hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Detail Project
        </Link>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <Edit3 className="h-6 w-6 text-[#23a455]" />
          Edit Informasi Project
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Perbarui rincian project Anda. Identitas pemilik dan keputusan verifikasi guru dikunci oleh sistem.
        </p>
      </div>

      <ProjectForm
        mode="edit"
        existingProject={project}
        cancelHref={`/dashboard/projects/${project.id}`}
      />
    </div>
  )
}
