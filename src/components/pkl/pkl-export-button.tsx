'use client'

import { useState } from 'react'
import { FileDown } from 'lucide-react'

interface PklExportButtonProps {
  studentId?: string
  from?: string
  to?: string
  status?: string
  label?: string
  className?: string
}

export function PklExportButton({
  studentId,
  from,
  to,
  status = 'all',
  label = 'Export Word (.docx)',
  className,
}: PklExportButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleExport = async () => {
    setIsDownloading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (studentId) params.set('studentId', studentId)
      if (from) params.set('from', from)
      if (to) params.set('to', to)
      if (status && status !== 'all') params.set('status', status)

      const res = await fetch(`/api/pkl/export-docx?${params.toString()}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || 'Gagal mengunduh dokumen Word.')
      }

      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') ?? ''
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match?.[1] ?? 'Logbook-PKL.docx'

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal export dokumen.')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={handleExport}
        disabled={isDownloading}
        className={
          className ??
          'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-[#23a455] hover:text-[#23a455] disabled:opacity-60 transition-colors cursor-pointer'
        }
      >
        <FileDown className="h-4 w-4" />
        <span>{isDownloading ? 'Menyiapkan .docx...' : label}</span>
      </button>
      {error && <span className="mt-1 text-[11px] text-red-600">{error}</span>}
    </div>
  )
}
