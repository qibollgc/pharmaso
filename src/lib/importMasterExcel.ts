import * as XLSX from 'xlsx';
import type { Medicine } from '../types/stockOpname';

export type ImportedMedicineInput = Omit<Medicine, 'id' | 'isCustom'>;

export interface ParseMasterExcelResult {
  items: ImportedMedicineInput[];
  totalRows: number;
  skippedEmpty: number;
  sheetName: string;
}

type ColumnKey =
  | 'no'
  | 'namaObat'
  | 'namaPabrik'
  | 'namaDagang'
  | 'kategori'
  | 'satuan'
  | 'statusFornas'
  | 'defaultNoBatch'
  | 'defaultExp'
  | 'defaultStockKom';

const HEADER_PATTERNS: Array<{ key: ColumnKey; exact: string[]; includes: string[] }> = [
  {
    key: 'no',
    exact: ['no', 'no.', 'nomor', 'urut', '#'],
    includes: ['no urut'],
  },
  {
    key: 'namaObat',
    exact: [
      'nama obat',
      'nama barang',
      'nama obat / barang',
      'nama obat/barang',
      'nama obat / alkes',
      'nama item',
      'nama produk',
      'obat',
      'barang',
      'uraian',
      'deskripsi',
      'item',
    ],
    includes: ['nama obat', 'nama barang', 'nama item', 'nama produk', 'nama alkes', 'nama bmhp'],
  },
  {
    key: 'namaDagang',
    exact: [
      'referensi / generik',
      'referensi/generik',
      'referensi generik',
      'referensi',
      'nama dagang',
      'generik',
      'nama generik',
      'kandungan',
      'komposisi',
      'zat aktif',
    ],
    includes: ['referensi', 'nama dagang', 'generik', 'komposisi', 'kandungan', 'zat aktif'],
  },
  {
    key: 'namaPabrik',
    exact: [
      'nama pabrik',
      'pabrik',
      'produsen',
      'principal',
      'prinsipal',
      'merk',
      'merek',
      'pbf',
      'manufacturer',
      'distributor',
      'vendor',
    ],
    includes: ['pabrik', 'produsen', 'principal', 'prinsipal', 'manufacturer'],
  },
  {
    key: 'kategori',
    exact: [
      'kelas terapi',
      'kategori',
      'golongan',
      'kelompok',
      'jenis obat',
      'jenis barang',
      'sub kategori',
      'jenis',
      'klasifikasi',
    ],
    includes: ['kelas terapi', 'kategori', 'golongan', 'kelompok', 'klasifikasi'],
  },
  {
    key: 'satuan',
    exact: ['satuan', 'unit', 'kemasan', 'bentuk sediaan', 'bentuk', 'sediaan', 'uom'],
    includes: ['satuan', 'kemasan', 'bentuk sediaan'],
  },
  {
    key: 'statusFornas',
    exact: ['f/nf', 'fnf', 'f / nf', 'fornas', 'status fornas', 'status'],
    includes: ['f/nf', 'fornas'],
  },
  {
    key: 'defaultNoBatch',
    exact: ['no batch', 'no. batch', 'nomor batch', 'batch', 'lot', 'no lot'],
    includes: ['batch'],
  },
  {
    key: 'defaultExp',
    exact: [
      'expired date',
      'expired',
      'exp date',
      'exp. date',
      'exp',
      'ed',
      'tgl expired',
      'tgl kadaluarsa',
      'tanggal kadaluarsa',
      'kadaluarsa',
    ],
    includes: ['expired', 'kadaluarsa', 'exp date'],
  },
  {
    key: 'defaultStockKom',
    exact: [
      'stock kom',
      'stock komputer',
      'stok kom',
      'stok komputer',
      'stock',
      'stok',
      'qty',
      'jumlah',
      'saldo',
    ],
    includes: ['stock kom', 'stok kom', 'stock komputer', 'stok komputer'],
  },
];

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function cleanText(value: unknown): string {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchHeaderKey(headerText: string): ColumnKey | null {
  if (!headerText) return null;

  for (const rule of HEADER_PATTERNS) {
    if (rule.exact.includes(headerText)) {
      return rule.key;
    }
  }

  for (const rule of HEADER_PATTERNS) {
    if (rule.key === 'no') continue;
    if (rule.includes.some((token) => headerText.includes(token))) {
      return rule.key;
    }
  }

  // Fallback for plain "nama" header only if nothing more specific matched
  if (headerText === 'nama') {
    return 'namaObat';
  }

  return null;
}

function detectHeaderRow(rows: unknown[][]): {
  headerIndex: number;
  columnMap: Partial<Record<ColumnKey, number>>;
} {
  const maxScan = Math.min(rows.length, 15);
  let bestRowIndex = -1;
  let bestScore = 0;
  let bestMap: Partial<Record<ColumnKey, number>> = {};

  for (let i = 0; i < maxScan; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const currentMap: Partial<Record<ColumnKey, number>> = {};
    let score = 0;

    row.forEach((cell, colIndex) => {
      const normalized = normalizeHeader(cell);
      const key = matchHeaderKey(normalized);
      if (key && currentMap[key] === undefined) {
        currentMap[key] = colIndex;
        score += key === 'namaObat' ? 3 : key === 'no' ? 0.5 : 1.5;
      }
    });

    if (currentMap.namaObat !== undefined && score > bestScore) {
      bestScore = score;
      bestRowIndex = i;
      bestMap = currentMap;
    }
  }

  return { headerIndex: bestRowIndex, columnMap: bestMap };
}

function normalizeFornas(value: unknown): 'F' | 'NF' | undefined {
  const raw = cleanText(value).toUpperCase();
  if (!raw) return undefined;
  if (raw === 'NF' || raw === 'NON FORNAS' || raw === 'NON-FORNAS' || raw === 'TIDAK') {
    return 'NF';
  }
  if (raw === 'F' || raw === 'FORNAS' || raw === 'YA') {
    return 'F';
  }
  return undefined;
}

function parseStockNumber(value: unknown): number | undefined {
  const raw = cleanText(value);
  if (!raw) return undefined;
  // Remove Indonesian thousand separators (e.g. "1.250" -> "1250"), convert decimal comma
  const normalized = raw.includes(',') && raw.includes('.')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw.replace(/^\d{1,3}(\.\d{3})+$/, (match) => match.replace(/\./g, '')).replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return num;
}

function isSummaryOrRepeatedHeader(namaObat: string): boolean {
  const lower = namaObat.toLowerCase();
  if (
    lower === 'nama obat' ||
    lower === 'nama barang' ||
    lower === 'nama obat / barang' ||
    lower === 'nama item' ||
    lower === 'uraian'
  ) {
    return true;
  }
  if (lower === 'total' || lower === 'jumlah total' || lower === 'grand total') {
    return true;
  }
  return false;
}

export async function parseMasterObatExcel(file: File): Promise<ParseMasterExcelResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  if (!workbook.SheetNames.length) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  let selectedSheetName = workbook.SheetNames[0];
  let rows: unknown[][] = [];

  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });
    const hasContent = sheetRows.some(
      (row) => Array.isArray(row) && row.some((cell) => cleanText(cell) !== '')
    );
    if (hasContent) {
      selectedSheetName = name;
      rows = sheetRows;
      break;
    }
  }

  if (!rows.length) {
    throw new Error('Sheet Excel kosong. Pastikan file berisi daftar data obat.');
  }

  let { headerIndex, columnMap } = detectHeaderRow(rows);
  let startRow = headerIndex >= 0 ? headerIndex + 1 : 0;

  // Fallback mapping when file has no recognized header row
  if (headerIndex < 0) {
    const firstDataRow = rows.find(
      (row) => Array.isArray(row) && row.some((cell) => cleanText(cell) !== '')
    );
    const col0 = cleanText(firstDataRow?.[0]);
    const looksLikeIndexCol = /^\d+$/.test(col0);
    const offset = looksLikeIndexCol ? 1 : 0;

    columnMap = {
      namaObat: offset,
      namaPabrik: offset + 1,
      kategori: offset + 2,
      satuan: offset + 3,
    };
    startRow = 0;
  }

  const items: ImportedMedicineInput[] = [];
  let totalRows = 0;
  let skippedEmpty = 0;

  for (let i = startRow; i < rows.length; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const hasAnyValue = row.some((cell) => cleanText(cell) !== '');
    if (!hasAnyValue) continue;

    totalRows += 1;

    const namaObat = cleanText(columnMap.namaObat !== undefined ? row[columnMap.namaObat] : '');
    if (!namaObat || isSummaryOrRepeatedHeader(namaObat)) {
      skippedEmpty += 1;
      continue;
    }

    const namaPabrik = cleanText(
      columnMap.namaPabrik !== undefined ? row[columnMap.namaPabrik] : ''
    );
    const namaDagang = cleanText(
      columnMap.namaDagang !== undefined ? row[columnMap.namaDagang] : ''
    );
    const kategori =
      cleanText(columnMap.kategori !== undefined ? row[columnMap.kategori] : '') || 'Lainnya';
    const satuan =
      cleanText(columnMap.satuan !== undefined ? row[columnMap.satuan] : '') || 'Unit';
    const statusFornas =
      columnMap.statusFornas !== undefined ? normalizeFornas(row[columnMap.statusFornas]) : undefined;
    const defaultNoBatch = cleanText(
      columnMap.defaultNoBatch !== undefined ? row[columnMap.defaultNoBatch] : ''
    );
    const defaultExp = cleanText(
      columnMap.defaultExp !== undefined ? row[columnMap.defaultExp] : ''
    );
    const defaultStockKom =
      columnMap.defaultStockKom !== undefined
        ? parseStockNumber(row[columnMap.defaultStockKom])
        : undefined;

    items.push({
      namaObat,
      namaPabrik: namaPabrik || '-',
      kategori,
      satuan,
      ...(namaDagang ? { namaDagang } : {}),
      ...(statusFornas ? { statusFornas } : {}),
      ...(defaultNoBatch ? { defaultNoBatch } : {}),
      ...(defaultExp ? { defaultExp } : {}),
      ...(defaultStockKom !== undefined ? { defaultStockKom } : {}),
    });
  }

  return {
    items,
    totalRows,
    skippedEmpty,
    sheetName: selectedSheetName,
  };
}

export function downloadMasterObatTemplate(): void {
  const sampleRows = [
    {
      'NAMA OBAT': 'Paracetamol 500 mg tablet',
      'NAMA PABRIK': 'Kimia Farma',
      'REFERENSI / GENERIK': 'Paracetamol',
      'KELAS TERAPI': 'Analgetik Antipiretik',
      SATUAN: 'Tablet',
      'F/NF': 'F',
    },
    {
      'NAMA OBAT': 'Amoxicillin 500 mg kapsul',
      'NAMA PABRIK': 'Dexa Medica',
      'REFERENSI / GENERIK': 'Amoxicillin',
      'KELAS TERAPI': 'Antibiotik',
      SATUAN: 'Kapsul',
      'F/NF': 'F',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet['!cols'] = [
    { wch: 32 },
    { wch: 22 },
    { wch: 24 },
    { wch: 24 },
    { wch: 14 },
    { wch: 10 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Master Obat');
  XLSX.writeFile(workbook, 'TEMPLATE_MASTER_OBAT.xlsx');
}
