import type ExcelJS from 'exceljs';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  DEPARTMENT_GROUPS,
  normalizeDepartmentGroup,
} from '../constants/itReference';
import { getMediaDataUrl } from '../services/mediaService';
import type { AssetCategory, AssetCondition, ITAsset } from '../types/asset';

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, string>[];
}

export type AssetMappingKey =
  | 'assetCode'
  | 'deviceName'
  | 'brandModel'
  | 'serialNumber'
  | 'category'
  | 'location'
  | 'department'
  | 'assignedTo'
  | 'condition'
  | 'purchaseDate'
  | 'warrantyEnd'
  | 'specsNotes';

export type AssetColumnMapping = Record<AssetMappingKey, string>;

function parseCsvText(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '');
  const firstLine = cleanText.split(/\r?\n/)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) rows.push(row);
  }
  return rows;
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') return value.text;
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((r) => r.text).join('');
    }
    if ('result' in value && value.result !== undefined) {
      return String(value.result);
    }
  }
  return String(value).trim();
}

function findHeaderRowIndex(matrix: string[][]): number {
  const headerKeywords = [
    'kode barang',
    'kode aset',
    'nama barang',
    'nama perangkat',
    'merk',
    'spesifikasi',
    'kondisi',
    'lokasi aset',
    'tanggal perolehan',
  ];

  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(matrix.length, 15);

  for (let i = 0; i < maxScan; i++) {
    const row = matrix[i];
    const nonEmpty = row.filter((c) => c.trim() !== '');
    if (nonEmpty.length < 2) continue;

    const keywordHits = nonEmpty.reduce((acc, cell) => {
      const lower = cell.toLowerCase();
      return acc + (headerKeywords.some((kw) => lower.includes(kw)) ? 3 : 0);
    }, 0);

    const score = keywordHits + nonEmpty.length * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function isLikelyAssetRow(
  rowObj: Record<string, string>,
  headers: string[]
): boolean {
  const joined = Object.values(rowObj).join(' ').toLowerCase();
  if (
    !joined.trim() ||
    joined.includes('belum ditemukan') ||
    joined.includes('termin-') ||
    joined.includes('invoice') ||
    joined.includes('paket brankas')
  ) {
    return false;
  }

  const noCol = headers.find((h) => h.trim().toLowerCase() === 'no');
  const codeCol = headers.find((h) =>
    ['kode barang', 'kode aset', 'tag aset', 'kode inventaris'].some((k) =>
      h.toLowerCase().includes(k)
    )
  );
  const condCol = headers.find((h) => h.toLowerCase().includes('kondisi'));

  if (codeCol && !(rowObj[codeCol] || '').trim()) {
    return false;
  }

  if (noCol && condCol) {
    const noVal = (rowObj[noCol] || '').trim();
    const condVal = (rowObj[condCol] || '').trim();
    if (!noVal && !condVal) {
      return false;
    }
  }

  return true;
}

export async function parseAssetSpreadsheet(
  file: File
): Promise<ParsedSpreadsheet> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.csv') || file.type === 'text/csv') {
    const text = await file.text();
    const matrix = parseCsvText(text);
    if (matrix.length < 2) {
      throw new Error('File CSV harus memiliki baris header dan minimal 1 data.');
    }

    const headerIdx = findHeaderRowIndex(matrix);
    const rawHeaderRow = matrix[headerIdx];
    const headers = rawHeaderRow.map((h, i) => h.trim() || `Kolom ${i + 1}`);

    const rows = matrix
      .slice(headerIdx + 1)
      .map((r) => {
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = (r[idx] ?? '').trim();
        });
        return obj;
      })
      .filter((obj) => isLikelyAssetRow(obj, headers));

    if (rows.length === 0) {
      throw new Error('Tidak ditemukan baris data aset yang valid pada file CSV.');
    }

    return { headers, rows };
  }

  if (lower.endsWith('.xlsx')) {
    const { default: ExcelJS } = await import('exceljs');
    const buffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new Error('File Excel tidak memiliki worksheet.');
    }

    const matrix: string[][] = [];
    for (let r = 1; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const rowArr: string[] = [];
      for (let c = 1; c <= sheet.columnCount; c++) {
        rowArr.push(cellToString(row.getCell(c).value));
      }
      if (rowArr.some((v) => v !== '')) {
        matrix.push(rowArr);
      }
    }

    if (matrix.length < 2) {
      throw new Error('File Excel harus memiliki baris header dan minimal 1 data.');
    }

    const headerIdx = findHeaderRowIndex(matrix);
    const headers = matrix[headerIdx].map((h, i) => h.trim() || `Kolom ${i + 1}`);

    const rows = matrix
      .slice(headerIdx + 1)
      .map((r) => {
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = (r[idx] ?? '').trim();
        });
        return obj;
      })
      .filter((obj) => isLikelyAssetRow(obj, headers));

    if (rows.length === 0) {
      throw new Error('Tidak ada baris data aset yang valid pada file Excel.');
    }

    return { headers, rows };
  }

  throw new Error(
    'Format file tidak didukung. Gunakan file .csv atau .xlsx dari Google Form / Google Sheets.'
  );
}

