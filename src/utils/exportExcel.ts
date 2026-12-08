import ExcelJS from 'exceljs';
import type { ITTask } from '../types/task';
import type { MonthlyAISummary } from '../services/aiService';
import { getMediaDataUrl } from '../services/mediaService';
import {
  ACTIVITY_TYPES,
  DEPARTMENT_GROUPS,
  OTHER_REQUESTER_UNITS,
  TECHNICAL_CATEGORIES,
  normalizeDepartmentGroup,
} from '../constants/itReference';

const UGM_BLUE_HEX = 'FF004266';
const UGM_GOLD_HEX = 'FFFFD100';
const UGM_BLACK_HEX = 'FF000000';
const HEADER_LIGHT_BG = 'FFEBF3F7';
const ZEBRA_BG = 'FFF8FAFC';
const BORDER_COLOR = 'FFD1D5DB';

function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'ALL') return 'Semua Periode';
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, 1));
}

function applyThinBorders(cell: ExcelJS.Cell) {
  cell.border = {
    top: { style: 'thin', color: { argb: BORDER_COLOR } },
    left: { style: 'thin', color: { argb: BORDER_COLOR } },
    bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
    right: { style: 'thin', color: { argb: BORDER_COLOR } },
  };
}

export async function exportMonthlyReportToExcel(
  tasks: ITTask[],
  monthKey: string,
  staffName: string,
  staffEmail: string,
  aiSummary?: MonthlyAISummary | null
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = staffName || 'IT Support MBA UGM Jakarta';
  workbook.created = new Date();

  const periodLabel = formatMonthLabel(monthKey);
  const generatedAt = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());

  // =========================================================
  // SHEET 1: RINGKASAN BULANAN
  // =========================================================
  const summarySheet = workbook.addWorksheet('Ringkasan Bulanan', {
    views: [{ showGridLines: true }],
  });

  summarySheet.mergeCells('A1:E1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'LAPORAN BULANAN KEGIATAN IT SUPPORT — MBA UGM JAKARTA';
  titleCell.font = {
    name: 'Calibri',
    size: 14,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_BLUE_HEX },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(1).height = 30;

  // Gold accent bar
  summarySheet.mergeCells('A2:E2');
  summarySheet.getCell('A2').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_GOLD_HEX },
  };
  summarySheet.getRow(2).height = 5;

  const metaRows: [string, string][] = [
    ['Unit Kerja', 'Master of Business Administration (MBA) FEB UGM — Kampus Jakarta'],
    ['Periode Laporan', periodLabel],
    ['Petugas IT Support', `${staffName || 'IT Support'} (${staffEmail})`],
    ['Tanggal Cetak', generatedAt],
  ];

  metaRows.forEach(([label, val], idx) => {
    const r = summarySheet.getRow(4 + idx);
    r.getCell(1).value = label;
    r.getCell(1).font = { bold: true, color: { argb: UGM_BLACK_HEX } };
    r.getCell(2).value = val;
    summarySheet.mergeCells(`B${4 + idx}:E${4 + idx}`);
  });

  // KPI Section
  const totalTasks = tasks.length;
  const resolvedCount = tasks.filter(
    (t) => t.status === 'Resolved' || t.status === 'Closed'
  ).length;
  const openCount = tasks.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;
  const pendingCount = tasks.filter((t) => t.status === 'Pending').length;
  const totalMinutes = tasks.reduce((sum, t) => sum + (t.durationMinutes || 0), 0);
  const avgMinutes = totalTasks > 0 ? Math.round(totalMinutes / totalTasks) : 0;
  const completionRate =
    totalTasks > 0 ? `${Math.round((resolvedCount / totalTasks) * 100)}%` : '0%';

  summarySheet.getCell('A9').value = 'RINGKASAN INDIKATOR KINERJA (KPI)';
  summarySheet.getCell('A9').font = {
    bold: true,
    size: 11,
    color: { argb: UGM_BLUE_HEX },
  };

  const kpiHeaders = ['Indikator', 'Nilai', 'Keterangan'];
  const kpiHeaderRow = summarySheet.getRow(10);
  kpiHeaders.forEach((h, i) => {
    const c = kpiHeaderRow.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: UGM_BLUE_HEX },
    };
    applyThinBorders(c);
  });

  const kpiData: [string, string | number, string][] = [
    ['Total Pekerjaan / Tiket', totalTasks, 'Seluruh tugas tercatat pada periode'],
    ['Selesai (Resolved & Closed)', resolvedCount, `Tingkat penyelesaian ${completionRate}`],
    ['Aktif (Open / In Progress)', openCount, 'Sedang dikerjakan atau menunggu antrean'],
    ['Pending / Menunggu Pihak Lain', pendingCount, 'Menunggu vendor, sparepart, atau konfirmasi user'],
    [
      'Total Durasi Kerja Tercatat',
      `${(totalMinutes / 60).toFixed(1)} jam (${totalMinutes} menit)`,
      'Akumulasi waktu penanganan',
    ],
    ['Rata-rata Waktu Penanganan', `${avgMinutes} menit / tugas`, 'Mean Time to Resolution (MTTR)'],
  ];

  kpiData.forEach((rowVals, idx) => {
    const r = summarySheet.getRow(11 + idx);
    rowVals.forEach((v, ci) => {
      const c = r.getCell(ci + 1);
      c.value = v;
      if (idx % 2 === 1) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(c);
    });
  });

  // Category Breakdown
  const catStartRow = 19;
  summarySheet.getCell(`A${catStartRow}`).value = 'REKAP PER KATEGORI TEKNIS';
  summarySheet.getCell(`A${catStartRow}`).font = {
    bold: true,
    size: 11,
    color: { argb: UGM_BLUE_HEX },
  };

  const catHeaderRow = summarySheet.getRow(catStartRow + 1);
  ['Kategori Teknis', 'Jumlah Tugas', 'Selesai', 'Total Durasi (Menit)'].forEach(
    (h, i) => {
      const c = catHeaderRow.getCell(i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: UGM_BLUE_HEX },
      };
      applyThinBorders(c);
    }
  );

  TECHNICAL_CATEGORIES.forEach((cat, idx) => {
    const items = tasks.filter((t) => t.category === cat);
    const done = items.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    ).length;
    const mins = items.reduce((s, t) => s + (t.durationMinutes || 0), 0);
    const r = summarySheet.getRow(catStartRow + 2 + idx);
    [cat, items.length, done, mins].forEach((val, ci) => {
      const c = r.getCell(ci + 1);
      c.value = val;
      if (idx % 2 === 1) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(c);
    });
  });

  // Activity Type Breakdown
  const actStartRow = catStartRow + TECHNICAL_CATEGORIES.length + 4;
  summarySheet.getCell(`A${actStartRow}`).value = 'REKAP PER JENIS AKTIVITAS (ITSM)';
  summarySheet.getCell(`A${actStartRow}`).font = {
    bold: true,
    size: 11,
    color: { argb: UGM_BLUE_HEX },
  };

  const actHeaderRow = summarySheet.getRow(actStartRow + 1);
  ['Jenis Aktivitas', 'Jumlah Tugas', 'Persentase', 'Total Durasi (Menit)'].forEach(
    (h, i) => {
      const c = actHeaderRow.getCell(i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: UGM_BLUE_HEX },
      };
      applyThinBorders(c);
    }
  );

  ACTIVITY_TYPES.forEach((act, idx) => {
    const items = tasks.filter((t) => t.activityType === act.value);
    const pct =
      totalTasks > 0 ? `${Math.round((items.length / totalTasks) * 100)}%` : '0%';
    const mins = items.reduce((s, t) => s + (t.durationMinutes || 0), 0);
    const r = summarySheet.getRow(actStartRow + 2 + idx);
    [act.label, items.length, pct, mins].forEach((val, ci) => {
      const c = r.getCell(ci + 1);
      c.value = val;
      if (idx % 2 === 1) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(c);
    });
  });

  // Department / Bagian Breakdown
  const deptStartRow = actStartRow + ACTIVITY_TYPES.length + 4;
  summarySheet.getCell(`A${deptStartRow}`).value =
    'REKAP PER BAGIAN / DEPARTEMEN (MBA UGM JAKARTA)';
  summarySheet.getCell(`A${deptStartRow}`).font = {
    bold: true,
    size: 11,
    color: { argb: UGM_BLUE_HEX },
  };

  const deptHeaderRow = summarySheet.getRow(deptStartRow + 1);
  ['Bagian / Departemen', 'Jumlah Tugas', 'Selesai', 'Total Durasi (Menit)'].forEach(
    (h, i) => {
      const c = deptHeaderRow.getCell(i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: UGM_BLUE_HEX },
      };
      applyThinBorders(c);
    }
  );

  const deptList = [
    ...DEPARTMENT_GROUPS.map((g) => g.name),
    ...OTHER_REQUESTER_UNITS,
  ];
  const activeDeptRows = deptList.filter(
    (dept) =>
      DEPARTMENT_GROUPS.some((g) => g.name === dept) ||
      tasks.some((t) => normalizeDepartmentGroup(t.requesterUnit) === dept)
  );

  activeDeptRows.forEach((dept, idx) => {
    const items = tasks.filter(
      (t) => normalizeDepartmentGroup(t.requesterUnit) === dept
    );
    const done = items.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    ).length;
    const mins = items.reduce((s, t) => s + (t.durationMinutes || 0), 0);
    const r = summarySheet.getRow(deptStartRow + 2 + idx);
    [dept, items.length, done, mins].forEach((val, ci) => {
      const c = r.getCell(ci + 1);
      c.value = val;
      if (idx % 2 === 1) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(c);
    });
  });

  if (aiSummary) {
    let cursorRow = deptStartRow + activeDeptRows.length + 4;
    summarySheet.getCell(`A${cursorRow}`).value =
      'RINGKASAN EKSEKUTIF & REKOMENDASI (AI)';
    summarySheet.getCell(`A${cursorRow}`).font = {
      bold: true,
      size: 11,
      color: { argb: UGM_BLUE_HEX },
    };
    cursorRow += 1;

    summarySheet.mergeCells(`A${cursorRow}:E${cursorRow}`);
    const execCell = summarySheet.getCell(`A${cursorRow}`);
    execCell.value = aiSummary.executiveSummary;
    execCell.alignment = { vertical: 'top', wrapText: true };
    execCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: HEADER_LIGHT_BG },
    };
    applyThinBorders(execCell);
    summarySheet.getRow(cursorRow).height = 70;
    cursorRow += 2;

    if (aiSummary.keyHighlights.length > 0) {
      summarySheet.getCell(`A${cursorRow}`).value = 'Sorotan Utama:';
      summarySheet.getCell(`A${cursorRow}`).font = { bold: true };
      cursorRow += 1;
      aiSummary.keyHighlights.forEach((h) => {
        summarySheet.mergeCells(`A${cursorRow}:E${cursorRow}`);
        summarySheet.getCell(`A${cursorRow}`).value = `• ${h}`;
        summarySheet.getCell(`A${cursorRow}`).alignment = { wrapText: true };
        cursorRow += 1;
      });
      cursorRow += 1;
    }

    if (aiSummary.recommendations.length > 0) {
      summarySheet.getCell(`A${cursorRow}`).value =
        'Rekomendasi Tindak Lanjut & Aset:';
      summarySheet.getCell(`A${cursorRow}`).font = { bold: true };
      cursorRow += 1;
      aiSummary.recommendations.forEach((rec) => {
        summarySheet.mergeCells(`A${cursorRow}:E${cursorRow}`);
        summarySheet.getCell(`A${cursorRow}`).value = `• ${rec}`;
        summarySheet.getCell(`A${cursorRow}`).alignment = { wrapText: true };
        cursorRow += 1;
      });
    }
  }

  summarySheet.columns = [
    { width: 34 },
    { width: 24 },
    { width: 34 },
    { width: 22 },
    { width: 20 },
  ];

  // =========================================================
  // SHEET 2: LOG DETAIL PEKERJAAN
  // =========================================================
  const detailSheet = workbook.addWorksheet('Log Detail Pekerjaan', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  detailSheet.mergeCells('A1:S1');
  const dTitle = detailSheet.getCell('A1');
  dTitle.value = `LOG DETAIL PEKERJAAN IT SUPPORT MBA UGM JAKARTA — ${periodLabel.toUpperCase()}`;
  dTitle.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  dTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_BLUE_HEX },
  };
  dTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  detailSheet.getRow(1).height = 26;

  detailSheet.mergeCells('A2:S2');
  detailSheet.getCell('A2').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_GOLD_HEX },
  };
  detailSheet.getRow(2).height = 4;

  const detailHeaders = [
    'No',
    'ID Log',
    'Tanggal',
    'Jam Mulai',
    'Jam Selesai',
    'Durasi (Menit)',
    'Jenis Aktivitas',
    'Kategori Teknis',
    'Prioritas',
    'Status',
    'Judul Tugas',
    'Deskripsi Masalah',
    'Lokasi / Ruangan',
    'Pelapor',
    'Bagian / Departemen',
    'Tindakan / Solusi',
    'Akar Masalah',
    'Tag Aset / Catatan Vendor',
    'Foto Dokumentasi',
  ];

  const detailHeaderRow = detailSheet.getRow(3);
  detailHeaderRow.height = 24;
  detailHeaders.forEach((h, i) => {
    const c = detailHeaderRow.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, size: 10, color: { argb: UGM_BLACK_HEX } };
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: HEADER_LIGHT_BG },
    };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    applyThinBorders(c);
  });

  const sortedForReport = [...tasks].sort((a, b) => {
    if (a.taskDate !== b.taskDate) return a.taskDate.localeCompare(b.taskDate);
    return a.startTime.localeCompare(b.startTime);
  });

  sortedForReport.forEach((t, idx) => {
    const r = detailSheet.getRow(4 + idx);
    const assetAndVendor = [t.assetTag, t.vendorNotes].filter(Boolean).join(' | ');
    const vals = [
      idx + 1,
      t.ticketCode,
      t.taskDate,
      t.startTime,
      t.endTime,
      t.durationMinutes,
      t.activityType,
      t.category,
      t.priority,
      t.status,
      t.title,
      t.description,
      t.location,
      t.requesterName,
      t.requesterUnit,
      t.resolutionNotes,
      t.rootCause,
      assetAndVendor,
      t.photoId || t.photoThumb || t.completionPhoto
        ? 'Terlampir (Sheet Lampiran Foto)'
        : '-',
    ];

    vals.forEach((v, ci) => {
      const c = r.getCell(ci + 1);
      c.value = v || '-';
      c.alignment = {
        vertical: 'top',
        horizontal: ci === 0 || ci === 5 ? 'center' : 'left',
        wrapText: true,
      };
      if (idx % 2 === 1) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(c);
    });
  });

  detailSheet.columns = [
    { width: 6 },
    { width: 16 },
    { width: 13 },
    { width: 11 },
    { width: 11 },
    { width: 14 },
    { width: 22 },
    { width: 22 },
    { width: 12 },
    { width: 14 },
    { width: 32 },
    { width: 40 },
    { width: 24 },
    { width: 20 },
    { width: 20 },
    { width: 40 },
    { width: 28 },
    { width: 28 },
    { width: 28 },
  ];

  // =========================================================
  // SHEET 3: PEKERJAAN PENDING / CARRY-OVER
  // =========================================================
  const pendingTasks = sortedForReport.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress' || t.status === 'Pending'
  );
  const pendingSheet = workbook.addWorksheet('Tindak Lanjut & Pending');
  pendingSheet.mergeCells('A1:G1');
  const pTitle = pendingSheet.getCell('A1');
  pTitle.value = `DAFTAR PEKERJAAN BELUM SELESAI / TINDAK LANJUT — ${periodLabel.toUpperCase()}`;
  pTitle.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  pTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_BLUE_HEX },
  };
  pendingSheet.getRow(1).height = 26;

  const pHeaders = [
    'ID Log',
    'Tanggal',
    'Prioritas',
    'Status',
    'Judul Tugas',
    'Lokasi / Pelapor',
    'Catatan Vendor / Rencana Tindak Lanjut',
  ];
  const pHeaderRow = pendingSheet.getRow(3);
  pHeaders.forEach((h, i) => {
    const c = pHeaderRow.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: UGM_BLACK_HEX } };
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: UGM_GOLD_HEX },
    };
    applyThinBorders(c);
  });

  if (pendingTasks.length === 0) {
    pendingSheet.getCell('A4').value =
      'Seluruh tugas pada periode ini telah berstatus Resolved / Closed.';
  } else {
    pendingTasks.forEach((t, idx) => {
      const r = pendingSheet.getRow(4 + idx);
      const vals = [
        t.ticketCode,
        t.taskDate,
        t.priority,
        t.status,
        t.title,
        `${t.location} (${t.requesterName || '-'})`,
        t.vendorNotes || t.resolutionNotes || '-',
      ];
      vals.forEach((v, ci) => {
        const c = r.getCell(ci + 1);
        c.value = v;
        c.alignment = { vertical: 'top', wrapText: true };
        applyThinBorders(c);
      });
    });
  }

  pendingSheet.columns = [
    { width: 16 },
    { width: 13 },
    { width: 12 },
    { width: 14 },
    { width: 34 },
    { width: 28 },
    { width: 42 },
  ];

  // =========================================================
  // SHEET 4: LAMPIRAN FOTO TUGAS
  // =========================================================
  const photoTasks = sortedForReport.filter((t) =>
    Boolean(t.photoId || t.completionPhoto || t.photoThumb)
  );
  const photoSheet = workbook.addWorksheet('Lampiran Foto Tugas');
  photoSheet.mergeCells('A1:F1');
  const phTitle = photoSheet.getCell('A1');
  phTitle.value = `LAMPIRAN FOTO BUKTI SELESAI TUGAS — ${periodLabel.toUpperCase()}`;
  phTitle.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  phTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_BLUE_HEX },
  };
  photoSheet.getRow(1).height = 26;

  const phHeaders = [
    'ID Log',
    'Tanggal',
    'Judul Tugas',
    'Lokasi / Bagian',
    'Status',
    'Foto Dokumentasi',
  ];
  const phHeaderRow = photoSheet.getRow(3);
  phHeaders.forEach((h, i) => {
    const c = phHeaderRow.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: UGM_BLACK_HEX } };
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: UGM_GOLD_HEX },
    };
    applyThinBorders(c);
  });

  if (photoTasks.length === 0) {
    photoSheet.getCell('A4').value =
      'Belum ada foto bukti penyelesaian yang dilampirkan pada periode ini.';
  } else {
    const resolvedPhotos = await Promise.all(
      photoTasks.map(async (t) => {
        if (t.photoId) {
          const full = await getMediaDataUrl(t.photoId).catch(() => '');
          if (full) return full;
        }
        return t.completionPhoto || t.photoThumb || '';
      })
    );

    photoTasks.forEach((t, idx) => {
      const rowNum = 4 + idx;
      const r = photoSheet.getRow(rowNum);
      r.height = 105;
      const vals = [
        t.ticketCode,
        t.taskDate,
        t.title,
        `${t.location || '-'} (${t.requesterUnit || '-'})`,
        t.status,
        '',
      ];
      vals.forEach((v, ci) => {
        const c = r.getCell(ci + 1);
        c.value = v;
        c.alignment = { vertical: 'top', wrapText: true };
        applyThinBorders(c);
      });

      const dataUrl = resolvedPhotos[idx] || '';
      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
      if (match) {
        const rawExt = match[1].toLowerCase();
        const ext = rawExt === 'png' ? 'png' : 'jpeg';
        const imageId = workbook.addImage({
          base64: match[2],
          extension: ext,
        });
        photoSheet.addImage(imageId, {
          tl: { col: 5.1, row: rowNum - 0.9 },
          ext: { width: 165, height: 120 },
        });
      }
    });
  }

  photoSheet.columns = [
    { width: 16 },
    { width: 13 },
    { width: 32 },
    { width: 28 },
    { width: 14 },
    { width: 28 },
  ];

  // Trigger browser download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safePeriod = monthKey === 'ALL' ? 'Semua-Periode' : monthKey;
  a.href = url;
  a.download = `Laporan-IT-Support-MBA-UGM-Jakarta-${safePeriod}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
