import { NextRequest, NextResponse } from 'next/server'
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { getCurrentUserWithProfile, isGrade12Class } from '@/lib/auth/session'
import {
  formatDurationMinutes,
  PKL_EVIDENCE_BUCKET,
  PKL_REVIEW_STATUS_META,
} from '@/lib/constants/pkl'
import { fetchPklProfile } from '@/lib/queries/pkl'
import { createAdminClient } from '@/lib/supabase/server'
import { formatDateWIB } from '@/lib/utils/date'
import type {
  PklLogbook,
  PklLogbookEvidence,
  Profile,
} from '@/types/database.types'

function sanitizeFilename(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

function makeInfoRow(label: string, value: string): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 32, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
        children: [
          new Paragraph({
            children: [new TextRun({ text: label, bold: true, size: 20 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 68, type: WidthType.PERCENTAGE },
        children: [
          new Paragraph({
            children: [new TextRun({ text: value, size: 20 })],
          }),
        ],
      }),
    ],
  })
}

export async function GET(request: NextRequest) {
  const session = await getCurrentUserWithProfile()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { user, profile } = session
  const { searchParams } = request.nextUrl
  const requestedStudentId = searchParams.get('studentId')?.trim()
  const from = searchParams.get('from')?.trim() || undefined
  const to = searchParams.get('to')?.trim() || undefined
  const status = searchParams.get('status')?.trim() || 'all'

  let targetStudentId = user.id
  if (profile.role === 'teacher') {
    if (!requestedStudentId) {
      return NextResponse.json(
        { error: 'Parameter studentId wajib disertakan untuk Guru.' },
        { status: 400 }
      )
    }
    targetStudentId = requestedStudentId
  } else {
    if (!isGrade12Class(profile.class_name)) {
      return NextResponse.json(
        { error: 'Fitur Logbook PKL hanya tersedia untuk siswa Kelas XII.' },
        { status: 403 }
      )
    }
    if (requestedStudentId && requestedStudentId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  const adminSupabase = createAdminClient()

  const [{ data: studentProfile }, pklProfile] = await Promise.all([
    adminSupabase
      .from('profiles')
      .select('id, full_name, class_name, major')
      .eq('id', targetStudentId)
      .single<Pick<Profile, 'id' | 'full_name' | 'class_name' | 'major'>>(),
    fetchPklProfile(targetStudentId),
  ])

  if (!studentProfile) {
    return NextResponse.json(
      { error: 'Profil siswa tidak ditemukan.' },
      { status: 404 }
    )
  }

  let logQuery = adminSupabase
    .from('pkl_logbooks')
    .select('*')
    .eq('student_id', targetStudentId)
    .order('log_date', { ascending: true })
    .order('created_at', { ascending: true })

  if (from) logQuery = logQuery.gte('log_date', from)
  if (to) logQuery = logQuery.lte('log_date', to)
  if (status && status !== 'all') logQuery = logQuery.eq('review_status', status)

  const { data: logbooksData } = await logQuery.returns<PklLogbook[]>()
  const logbooks = logbooksData ?? []

  const logbookIds = logbooks.map((l) => l.id)
  const { data: evidenceRows } =
    logbookIds.length > 0
      ? await adminSupabase
          .from('pkl_logbook_evidence')
          .select('*')
          .in('logbook_id', logbookIds)
          .order('created_at', { ascending: true })
          .returns<PklLogbookEvidence[]>()
      : { data: [] as PklLogbookEvidence[] }

  const evidenceByLogbook = new Map<string, PklLogbookEvidence[]>()
  for (const ev of evidenceRows ?? []) {
    const list = evidenceByLogbook.get(ev.logbook_id) ?? []
    list.push(ev)
    evidenceByLogbook.set(ev.logbook_id, list)
  }

  const totalMinutes = logbooks.reduce((acc, l) => acc + l.duration_minutes, 0)
  const approvedCount = logbooks.filter((l) => l.review_status === 'approved').length

  const periodeText =
    pklProfile?.start_date || pklProfile?.end_date
      ? `${pklProfile.start_date ? formatDateWIB(pklProfile.start_date) : '-'} s.d. ${pklProfile.end_date ? formatDateWIB(pklProfile.end_date) : '-'}`
      : from || to
        ? `${from ? formatDateWIB(from) : 'Awal'} s.d. ${to ? formatDateWIB(to) : 'Sekarang'}`
        : '-'

  const tableBorder = {
    top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
    insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
  }

  const identityTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorder,
    rows: [
      makeInfoRow('Nama Siswa', studentProfile.full_name),
      makeInfoRow(
        'Kelas / Jurusan',
        [studentProfile.class_name, studentProfile.major].filter(Boolean).join(' · ') || '-'
      ),
      makeInfoRow('Nama Perusahaan / DUDI', pklProfile?.company_name || '-'),
      makeInfoRow('Alamat DUDI', pklProfile?.company_address || '-'),
      makeInfoRow('Divisi / Bagian', pklProfile?.division || '-'),
      makeInfoRow('Pembimbing Lapangan', pklProfile?.field_supervisor || '-'),
      makeInfoRow('Periode PKL', periodeText),
      makeInfoRow(
        'Ringkasan Logbook',
        `${logbooks.length} hari tercatat (${approvedCount} terverifikasi) · Total durasi: ${formatDurationMinutes(totalMinutes)}`
      ),
    ],
  })

  const logHeaderRow = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        width: { size: 6, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: '23A455' },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'No', bold: true, color: 'FFFFFF', size: 19 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 16, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: '23A455' },
        children: [
          new Paragraph({
            children: [new TextRun({ text: 'Tanggal', bold: true, color: 'FFFFFF', size: 19 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 14, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: '23A455' },
        children: [
          new Paragraph({
            children: [new TextRun({ text: 'Durasi', bold: true, color: 'FFFFFF', size: 19 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 48, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: '23A455' },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: 'Kegiatan & Deskripsi Pelaporan',
                bold: true,
                color: 'FFFFFF',
                size: 19,
              }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 16, type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, fill: '23A455' },
        children: [
          new Paragraph({
            children: [new TextRun({ text: 'Status', bold: true, color: 'FFFFFF', size: 19 })],
          }),
        ],
      }),
    ],
  })

  const logRows: TableRow[] =
    logbooks.length > 0
      ? logbooks.map((log, idx) => {
          const descParagraphs = log.description
            .split(/\r?\n/)
            .filter((line) => line.trim().length > 0)
            .map(
              (line) =>
                new Paragraph({
                  spacing: { before: 40, after: 40 },
                  children: [new TextRun({ text: line, size: 19 })],
                })
            )

          return new TableRow({
            children: [
              new TableCell({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: String(idx + 1), size: 19 })],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: formatDateWIB(log.log_date), size: 19 }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: formatDurationMinutes(log.duration_minutes),
                        size: 19,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    spacing: { after: 60 },
                    children: [
                      new TextRun({ text: log.title, bold: true, size: 20 }),
                    ],
                  }),
                  ...descParagraphs,
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: PKL_REVIEW_STATUS_META[log.review_status].label,
                        size: 18,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        })
      : [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 5,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: 'Belum ada data logbook pada rentang yang dipilih.',
                        italics: true,
                        size: 19,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ]

  const logTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorder,
    rows: [logHeaderRow, ...logRows],
  })

  // Lampiran Dokumentasi
  const attachmentParagraphs: Paragraph[] = []
  for (const log of logbooks) {
    const evList = evidenceByLogbook.get(log.id) ?? []
    if (evList.length === 0) continue

    attachmentParagraphs.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 240, after: 100 },
        children: [
          new TextRun({
            text: `${formatDateWIB(log.log_date)} — ${log.title}`,
            bold: true,
          }),
        ],
      })
    )

    for (const ev of evList) {
      if (ev.mime_type === 'image/jpeg' || ev.mime_type === 'image/png') {
        const { data: fileBlob } = await adminSupabase.storage
          .from(PKL_EVIDENCE_BUCKET)
          .download(ev.storage_path)

        if (fileBlob) {
          const arrayBuffer = await fileBlob.arrayBuffer()
          const imgType = ev.mime_type === 'image/png' ? 'png' : 'jpg'
          attachmentParagraphs.push(
            new Paragraph({
              spacing: { before: 80, after: 60 },
              children: [
                new ImageRun({
                  type: imgType,
                  data: new Uint8Array(arrayBuffer),
                  transformation: {
                    width: 420,
                    height: 260,
                  },
                }),
              ],
            })
          )
        }
      } else {
        attachmentParagraphs.push(
          new Paragraph({
            spacing: { before: 60, after: 40 },
            children: [
              new TextRun({
                text: `[Foto dokumentasi format ${ev.mime_type} tersimpan di arsip sistem]`,
                italics: true,
                size: 18,
              }),
            ],
          })
        )
      }

      if (ev.caption) {
        attachmentParagraphs.push(
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: `Keterangan: ${ev.caption}`,
                italics: true,
                size: 19,
                color: '475569',
              }),
            ],
          })
        )
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'LAPORAN LOGBOOK HARIAN PRAKTIK KERJA LAPANGAN (PKL)',
                bold: true,
                size: 28,
                color: '145E30',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [
              new TextRun({
                text: 'SMK Madinatul Quran',
                bold: true,
                size: 22,
                color: '475569',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 120, after: 120 },
            children: [new TextRun({ text: 'A. Identitas Siswa & Tempat PKL', bold: true })],
          }),
          identityTable,
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 280, after: 120 },
            children: [new TextRun({ text: 'B. Rekapitulasi Logbook Kegiatan Harian', bold: true })],
          }),
          logTable,
          ...(attachmentParagraphs.length > 0
            ? [
                new Paragraph({
                  heading: HeadingLevel.HEADING_2,
                  spacing: { before: 320, after: 120 },
                  children: [
                    new TextRun({
                      text: 'C. Lampiran Dokumentasi Kegiatan',
                      bold: true,
                    }),
                  ],
                }),
                ...attachmentParagraphs,
              ]
            : []),
        ],
      },
    ],
  })

  const buffer = await Packer.toBuffer(doc)
  const safeName = sanitizeFilename(studentProfile.full_name) || 'Siswa'
  const filename = `Logbook-PKL-${safeName}.docx`

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
