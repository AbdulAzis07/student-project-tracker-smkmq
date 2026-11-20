'use client'

import { useActionState, useState } from 'react'
import {
  reviewProjectSubmissionAction,
  type ReviewActionState,
} from '@/lib/actions/reviews'
import type { ProjectApprovalStatus } from '@/types/database.types'
import {
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  XCircle,
  ShieldCheck,
  Users,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

interface ProjectApprovalPanelProps {
  projectId: string
  approvalStatus: ProjectApprovalStatus
  isGroup: boolean
  totalInvitedMembers: number
  acceptedInvitedMembers: number
  declinedInvitedMembers: number
}

const initialState: ReviewActionState = {}

export function ProjectApprovalPanel({
  projectId,
  approvalStatus,
  isGroup,
  totalInvitedMembers,
  acceptedInvitedMembers,
  declinedInvitedMembers,
}: ProjectApprovalPanelProps) {
  const [state, formAction, isPending] = useActionState(
    reviewProjectSubmissionAction,
    initialState
  )
  // Jika project sudah disetujui, lipat form secara default agar fokus guru ke verifikasi laporan progres
  const [isExpanded, setIsExpanded] = useState(approvalStatus !== 'approved')
  // Tidak ada pilihan default otomatis agar tidak ada keputusan tidak sengaja
  const [decision, setDecision] = useState<
    '' | 'approved' | 'revision_requested' | 'rejected'
  >('')

  const allGroupMembersAccepted =
    !isGroup ||
    (totalInvitedMembers >= 1 &&
      acceptedInvitedMembers === totalInvitedMembers)

  const canApprove = allGroupMembersAccepted

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
      {/* Header Panel */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#eaf8ef] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-[#23a455]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-snug">
              Status Pengajuan Project
            </h3>
            <p className="text-[11px] text-slate-500">
              {approvalStatus === 'approved'
                ? 'Project sudah aktif dan disetujui'
                : 'Keputusan Persetujuan Pengajuan'}
            </p>
          </div>
        </div>

        {approvalStatus === 'approved' && (
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#23a455] hover:text-[#23a455] transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                Tutup
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Ubah Status
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Ringkasan saat sudah disetujui dan form dilipat */}
      {approvalStatus === 'approved' && !isExpanded && (
        <div className="rounded-xl bg-[#eaf8ef]/80 border border-[#23a455]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#145e30]">
          <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Pengajuan project ini telah <strong>Disetujui (Aktif)</strong>. Untuk memverifikasi laporan siswa, gunakan panel verifikasi pada masing-masing laporan di <strong>Timeline Laporan Progres</strong>.
          </p>
        </div>
      )}

      {/* Ringkasan Konfirmasi Kelompok jika Project Kelompok */}
      {isGroup && isExpanded && (
        <div
          className={`rounded-xl border p-3 text-xs space-y-1 ${
            allGroupMembersAccepted
              ? 'bg-[#eaf8ef]/70 border-[#23a455]/30 text-[#145e30]'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Status Kelompok
            </span>
            <span className="font-mono">
              {acceptedInvitedMembers}/{totalInvitedMembers} Setuju
            </span>
          </div>
          {!allGroupMembersAccepted ? (
            <p className="text-[11px] leading-relaxed">
              {declinedInvitedMembers > 0
                ? `${declinedInvitedMembers} anggota menolak. Guru dapat meminta revisi.`
                : 'Menunggu semua anggota menerima undangan sebelum bisa disetujui.'}
            </p>
          ) : (
            <p className="text-[11px]">
              Semua anggota telah setuju. Siap diputuskan oleh Guru.
            </p>
          )}
        </div>
      )}

      {state.error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700 leading-relaxed">{state.error}</p>
        </div>
      )}

      {state.success && (
        <div className="rounded-xl bg-[#eaf8ef] border border-[#23a455]/30 p-3 flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0 mt-0.5" />
          <p className="text-xs font-semibold text-[#145e30]">
            {state.success}
          </p>
        </div>
      )}

      {isExpanded && (
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="project_id" value={projectId} />

          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Pilih Keputusan Pengajuan Project
            </span>

            <div className="flex flex-col gap-2">
              <label
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                  !canApprove
                    ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed opacity-60'
                    : decision === 'approved'
                      ? 'border-[#23a455] bg-[#eaf8ef] text-[#145e30] ring-1 ring-[#23a455] shadow-xs cursor-pointer'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value="approved"
                  disabled={!canApprove}
                  checked={decision === 'approved' && canApprove}
                  onChange={() => setDecision('approved')}
                  className="accent-[#23a455] h-4 w-4"
                />
                <CheckCircle2 className="h-4 w-4 text-[#23a455] shrink-0" />
                <div className="flex flex-col">
                  <span className="leading-tight">
                    {approvalStatus === 'approved'
                      ? 'Tetap Disetujui + Catatan Tambahan'
                      : 'Setujui Project'}
                  </span>
                  {!canApprove && (
                    <span className="text-[10px] text-slate-400 font-normal">
                      Menunggu persetujuan semua anggota
                    </span>
                  )}
                </div>
              </label>

              <label
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-semibold cursor-pointer transition-all ${
                  decision === 'revision_requested'
                    ? 'border-orange-500 bg-orange-50 text-orange-900 ring-1 ring-orange-500 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value="revision_requested"
                  checked={decision === 'revision_requested'}
                  onChange={() => setDecision('revision_requested')}
                  className="accent-orange-600 h-4 w-4"
                />
                <RotateCcw className="h-4 w-4 text-orange-600 shrink-0" />
                <span className="leading-tight">Minta Revisi Pengajuan</span>
              </label>

              <label
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-semibold cursor-pointer transition-all ${
                  decision === 'rejected'
                    ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-500 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value="rejected"
                  checked={decision === 'rejected'}
                  onChange={() => setDecision('rejected')}
                  className="accent-red-600 h-4 w-4"
                />
                <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                <span className="leading-tight">Tolak Pengajuan</span>
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="note"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Catatan Pemeriksaan Guru{' '}
              {(decision === 'revision_requested' ||
                decision === 'rejected') && (
                <span className="text-red-500">* (Wajib diisi)</span>
              )}
            </label>
            <textarea
              id="note"
              name="note"
              rows={3}
              required={
                decision === 'revision_requested' || decision === 'rejected'
              }
              placeholder={
                decision === 'approved'
                  ? 'Catatan tambahan untuk siswa (opsional)...'
                  : 'Jelaskan bagian yang perlu diperbaiki atau alasan penolakan...'
              }
              className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#23a455] focus:outline-none focus:ring-2 focus:ring-[#23a455]/20 leading-relaxed"
            />
          </div>

          <button
            type="submit"
            disabled={
              isPending || !decision || (decision === 'approved' && !canApprove)
            }
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              decision === 'revision_requested'
                ? 'bg-orange-600 hover:bg-orange-700'
                : decision === 'rejected'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#23a455] hover:bg-[#1c8745]'
            }`}
          >
            {isPending
              ? 'Menyimpan Keputusan...'
              : !decision
                ? 'Pilih Keputusan Terlebih Dahulu'
                : decision === 'approved'
                  ? approvalStatus === 'approved'
                    ? 'Simpan Catatan Pengajuan Project'
                    : 'Setujui & Aktifkan Project'
                  : decision === 'revision_requested'
                    ? 'Kirim Permintaan Revisi Pengajuan'
                    : 'Tolak Pengajuan Project'}
          </button>
        </form>
      )}
    </div>
  )
}
