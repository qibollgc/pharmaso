const STORAGE_KEY = 'pharmaso_troley_emergensi_v1';

export interface TroleyItemEntry {
  jumlah: string;
  noBatch: string;
  exp: string;
  ket: string;
}

export interface TroleyCustomItem {
  id: string;
  laci: string;
  namaBarang: string;
  satuan: string;
  standar: number;
}

export interface TroleyRoomState {
  petugas: string;
  noKunci: string;
  tanggalCek: string;
  updatedAtMs?: number;
  entries: Record<string, TroleyItemEntry>;
  customItems: TroleyCustomItem[];
}

export type TroleyStoreMap = Record<string, TroleyRoomState>;

export function createEmptyRoomState(): TroleyRoomState {
  return {
    petugas: '',
    noKunci: '',
    tanggalCek: new Date().toISOString().slice(0, 10),
    entries: {},
    customItems: [],
  };
}

export function loadTroleyStore(): TroleyStoreMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as TroleyStoreMap) : {};
  } catch {
    return {};
  }
}

export function saveTroleyStore(store: TroleyStoreMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}
