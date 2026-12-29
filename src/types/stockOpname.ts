export type SessionStatus = 'draft' | 'final';

export type ActiveTab = 'form' | 'rekap' | 'riwayat' | 'expired' | 'troley' | 'master';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  DISPLAY_NAME_MAX: 120,
  PHOTO_URL_MAX: 500,
  PERIODE_MAX: 80,
  DEPO_MAX: 100,
  KATEGORI_MAX: 100,
  MEDICINE_KATEGORI_MAX: 80,
  PETUGAS_MAX: 120,
  CATATAN_MAX: 500,
  NAMA_OBAT_MAX: 160,
  NAMA_PABRIK_MAX: 120,
  SATUAN_MAX: 40,
  EXP_MAX: 20,
  NO_BATCH_MAX: 64,
  KET_MAX: 300,
  STOCK_MIN: 0,
  STOCK_MAX: 10000000,
} as const;

export interface Medicine {
  id: string;
  namaObat: string;
  namaPabrik: string;
  kategori: string;
  satuan: string;
  namaDagang?: string;
  statusFornas?: 'F' | 'NF';
  isCustom?: boolean;
  defaultNoBatch?: string;
  defaultExp?: string;
  defaultStockKom?: number;
}

export type SumberBarang = 'REGULER' | 'APBD' | 'HIBAH';

export const SUMBER_BARANG_OPTIONS: Array<{
  value: SumberBarang;
  code: 'R' | 'A' | 'H';
  label: string;
}> = [
  { value: 'REGULER', code: 'R', label: 'REGULER' },
  { value: 'APBD', code: 'A', label: 'APBD' },
  { value: 'HIBAH', code: 'H', label: 'HIBAH' },
];

export function normalizeSumberBarang(val?: string): SumberBarang {
  const upper = (val || '').trim().toUpperCase();
  if (upper === 'APBD' || upper === 'A') return 'APBD';
  if (upper === 'HIBAH' || upper === 'H') return 'HIBAH';
  return 'REGULER';
}

export function getSumberBarangCode(val?: string): 'R' | 'A' | 'H' {
  const s = normalizeSumberBarang(val);
  if (s === 'APBD') return 'A';
  if (s === 'HIBAH') return 'H';
  return 'R';
}

export interface DraftEntryRow {
  rowId: string;
  medicineId: string;
  namaObat: string;
  namaPabrik: string;
  kategori: string;
  satuan: string;
  exp: string;
  noBatch: string;
  stockKom: string;
  stockFisik: string;
  ket: string;
  sumberBarang?: SumberBarang;
}

export interface SessionHeaderDraft {
  periode: string;
  depo: string;
  kategori: string;
  petugas: string;
  catatan: string;
}

export interface StockOpnameItemRecord {
  id: string;
  ownerId: string;
  sessionId: string;
  medicineId: string;
  namaObat: string;
  namaPabrik: string;
  kategori?: string;
  satuan?: string;
  exp: string;
  noBatch: string;
  stockKom: number;
  stockFisik: number;
  selisih: number;
  ket: string;
}

export interface StockOpnameSessionRecord {
  id: string;
  ownerId: string;
  periode: string;
  depo: string;
  kategori: string;
  petugas?: string;
  catatan?: string;
  status: SessionStatus;
  totalItem: number;
  totalSesuai: number;
  totalKurang: number;
  totalLebih: number;
  totalSelisih: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}
