'use client'

import { useEffect, useId, useRef } from 'react'

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

interface DialogProps {
  /** Judul untuk pembaca layar; juga dipakai sebagai aria-labelledby bila tidak ada labelledBy. */
  label?: string
  /** id elemen judul yang sudah ada di dalam children. */
  labelledBy?: string
  onClose: () => void
  /** Cegah penutupan (mis. saat proses simpan berjalan). */
  disableClose?: boolean
  /** Lapisan z-index; lightbox di atas drawer memakai nilai lebih tinggi. */
  zIndex?: number
  /**
   * Elemen yang pertama kali difokuskan. 'first' = kontrol pertama di dalam
   * dialog; 'panel' = panel dialog itu sendiri. Elemen bertanda
   * `data-autofocus` selalu diutamakan (pakai untuk tombol "Batal" pada
   * konfirmasi aksi berisiko).
   */
  initialFocus?: 'first' | 'panel'
  /** Warna latar belakang overlay. */
  backdropClassName?: string
  /** Kelas untuk overlay (posisi dialog: tengah atau geser dari kanan). */
  overlayClassName?: string
  /** Kelas untuk panel dialog. */
  panelClassName?: string
  children: React.ReactNode
}

/**
 * Dialog aksesibel: role="dialog" + aria-modal, fokus awal, focus trap,
 * Escape untuk menutup, dan fokus dikembalikan ke pemicu saat ditutup.
 * Dialog bertingkat (drawer lalu lightbox) hanya merespons Escape pada
 * dialog paling atas.
 */
export function Dialog({
  label,
  labelledBy,
  onClose,
  disableClose = false,
  zIndex = 50,
  initialFocus = 'first',
  backdropClassName = 'bg-slate-950/60',
  overlayClassName = 'items-center justify-center p-4',
  panelClassName = '',
  children,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const disableRef = useRef(disableClose)
  const initialFocusRef = useRef(initialFocus)
  const autoId = useId()

  useEffect(() => {
    onCloseRef.current = onClose
    disableRef.current = disableClose
    initialFocusRef.current = initialFocus
  })

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const trigger = document.activeElement as HTMLElement | null

    const focusables = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      )
    // Fokus awal: [data-autofocus] > pilihan initialFocus > panel itu sendiri.
    const preferred = panel.querySelector<HTMLElement>('[data-autofocus]')
    const start =
      preferred ?? (initialFocusRef.current === 'panel' ? null : focusables()[0])
    ;(start ?? panel).focus()

    const isTopmost = () => {
      const all = document.querySelectorAll('[data-dialog-root]')
      return all[all.length - 1] === panel.parentElement
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isTopmost()) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (!disableRef.current) onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      if (trigger && document.contains(trigger)) trigger.focus()
    }
  }, [])

  return (
    <div
      data-dialog-root
      style={{ zIndex }}
      onClick={() => {
        if (!disableClose) onClose()
      }}
      className={`fixed inset-0 ${backdropClassName} backdrop-blur-xs flex ${overlayClassName}`}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        id={autoId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`focus:outline-none ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  )
}
