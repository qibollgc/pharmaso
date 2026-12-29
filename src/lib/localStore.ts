import type { DraftEntryRow, Medicine, SessionStatus, SumberBarang } from '../types/stockOpname';

export interface SavedRekapanRecord {
  id: string;
  periode: string;
  depo: string;
  kategori: string;
  sumberBarang?: SumberBarang;
  petugas: string;
  catatan: string;
  status: SessionStatus;
  totalItem: number;
  totalSesuai: number;
  totalKurang: number;
  totalLebih: number;
  createdAtMs: number;
  updatedAtMs: number;
  entries: DraftEntryRow[];
}

const REKAPAN_LIST_KEY = 'pharmaso_rekapan_list_v1';
const CUSTOM_MEDS_KEY = 'pharmaso_custom_medicines_v1';
const WORKING_DRAFT_KEY = 'pharmaso_simple_draft_v2';

export interface WorkingDraftPayload {
  activeRekapanId?: string | null;
  header: {
    periode: string;
    depo: string;
    kategori: string;
    petugas: string;
    catatan: string;
  };
  entries: DraftEntryRow[];
}

export function loadRekapanList(): SavedRekapanRecord[] {
  try {
    const raw = localStorage.getItem(REKAPAN_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedRekapanRecord => Boolean(item && typeof item.id === 'string' && Array.isArray(item.entries)))
      .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  } catch {
    return [];
  }
}

export function saveRekapanList(list: SavedRekapanRecord[]): void {
  try {
    localStorage.setItem(REKAPAN_LIST_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomMedicines(): Medicine[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MEDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Medicine => Boolean(item && typeof item.id === 'string' && typeof item.namaObat === 'string'));
  } catch {
    return [];
  }
}

export function saveCustomMedicines(list: Medicine[]): void {
  try {
    localStorage.setItem(CUSTOM_MEDS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWorkingDraft(): WorkingDraftPayload | null {
  try {
    const raw = localStorage.getItem(WORKING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkingDraftPayload;
    if (!parsed || !parsed.header || !Array.isArray(parsed.entries)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkingDraft(payload: WorkingDraftPayload | null): void {
  try {
    if (!payload) {
      localStorage.removeItem(WORKING_DRAFT_KEY);
      return;
    }
    localStorage.setItem(WORKING_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}