export function guessAssetColumnMapping(
  headers: string[]
): AssetColumnMapping {
  const findMatch = (keywords: string[]): string => {
    for (const kw of keywords) {
      const hit = headers.find((h) => h.toLowerCase().includes(kw));
      if (hit) return hit;
    }
    return '';
  };

  return {
    assetCode: findMatch([
      'kode barang',
      'kode aset',
      'tag aset',
      'kode inventaris',
      'no inventaris',
      'asset code',
      'asset tag',
      'kode',
      'id aset',
    ]),
    deviceName: findMatch([
      'nama perangkat',
      'nama barang',
      'nama aset',
      'device',
      'perangkat',
      'barang',
      'jenis aset',
    ]),
    brandModel: findMatch(['merk', 'brand', 'model', 'tipe', 'type']),
    serialNumber: findMatch(['serial', 's/n', 'sn']),
    category: findMatch(['kategori', 'category']),
    location: findMatch(['lokasi aset', 'lokasi', 'ruang', 'ruangan', 'lantai', 'location']),
    department: findMatch([
      'unit pj',
      'bagian',
      'departemen',
      'divisi',
      'unit',
      'department',
    ]),
    assignedTo: findMatch([
      'pic',
      'pengguna',
      'pemegang',
      'user',
      'penanggung jawab',
    ]),
    condition: findMatch(['kondisi', 'status', 'keadaan', 'condition']),
    purchaseDate: findMatch([
      'tanggal perolehan',
      'tgl perolehan',
      'pengadaan',
      'pembelian',
      'tahun',
      'tanggal beli',
      'purchase',
    ]),
    warrantyEnd: findMatch(['garansi', 'warranty']),
    specsNotes: findMatch([
      'spesifikasi',
      'spek',
      'catatan',
      'keterangan',
      'notes',
    ]),
  };
}

export function normalizeImportedCategory(raw: string): AssetCategory {
  const v = (raw || '').toLowerCase();
  if (v.includes('av') || v.includes('kelas') || v.includes('proyektor') || v.includes('mic') || v.includes('tv')) {
    return 'Classroom & AV';
  }
  if (v.includes('net') || v.includes('wifi') || v.includes('wi-fi') || v.includes('jaringan') || v.includes('switch') || v.includes('router') || v.includes('ap')) {
    return 'Network & Wi-Fi';
  }
  if (v.includes('print') || v.includes('scan')) {
    return 'Printer & Scanner';
  }
  if (v.includes('server') || v.includes('ups') || v.includes('rack')) {
    return 'Server & UPS';
  }
  if (
    v.includes('pc') ||
    v.includes('komputer') ||
    v.includes('laptop') ||
    v.includes('lap top') ||
    v.includes('notebook') ||
    v.includes('note book') ||
    v.includes('dekstop') ||
    v.includes('desktop') ||
    v.includes('ipad') ||
    v.includes('tablet') ||
    v.includes('macbook') ||
    v.includes('imac') ||
    v.includes('thinkpad') ||
    v.includes('ideapad') ||
    v.includes('zenbook') ||
    v.includes('vivobook') ||
    v.includes('inspiron') ||
    v.includes('elitebook') ||
    v.includes('probook') ||
    v.includes('vostro') ||
    v.includes('legion') ||
    v.includes('nitro') ||
    v.includes('aspire') ||
    v.includes('swift') ||
    v.includes('mybook') ||
    v.includes('pongo') ||
    v.includes('ideacentre') ||
    v.includes('hp ') ||
    v.includes('dell') ||
    v.includes('lenovo') ||
    v.includes('asus') ||
    v.includes('acer') ||
    v.includes('axio') ||
    v.includes('toshiba')
  ) {
    return 'Komputer & Laptop';
  }
  const exact = ASSET_CATEGORIES.find((c) => c.toLowerCase() === v);
  return exact ?? 'Periferal Lainnya';
}

export function normalizeImportedCondition(raw: string): AssetCondition {
  const v = (raw || '').toLowerCase();
  if (v.includes('rusak') || v.includes('broken')) return 'Rusak';
  if (v.includes('rawat') || v.includes('kurang') || v.includes('sedang')) {
    return 'Perlu Perawatan';
  }
  if (v.includes('vendor') || v.includes('servis') || v.includes('service')) {
    return 'Servis Vendor';
  }
  if (v.includes('retire') || v.includes('afkel') || v.includes('hapus')) {
    return 'Retired';
  }
  const exact = ASSET_CONDITIONS.find((c) => c.toLowerCase() === v);
  return exact ?? 'Baik';
}

