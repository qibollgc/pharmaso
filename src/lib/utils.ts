import { BLUEPRINT_LIMITS, type DraftEntryRow, type StockOpnameItemRecord } from '../types/stockOpname';

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 20) || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}_${ts}_${rand}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function parseStockNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(Math.round(num * 100) / 100, BLUEPRINT_LIMITS.STOCK_MAX);
}

export function formatNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val) ? val.toLocaleString('id-ID') : val.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

export function formatSelisih(val: number): string {
  if (!Number.isFinite(val) || val === 0) return '0';
  const abs = formatNumber(Math.abs(val));
  return val > 0 ? `+${abs}` : `-${abs}`;
}

export function isRowFilled(row: DraftEntryRow): boolean {
  return row.stockFisik.trim() !== '' || row.stockKom.trim() !== '';
}

export function getRowMetrics(row: DraftEntryRow): {
  filled: boolean;
  kom: number;
  fisik: number;
  selisih: number;
} {
  const filled = isRowFilled(row);
  const kom = parseStockNumber(row.stockKom) ?? 0;
  const fisik = parseStockNumber(row.stockFisik) ?? 0;
  const selisih = Math.round((fisik - kom) * 100) / 100;
  return { filled, kom, fisik, selisih };
}

export function getCurrentPeriodeLabel(): string {
  const now = new Date();
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${bulan[now.getMonth()]} ${now.getFullYear()}`;
}

export function formatExpDisplay(exp: string): string {
  if (!exp) return '-';
  // Support YYYY-MM or YYYY-MM-DD -> MM/YYYY or DD/MM/YYYY
  const ymd = exp.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) return `${ymd[3]}/${ymd[2]}/${ymd[1]}`;
  const ym = exp.match(/^(\d{4})-(\d{2})$/);
  if (ym) return `${ym[2]}/${ym[1]}`;
  return exp;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  ags: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

function parseExpiryYearMonth(raw: string): { year: number; month: number | null } | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.]\d{1,2}$/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    if (month >= 1 && month <= 12) return { year, month };
  }

  // YYYY-MM or YYYY/MM
  const ym = s.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (ym) {
    const year = Number(ym[1]);
    const month = Number(ym[2]);
    if (month >= 1 && month <= 12) return { year, month };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^\d{1,2}[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    const month = Number(dmy[1]);
    const year = Number(dmy[2]);
    if (month >= 1 && month <= 12) return { year, month };
  }

  // DD/MM/YY or DD-MM-YY
  const dmyShort = s.match(/^\d{1,2}[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmyShort) {
    const month = Number(dmyShort[1]);
    const year = 2000 + Number(dmyShort[2]);
    if (month >= 1 && month <= 12) return { year, month };
  }

  // MM/YYYY or MM-YYYY
  const my = s.match(/^(\d{1,2})[-/.](\d{4})$/);
  if (my) {
    const month = Number(my[1]);
    const year = Number(my[2]);
    if (month >= 1 && month <= 12) return { year, month };
  }

  // MM/YY or MM-YY
  const myShort = s.match(/^(\d{1,2})[-/.](\d{2})$/);
  if (myShort) {
    const month = Number(myShort[1]);
    const year = 2000 + Number(myShort[2]);
    if (month >= 1 && month <= 12) return { year, month };
  }

  // Month name + year (e.g. "Maret 2027", "15 Jun 2027", "Des 26", "Juni-2027")
  const textMonth = s.match(/(?:^|\s|\d)([a-z]{3,9})[-/\s.,]+(\d{2,4})(?:$|\s)/);
  if (textMonth) {
    const month = MONTH_NAME_MAP[textMonth[1]];
    const rawYear = Number(textMonth[2]);
    const year = textMonth[2].length === 2 ? 2000 + rawYear : rawYear;
    if (month && year >= 1900 && year <= 2100) {
      return { year, month };
    }
  }

  // Year only (e.g. "2026" or "2027")
  const yearOnly = s.match(/^(\d{4})$/);
  if (yearOnly) {
    return { year: Number(yearOnly[1]), month: null };
  }

  return null;
}

export function getExpiryStatus(exp: string): 'expired' | 'near' | 'ok' | null {
  const parsed = parseExpiryYearMonth(exp);
  if (!parsed) return null;

  const { year, month } = parsed;

  // Expired in 2026 (or earlier) -> Merah
  if (year <= 2026) return 'expired';

  // Expiring up to March or June 2027 (Jan–Jun 2027) -> Kuning
  if (year === 2027 && month !== null && month >= 1 && month <= 6) {
    return 'near';
  }

  return 'ok';
}

export function getExpirySortKey(exp: string): number {
  const parsed = parseExpiryYearMonth(exp);
  if (!parsed) return Number.MAX_SAFE_INTEGER;
  const month = parsed.month ?? 12;
  return parsed.year * 100 + month;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function computeAutoKeterangan(stockFisik: number, stockKom: number): string {
  const diff = Math.round((stockFisik - stockKom) * 100) / 100;
  if (diff > 0) return '+';
  if (diff < 0) return '-';
  return '';
}

export function downloadStockOpnameCsv(params: {
  periode: string;
  depo: string;
  kategori: string;
  petugas?: string;
  items: Array<{
    namaObat: string;
    namaPabrik: string;
    noBatch: string;
    stockFisik: number;
    stockKom: number;
    selisih: number;
    exp: string;
    ket: string;
  }>;
}): void {
  const lines: string[] = [];
  lines.push(['STOCK OPNAME'].map(escapeCsvCell).join(','));
  lines.push(['PERIODE', params.periode].map(escapeCsvCell).join(','));
  lines.push(['DEPO', params.depo].map(escapeCsvCell).join(','));
  lines.push(['KATEGORI', params.kategori].map(escapeCsvCell).join(','));
  if (params.petugas) {
    lines.push(['PETUGAS', params.petugas].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push(
    [
      'NO',
      'NAMA OBAT',
      'NAMA PABRIK',
      'NO BATCH',
      'STOCK FISIK',
      'STOCK KOMPUTER',
      'SELISIH',
      'EXPIRED DATE',
      'KETERANGAN',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  params.items.forEach((item, idx) => {
    lines.push(
      [
        idx + 1,
        item.namaObat,
        item.namaPabrik,
        item.noBatch,
        item.stockFisik,
        item.stockKom,
        item.selisih,
        formatExpDisplay(item.exp),
        item.ket,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  // Add UTF-8 BOM for proper Indonesian Excel import
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = `SO_${params.depo}_${params.periode}`.replace(/[^a-zA-Z0-9_\-]+/g, '_');
  a.href = url;
  a.download = `${safeName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadExpiredCsv(params: {
  depoLabel: string;
  items: Array<{
    depo: string;
    kategori: string;
    jenis: string;
    namaObat: string;
    namaPabrik: string;
    noBatch: string;
    stockFisik: string;
    exp: string;
    status: string;
    ket: string;
  }>;
}): void {
  const lines: string[] = [];
  lines.push(['DAFTAR OBAT EXPIRED & MENDEKATI EXPIRED'].map(escapeCsvCell).join(','));
  lines.push(['DEPO', params.depoLabel].map(escapeCsvCell).join(','));
  lines.push('');
  lines.push(
    [
      'NO',
      'DEPO / UNIT',
      'KATEGORI',
      'JENIS',
      'NAMA OBAT',
      'NAMA PABRIK',
      'NO BATCH',
      'STOCK FISIK',
      'EXPIRED DATE',
      'STATUS',
      'KETERANGAN',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  params.items.forEach((item, idx) => {
    lines.push(
      [
        idx + 1,
        item.depo,
        item.kategori,
        item.jenis,
        item.namaObat,
        item.namaPabrik,
        item.noBatch,
        item.stockFisik,
        formatExpDisplay(item.exp),
        item.status,
        item.ket,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = `OBAT_EXPIRED_${params.depoLabel}`.replace(/[^a-zA-Z0-9_\-]+/g, '_');
  a.href = url;
  a.download = `${safeName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function itemsToDraftRows(items: StockOpnameItemRecord[]): DraftEntryRow[] {
  return items.map((item) => ({
    rowId: item.id,
    medicineId: item.medicineId,
    namaObat: item.namaObat,
    namaPabrik: item.namaPabrik,
    kategori: item.kategori || 'Lainnya',
    satuan: item.satuan || 'Tablet',
    exp: item.exp,
    noBatch: item.noBatch,
    stockKom: String(item.stockKom),
    stockFisik: String(item.stockFisik),
    ket: item.ket,
  }));
}

export function formatTimestampId(ms?: number): string {
  if (!ms) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}
