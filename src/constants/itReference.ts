import type {
  ActivityType,
  TaskPriority,
  TaskPresetTemplate,
  TaskStatus,
  TechnicalCategory,
} from '../types/task';
import type { AssetCategory, AssetCondition } from '../types/asset';

export const ASSET_CATEGORIES: AssetCategory[] = [
  'Classroom & AV',
  'Network & Wi-Fi',
  'Komputer & Laptop',
  'Printer & Scanner',
  'Server & UPS',
  'Periferal Lainnya',
];

export const ASSET_CONDITIONS: AssetCondition[] = [
  'Baik',
  'Perlu Perawatan',
  'Rusak',
  'Servis Vendor',
  'Retired',
];

export const ACTIVITY_TYPES: {
  value: ActivityType;
  label: string;
  description: string;
}[] = [
  {
    value: 'Incident',
    label: 'Incident (Gangguan)',
    description: 'Perbaikan mendadak akibat gangguan layanan/perangkat.',
  },
  {
    value: 'Service Request',
    label: 'Service Request (Permintaan)',
    description: 'Permintaan instalasi, akses akun, peminjaman, atau setup.',
  },
  {
    value: 'Preventive Maintenance',
    label: 'Preventive Maintenance',
    description: 'Pengecekan rutin kelas, lab, jaringan, dan backup.',
  },
  {
    value: 'Change / Project',
    label: 'Change / Project',
    description: 'Upgrade hardware, migrasi sistem, atau instalasi baru.',
  },
  {
    value: 'Asset & Vendor',
    label: 'Asset & Vendor',
    description: 'Koordinasi servis vendor, garansi, dan inventaris aset.',
  },
];

export const TECHNICAL_CATEGORIES: TechnicalCategory[] = [
  'Classroom & AV',
  'Network & Wi-Fi',
  'Hardware & Workstation',
  'Software & Academic Apps',
  'Account & SSO',
  'Event & Seminar Support',
];

export const TASK_PRIORITIES: {
  value: TaskPriority;
  label: string;
  slaTarget: string;
}[] = [
  { value: 'Critical', label: 'P1 - Critical', slaTarget: 'Respon < 15 menit' },
  { value: 'High', label: 'P2 - High', slaTarget: 'Respon < 30 menit' },
  { value: 'Medium', label: 'P3 - Medium', slaTarget: 'Selesai hari yang sama' },
  { value: 'Low', label: 'P4 - Low', slaTarget: 'Terjadwal 1-3 hari kerja' },
];

export const TASK_STATUSES: TaskStatus[] = [
  'Open',
  'In Progress',
  'Pending',
  'Resolved',
  'Closed',
];

export const MBA_UGM_LOCATIONS: string[] = [
  'Ruang Kuliah Lantai 2',
  'Ruang Kuliah Lantai 3',
  'Ruang Kuliah Lantai 4',
  'Auditorium / Hall MBA',
  'Ruang Sidang / Ujian Tesis',
  'Ruang Rapat Pimpinan',
  'Ruang Dosen',
  'Ruang Staf / Administrasi',
  'Lab Komputer / Riset',
  'Perpustakaan / Lounge',
  'Server Room / Network Rack',
  'Remote / Online (Zoom / Teams)',
];

export interface DepartmentGroup {
  name: string;
  subUnits: string[];
}

export const DEPARTMENT_GROUPS: DepartmentGroup[] = [
  {
    name: 'Admisi / EDP / OIA',
    subUnits: ['Admisi', 'EDP', 'OIA'],
  },
  {
    name: 'Akademik, Kemahasiswaan & Alumni',
    subUnits: ['Akademik', 'Kemahasiswaan', 'Alumni'],
  },
  {
    name: 'Fasilitas, IT, Perpustakaan & Satpam',
    subUnits: ['Fasilitas', 'IT', 'Perpustakaan', 'Satpam'],
  },
  {
    name: 'Sekretariat, SDM & Keuangan',
    subUnits: ['Sekretariat', 'SDM', 'Keuangan'],
  },
];

export const OTHER_REQUESTER_UNITS: string[] = [
  'Dosen / Pengajar',
  'Mahasiswa MBA',
  'Pimpinan / Pengelola',
  'Eksternal / Tamu Seminar',
  'Proaktif IT Support',
];

export const REQUESTER_UNITS: string[] = [
  ...DEPARTMENT_GROUPS.map((g) => g.name),
  ...DEPARTMENT_GROUPS.flatMap((g) => g.subUnits),
  ...OTHER_REQUESTER_UNITS,
];

