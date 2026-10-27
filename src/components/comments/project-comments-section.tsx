'use client'

import { useState, useTransition } from 'react'
import {
  createCommentAction,
  deleteCommentAction,
  type ProjectCommentItem,
} from '@/lib/actions/comments'
import {
  AlertCircle,
  MessageSquare,
  Send,
  Trash2,
  User,
  GraduationCap,
  Bookmark,
} from 'lucide-react'

interface ProjectCommentsSectionProps {
  projectId: string
  currentUserId: string
  currentUserRole: 'teacher' | 'student'
  comments: ProjectCommentItem[]
  progressOptions?: Array<{ id: string; title: string }>
}

export function ProjectCommentsSection({
  projectId,
  currentUserId,
  currentUserRole,
  comments,
  progressOptions = [],
}: ProjectCommentsSectionProps) {
  const [body, setBody] = useState('')
  const [selectedProgressId, setSelectedProgressId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (body.trim().length < 2) {
      setError('Komentar minimal 2 karakter.')
      return
    }

    const fd = new FormData()
    fd.set('project_id', projectId)
    fd.set('body', body.trim())
    if (selectedProgressId) {
      fd.set('progress_update_id', selectedProgressId)
    }

    startTransition(async () => {
      const res = await createCommentAction({}, fd)
      if (res.error) {
        setError(res.error)
      } else {
        setBody('')
        setSelectedProgressId('')
      }
    })
  }

  const handleDelete = (commentId: string) => {
    const fd = new FormData()
    fd.set('comment_id', commentId)
    fd.set('project_id', projectId)

    setDeletingId(commentId)
    startTransition(async () => {
      await deleteCommentAction(fd)
      setDeletingId(null)
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[#23a455]" />
            Diskusi & Komentar Project ({comments.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Ruang komunikasi dan catatan feedback antara Guru Pengelola dan siswa terkait perkembangan project.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Daftar Komentar */}
      {comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
          <MessageSquare className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            Belum Ada Komentar
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Gunakan form di bawah untuk memberikan catatan, pertanyaan, atau arahan terkait project ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((c) => {
            const isTeacher = c.author?.role === 'teacher'
            const isAuthor = c.author_id === currentUserId
            const canDelete = isAuthor || currentUserRole === 'teacher'
            const formattedDate = new Date(c.created_at).toLocaleString(
              'id-ID',
              {
                dateStyle: 'medium',
                timeStyle: 'short',
              }
            )

            return (
              <div
                key={c.id}
                className={`rounded-2xl border p-4.5 space-y-2.5 transition-colors ${
                  isTeacher
                    ? 'border-[#23a455]/30 bg-[#eaf8ef]/25'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs ${
                        isTeacher
                          ? 'bg-[#23a455] text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {isTeacher ? (
                        <GraduationCap className="h-4 w-4" />
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {c.author?.full_name ?? 'Pengguna'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isTeacher
                              ? 'bg-[#23a455] text-white'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isTeacher
                            ? 'Guru Pengelola'
                            : `${c.author?.class_name || '-'} · ${c.author?.major || '-'}`}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {formattedDate}
                      </span>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      disabled={deletingId === c.id}
                      onClick={() => handleDelete(c.id)}
                      title="Hapus komentar ini"
                      className="rounded-lg p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {c.progress_update && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#145e30] border border-[#23a455]/20 shadow-2xs">
                    <Bookmark className="h-3 w-3 text-[#23a455]" />
                    Terkait Laporan: {c.progress_update.title}
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed pl-1">
                  {c.body}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {/* Form Tambah Komentar */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
      >
        <span className="text-xs font-bold text-slate-800 block">
          Tuliskan Komentar / Catatan
        </span>

        {progressOptions.length > 0 && (
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Tautkan ke Laporan Progres Tertentu (Opsional):
            </label>
            <select
              value={selectedProgressId}
              onChange={(e) => setSelectedProgressId(e.target.value)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
            >
              <option value="">-- Komentar Umum Project --</option>
              {progressOptions.map((po, idx) => (
                <option key={po.id} value={po.id}>
                  Laporan #{progressOptions.length - idx}: {po.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <textarea
            rows={3}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              currentUserRole === 'teacher'
                ? 'Tuliskan arahan, feedback pengerjaan, atau catatan evaluasi untuk siswa...'
                : 'Tuliskan pertanyaan, tanggapan, atau perkembangan terkait project...'
            }
            className="block w-full rounded-xl border border-slate-300 bg-white p-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending || body.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#23a455] px-4 py-2 text-xs font-bold text-white hover:bg-[#1c8745] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
          >
            <Send className="h-3.5 w-3.5" />
            {isPending ? 'Mengirim...' : 'Kirim Komentar'}
          </button>
        </div>
      </form>
    </div>
  )
}