const UGM_BLUE_HEX = 'FF004266';
const UGM_GOLD_HEX = 'FFFFD100';
const UGM_BLACK_HEX = 'FF000000';
const HEADER_LIGHT_BG = 'FFEBF3F7';
const ZEBRA_BG = 'FFF8FAFC';
const BORDER_COLOR = 'FFD1D5DB';

function applyThinBorders(cell: ExcelJS.Cell) {
  cell.border = {
    top: { style: 'thin', color: { argb: BORDER_COLOR } },
    left: { style: 'thin', color: { argb: BORDER_COLOR } },
    bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
    right: { style: 'thin', color: { argb: BORDER_COLOR } },
  };
}

export async function exportAssetsToExcel(
  assets: ITAsset[],
  staffName: string,
  staffEmail: string
): Promise<void> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = staffName || 'IT Support MBA UGM Jakarta';
  workbook.created = new Date();

  const generatedAt = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());

  // SHEET 1: RINGKASAN ASET
  const summarySheet = workbook.addWorksheet('Ringkasan Aset IT');
  summarySheet.mergeCells('A1:D1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'INVENTARIS DATA ASET IT — MBA UGM KAMPUS JAKARTA';
  titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_BLUE_HEX },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(1).height = 28;

  summarySheet.mergeCells('A2:D2');
  summarySheet.getCell('A2').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_GOLD_HEX },
  };
  summarySheet.getRow(2).height = 4;

  summarySheet.getCell('A4').value = 'Petugas IT Support';
  summarySheet.getCell('B4').value = `${staffName} (${staffEmail})`;
  summarySheet.getCell('A5').value = 'Tanggal Cetak';
  summarySheet.getCell('B5').value = generatedAt;
  summarySheet.getCell('A6').value = 'Total Aset Tercatat';
  summarySheet.getCell('B6').value = assets.length;

  summarySheet.getCell('A8').value = 'REKAP PER KONDISI ASET';
  summarySheet.getCell('A8').font = { bold: true, color: { argb: UGM_BLUE_HEX } };
  const cHead = summarySheet.getRow(9);
  ['Kondisi', 'Jumlah Aset', 'Persentase'].forEach((h, i) => {
    const cell = cHead.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: UGM_BLUE_HEX },
    };
    applyThinBorders(cell);
  });

  ASSET_CONDITIONS.forEach((cond, idx) => {
    const count = assets.filter((a) => a.condition === cond).length;
    const pct =
      assets.length > 0 ? `${Math.round((count / assets.length) * 100)}%` : '0%';
    const r = summarySheet.getRow(10 + idx);
    [cond, count, pct].forEach((val, ci) => {
      const cell = r.getCell(ci + 1);
      cell.value = val;
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(cell);
    });
  });

  const deptStart = 17;
  summarySheet.getCell(`A${deptStart}`).value = 'REKAP PER BAGIAN / DEPARTEMEN';
  summarySheet.getCell(`A${deptStart}`).font = {
    bold: true,
    color: { argb: UGM_BLUE_HEX },
  };
  const dHead = summarySheet.getRow(deptStart + 1);
  ['Bagian / Departemen', 'Jumlah Aset', 'Baik', 'Perlu Perhatian/Rusak'].forEach(
    (h, i) => {
      const cell = dHead.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: UGM_BLUE_HEX },
      };
      applyThinBorders(cell);
    }
  );

  const deptNames = DEPARTMENT_GROUPS.map((g) => g.name);
  deptNames.forEach((dept, idx) => {
    const list = assets.filter(
      (a) => normalizeDepartmentGroup(a.department) === dept
    );
    const ok = list.filter((a) => a.condition === 'Baik').length;
    const issue = list.filter((a) => a.condition !== 'Baik').length;
    const r = summarySheet.getRow(deptStart + 2 + idx);
    [dept, list.length, ok, issue].forEach((val, ci) => {
      const cell = r.getCell(ci + 1);
      cell.value = val;
      applyThinBorders(cell);
    });
  });

  summarySheet.columns = [
    { width: 36 },
    { width: 22 },
    { width: 22 },
    { width: 24 },
  ];

  // SHEET 2: DAFTAR INVENTARIS ASET
  const listSheet = workbook.addWorksheet('Daftar Inventaris Aset', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });
  listSheet.mergeCells('A1:N1');
  const lTitle = listSheet.getCell('A1');
  lTitle.value = 'DAFTAR INVENTARIS ASET IT — MBA UGM JAKARTA';
  lTitle.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  lTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_BLUE_HEX },
  };
  listSheet.getRow(1).height = 26;

  listSheet.mergeCells('A2:N2');
  listSheet.getCell('A2').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: UGM_GOLD_HEX },
  };
  listSheet.getRow(2).height = 4;

  const headers = [
    'No',
    'Kode / Tag Aset',
    'Nama Perangkat',
    'Merk / Model',
    'Serial Number',
    'Kategori',
    'Lokasi / Ruangan',
    'Bagian / Departemen',
    'PIC / Pengguna',
    'Kondisi',
    'Tgl/Tahun Pengadaan',
    'Akhir Garansi',
    'Spesifikasi & Catatan',
    'Foto Aset',
  ];

  const hRow = listSheet.getRow(3);
  hRow.height = 24;
  headers.forEach((h, i) => {
    const c = hRow.getCell(i + 1);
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

  assets.forEach((a, idx) => {
    const r = listSheet.getRow(4 + idx);
    const vals = [
      idx + 1,
      a.assetCode,
      a.deviceName,
      a.brandModel,
      a.serialNumber,
      a.category,
      a.location,
      a.department,
      a.assignedTo,
      a.condition,
      a.purchaseDate,
      a.warrantyEnd,
      a.specsNotes,
      a.photoId || a.photoThumb || a.assetPhoto ? 'Terlampir' : '-',
    ];
    vals.forEach((v, ci) => {
      const c = r.getCell(ci + 1);
      c.value = v || '-';
      c.alignment = {
        vertical: 'top',
        horizontal: ci === 0 ? 'center' : 'left',
        wrapText: true,
      };
      if (idx % 2 === 1) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
      applyThinBorders(c);
    });
  });

  listSheet.columns = [
    { width: 6 },
    { width: 18 },
    { width: 28 },
    { width: 24 },
    { width: 20 },
    { width: 20 },
    { width: 24 },
    { width: 26 },
    { width: 20 },
    { width: 16 },
    { width: 16 },
    { width: 15 },
    { width: 38 },
    { width: 14 },
  ];

  // SHEET 3: LAMPIRAN FOTO ASET (jika ada)
  const photoAssets = assets.filter((a) =>
    Boolean(a.photoId || a.assetPhoto || a.photoThumb)
  );
  if (photoAssets.length > 0) {
    const resolvedPhotos = await Promise.all(
      photoAssets.map(async (a) => {
        if (a.photoId) {
          const full = await getMediaDataUrl(a.photoId).catch(() => '');
          if (full) return full;
        }
        return a.assetPhoto || a.photoThumb || '';
      })
    );

    const photoSheet = workbook.addWorksheet('Lampiran Foto Aset');
    photoSheet.mergeCells('A1:E1');
    const pTitle = photoSheet.getCell('A1');
    pTitle.value = 'LAMPIRAN FOTO DATA ASET IT — MBA UGM JAKARTA';
    pTitle.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
    pTitle.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: UGM_BLUE_HEX },
    };
    photoSheet.getRow(1).height = 26;

    const phRow = photoSheet.getRow(3);
    ['Kode Aset', 'Nama Perangkat', 'Lokasi / Bagian', 'Kondisi', 'Foto Aset'].forEach(
      (h, i) => {
        const c = phRow.getCell(i + 1);
        c.value = h;
        c.font = { bold: true, color: { argb: UGM_BLACK_HEX } };
        c.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: UGM_GOLD_HEX },
        };
        applyThinBorders(c);
      }
    );

    photoAssets.forEach((a, idx) => {
      const rowNum = 4 + idx;
      const r = photoSheet.getRow(rowNum);
      r.height = 105;
      [
        a.assetCode,
        `${a.deviceName} (${a.brandModel || '-'})`,
        `${a.location || '-'} (${a.department || '-'})`,
        a.condition,
        '',
      ].forEach((val, ci) => {
        const c = r.getCell(ci + 1);
        c.value = val;
        c.alignment = { vertical: 'top', wrapText: true };
        applyThinBorders(c);
      });

      const match = (resolvedPhotos[idx] || '').match(
        /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i
      );
      if (match) {
        const ext = match[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
        const imageId = workbook.addImage({ base64: match[2], extension: ext });
        photoSheet.addImage(imageId, {
          tl: { col: 4.1, row: rowNum - 0.9 },
          ext: { width: 165, height: 120 },
        });
      }
    });

    photoSheet.columns = [
      { width: 18 },
      { width: 32 },
      { width: 30 },
      { width: 16 },
      { width: 28 },
    ];
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `Inventaris-Aset-IT-MBA-UGM-Jakarta-${today}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