export function normalizeDepartmentGroup(unit: string): string {
  const trimmed = (unit || '').trim();
  if (!trimmed) return 'Lainnya';
  const lower = trimmed.toLowerCase();

  for (const group of DEPARTMENT_GROUPS) {
    if (
      group.name.toLowerCase() === lower ||
      group.subUnits.some((s) => s.toLowerCase() === lower)
    ) {
      return group.name;
    }
  }

  // Handle common abbreviations & UGM Jakarta unit variations
  if (lower.includes('admisi') || lower.includes('edp') || lower.includes('oia') || lower.includes('humas')) {
    return 'Admisi / EDP / OIA';
  }
  if (lower.includes('akademik') || lower.includes('kemahasiswaan') || lower.includes('alumni')) {
    return 'Akademik, Kemahasiswaan & Alumni';
  }
  if (
    lower.includes('fasilitas') ||
    lower === 'it' ||
    lower.includes('labkom') ||
    lower.includes('lab.com') ||
    lower.includes('perpustakaan') ||
    lower.includes('satpam')
  ) {
    return 'Fasilitas, IT, Perpustakaan & Satpam';
  }
  if (
    lower.includes('sekret') ||
    lower.includes('sdm') ||
    lower.includes('keuangan')
  ) {
    return 'Sekretariat, SDM & Keuangan';
  }
  if (lower.includes('pengelola') || lower.includes('direksi') || lower.includes('pimpinan')) {
    return 'Pimpinan / Pengelola';
  }

  return trimmed;
}

export function extractPicAndDepartment(
  rawName: string,
  rawLocation: string,
  rawUnit: string
): { assignedTo: string; department: string } {
  const nameText = (rawName || '').trim();
  const parenMatch = nameText.match(/^(.+?)\s*\(([^)]+)\)\s*$/);

  let assignedTo = '';
  let detectedDept = '';

  if (parenMatch) {
    const base = parenMatch[1].trim();
    const tag = parenMatch[2].trim();
    const genericDeviceLabels = ['laptop', 'notebook', 'dekstop', 'desktop', 'tablet', 'monitor'];
    if (!genericDeviceLabels.includes(base.toLowerCase())) {
      assignedTo = base;
    }

    const lowerTag = tag.toLowerCase();
    if (lowerTag === 'sekret') detectedDept = 'Sekretariat';
    else if (lowerTag === 'labkom') detectedDept = 'IT';
    else if (!genericDeviceLabels.includes(lowerTag)) {
      detectedDept = normalizeDepartmentGroup(tag);
    }
  } else if (
    nameText &&
    !/^(operasional|laptop|dekstop|desktop|tablet|monitor|note book|lap top|backup)/i.test(
      nameText
    )
  ) {
    assignedTo = nameText;
  }

  if (!detectedDept) {
    const loc = (rawLocation || '').toLowerCase();
    if (loc.includes('lab.com') || loc.includes('server') || loc.includes('fasilitas')) {
      detectedDept = 'Fasilitas, IT, Perpustakaan & Satpam';
    } else if (loc.includes('sekretariat')) {
      detectedDept = 'Sekretariat, SDM & Keuangan';
    } else if (loc.includes('admisi') || loc.includes('edp')) {
      detectedDept = 'Admisi / EDP / OIA';
    } else if (loc.includes('direksi')) {
      detectedDept = 'Pimpinan / Pengelola';
    } else if (rawUnit && rawUnit.toLowerCase() !== 'magister manajemen') {
      detectedDept = normalizeDepartmentGroup(rawUnit);
    } else if (rawUnit) {
      detectedDept = rawUnit;
    }
  }

  return { assignedTo, department: detectedDept };
}

export function matchesDepartmentFilter(unit: string, filter: string): boolean {
  if (filter === 'ALL') return true;
  if (unit === filter) return true;
  return normalizeDepartmentGroup(unit) === filter;
}

export const TASK_TEMPLATES: TaskPresetTemplate[] = [
  {
    id: 'hybrid-class',
    label: 'Setup Kelas Hybrid / Zoom',
    title: 'Persiapan & Uji Perangkat Kelas Hybrid (Zoom/AV)',
    activityType: 'Service Request',
    category: 'Classroom & AV',
    priority: 'High',
    defaultDuration: 30,
    location: 'Ruang Kuliah Lantai 3',
    description:
      'Pengecekan kamera PTZ, mic wireless/podium, speaker ruang kelas, koneksi HDMI/Type-C, dan host Zoom sebelum perkuliahan dimulai.',
    resolutionNotes:
      'Audio/video terkalibrasi normal, link Zoom siap, kelas berjalan lancar.',
  },
  {
    id: 'wifi-troubleshoot',
    label: 'Gangguan Wi-Fi / LAN',
    title: 'Troubleshooting Koneksi Jaringan Wi-Fi / LAN',
    activityType: 'Incident',
    category: 'Network & Wi-Fi',
    priority: 'High',
    defaultDuration: 25,
    location: 'Ruang Kuliah Lantai 2',
    description:
      'Pengguna mengalami putus koneksi atau tidak mendapatkan IP pada jaringan kampus.',
    resolutionNotes:
      'Dilakukan pengecekan AP/port switch, renew DHCP/DNS, dan uji kecepatan akses kembali stabil.',
  },
  {
    id: 'daily-class-check',
    label: 'Cek Rutin Ruang Kelas',
    title: 'Preventive Maintenance Harian Perangkat Kelas',
    activityType: 'Preventive Maintenance',
    category: 'Classroom & AV',
    priority: 'Medium',
    defaultDuration: 45,
    location: 'Ruang Kuliah Lantai 2',
    description:
      'Inspeksi pagi proyektor/Smart TV, baterai mic wireless, PC podium, kabel display, dan kebersihan rack AV.',
    resolutionNotes:
      'Seluruh perangkat kelas dalam kondisi siap pakai; baterai mic diganti jika < 30%.',
  },
  {
    id: 'sso-lms-support',
    label: 'Akses SSO / eLOK / Email UGM',
    title: 'Bantuan Akses Akun SSO UGM / Simaster / LMS',
    activityType: 'Service Request',
    category: 'Account & SSO',
    priority: 'Medium',
    defaultDuration: 20,
    location: 'Ruang Staf / Administrasi',
    description:
      'Kendala login akun SSO UGM, akses Google Workspace / Microsoft 365, atau sinkronisasi kelas LMS.',
    resolutionNotes:
      'Panduan reset password/verifikasi 2FA dilakukan dan akun berhasil login.',
  },
  {
    id: 'software-install',
    label: 'Instalasi Software Riset / Office',
    title: 'Instalasi & Konfigurasi Software Akademik/Kerja',
    activityType: 'Service Request',
    category: 'Software & Academic Apps',
    priority: 'Low',
    defaultDuration: 40,
    location: 'Ruang Dosen',
    description:
      'Permintaan instalasi atau pembaruan aplikasi (Office, SPSS, STATA, Zotero, PDF Editor, Antivirus).',
    resolutionNotes:
      'Aplikasi berhasil terinstal, lisensi aktif, dan diuji berjalan normal.',
  },
  {
    id: 'printer-hardware',
    label: 'Printer / PC / Hardware',
    title: 'Penanganan Gangguan Printer / Scanner / PC Kerja',
    activityType: 'Incident',
    category: 'Hardware & Workstation',
    priority: 'Medium',
    defaultDuration: 30,
    location: 'Ruang Staf / Administrasi',
    description:
      'Paper jam, toner habis, spooler error, printer sharing putus, atau performa PC melambat.',
    resolutionNotes:
      'Hardware dibersihkan/restart print spooler/penggantian toner dan cetak uji berhasil.',
  },
];

export const DAILY_CHECKLIST_ITEMS = [
  {
    area: 'Ruang Kuliah & Hybrid AV',
    items: [
      'Cek proyektor / Smart TV & kalibrasi resolusi PC podium',
      'Tes audio speaker ruangan & cek baterai mic wireless (> 50%)',
      'Tes kamera konferensi & input audio Zoom / MS Teams',
      'Pastikan kabel HDMI / USB-C cadangan tersedia di meja dosen',
    ],
  },
  {
    area: 'Jaringan & Infrastruktur',
    items: [
      'Pantau status Access Point tiap lantai (UGM-Hotspot / Eduroam)',
      'Cek lampu indikator switch & suhu ruang server/rack',
      'Verifikasi koneksi internet utama & jalur cadangan',
    ],
  },
  {
    area: 'Perangkat Staf, Lab & Layanan',
    items: [
      'Cek kesiapan printer/scanner & stok toner di ruang administrasi',
      'Tindak lanjuti tiket status Open / Pending dari hari sebelumnya',
      'Catat seluruh tindakan ke Logbook agar terekap di laporan bulanan',
    ],
  },
];
