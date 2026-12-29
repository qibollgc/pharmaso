import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Folder,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { DEPO_PRESETS } from '../data/medicineCatalog';
import type { SavedRekapanRecord } from '../lib/localStore';
import {
  SUMBER_BARANG_OPTIONS,
  getSumberBarangCode,
  normalizeSumberBarang,
  type DraftEntryRow,
  type SumberBarang,
} from '../types/stockOpname';
import {
  downloadStockOpnameCsv,
  formatExpDisplay,
  formatNumber,
  formatSelisih,
  formatTimestampId,
  getCurrentPeriodeLabel,
  getExpiryStatus,
  getRowMetrics,
} from '../lib/utils';

interface RiwayatViewProps {
  sessions: SavedRekapanRecord[];
  activeSessionId: string | null;
  onOpenSession: (session: SavedRekapanRecord, mode: 'form' | 'rekap') => void;
  onOpenCombined: (params: {
    depo: string;
    kategori: string;
    periode: string;
    petugas: string;
    entries: DraftEntryRow[];
  }) => void;
  onDuplicateSession: (session: SavedRekapanRecord) => void;
  onDeleteSession: (sessionId: string) => void;
  onNewSession: (depo?: string, kategori?: string, periode?: string) => void;
}

function getRecordFolderKategori(rec: SavedRekapanRecord): string {
  const raw = (rec.kategori || '').trim().toUpperCase();
  if (!raw || raw === 'FORMULARIUM RSUD BAYU ASIH' || raw === 'REGULER' || raw === 'APBD' || raw === 'HIBAH') {
    return 'UMUM';
  }
  return raw;
}

function getRecordJenis(rec: SavedRekapanRecord): SumberBarang {
  if (rec.sumberBarang) return normalizeSumberBarang(rec.sumberBarang);
  const raw = (rec.kategori || '').trim().toUpperCase();
  if (raw === 'APBD' || raw === 'HIBAH' || raw === 'REGULER') return raw;
  if (rec.entries.length > 0) return normalizeSumberBarang(rec.entries[0].sumberBarang);
  return 'REGULER';
}

function getRecordDepo(rec: SavedRekapanRecord): string {
  const normalized = (rec.depo || '').trim().toUpperCase();
  const matched = DEPO_PRESETS.find((d) => d.toUpperCase() === normalized);
  return matched || rec.depo || 'GUDANG FARMASI';
}

function getRecordPeriode(rec: SavedRekapanRecord): string {
  return (rec.periode || '').trim() || getCurrentPeriodeLabel();
}

export function RiwayatView({
  sessions,
  activeSessionId,
  onOpenSession,
  onOpenCombined,
  onDuplicateSession,
  onDeleteSession,
  onNewSession,
}: RiwayatViewProps) {
  const [selectedPeriode, setSelectedPeriode] = useState<string | null>(null);
  const [selectedDepo, setSelectedDepo] = useState<string | null>(null);
  const [selectedKatFolder, setSelectedKatFolder] = useState<string | null>(null);
  const [selectedJenis, setSelectedJenis] = useState<'SEMUA' | SumberBarang | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Level 1: Folders per PERIODE
  const periodeFolders = useMemo(() => {
    const map = new Map<string, { label: string; items: SavedRekapanRecord[] }>();

    // Always include current month/year period so user sees an entry point even when empty
    const currentLabel = getCurrentPeriodeLabel();
    map.set(currentLabel.toUpperCase(), { label: currentLabel, items: [] });

    sessions.forEach((s) => {
      const label = getRecordPeriode(s);
      const key = label.toUpperCase();
      if (!map.has(key)) map.set(key, { label, items: [] });
      map.get(key)!.items.push(s);
    });

    return Array.from(map.values())
      .map(({ label, items }) => {
        const sorted = [...items].sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
        const depoSet = new Set(sorted.map(getRecordDepo));
        return {
          periode: label,
          items: sorted,
          count: sorted.length,
          depoCount: depoSet.size,
          totalObat: sorted.reduce((sum, item) => sum + item.totalItem, 0),
          lastUpdatedMs: sorted[0]?.updatedAtMs,
        };
      })
      .sort((a, b) => (b.lastUpdatedMs || 0) - (a.lastUpdatedMs || 0));
  }, [sessions]);

  // Level 2: Folders per DEPO / UNIT inside selected PERIODE
  const depoFolders = useMemo(() => {
    const map = new Map<string, SavedRekapanRecord[]>();
    DEPO_PRESETS.forEach((d) => map.set(d, []));

    if (selectedPeriode) {
      const activeKey = selectedPeriode.toUpperCase();
      sessions.forEach((s) => {
        if (getRecordPeriode(s).toUpperCase() !== activeKey) return;
        const depo = getRecordDepo(s);
        if (!map.has(depo)) map.set(depo, []);
        map.get(depo)!.push(s);
      });
    }

    return Array.from(map.entries()).map(([depo, items]) => {
      const katSet = new Set(items.map(getRecordFolderKategori));
      const sorted = [...items].sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
      return {
        depo,
        items: sorted,
        count: sorted.length,
        kategoriCount: katSet.size,
        totalObat: sorted.reduce((sum, item) => sum + item.totalItem, 0),
        lastUpdatedMs: sorted[0]?.updatedAtMs,
      };
    });
  }, [sessions, selectedPeriode]);

  // Level 2: Kategori folders inside selected DEPO
  const kategoriFolders = useMemo(() => {
    if (!selectedDepo) return [];
    const activeDepo = depoFolders.find((f) => f.depo === selectedDepo);
    if (!activeDepo) return [];

    const map = new Map<string, SavedRekapanRecord[]>();
    activeDepo.items.forEach((s) => {
      const kat = getRecordFolderKategori(s);
      if (!map.has(kat)) map.set(kat, []);
      map.get(kat)!.push(s);
    });

    return Array.from(map.entries())
      .map(([kategori, items]) => {
        const sorted = [...items].sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
        const jenisCounts = { REGULER: 0, APBD: 0, HIBAH: 0 };
        sorted.forEach((r) => {
          jenisCounts[getRecordJenis(r)] += 1;
        });
        return {
          kategori,
          items: sorted,
          count: sorted.length,
          jenisCounts,
          totalObat: sorted.reduce((sum, i) => sum + i.totalItem, 0),
          lastUpdatedMs: sorted[0]?.updatedAtMs,
        };
      })
      .sort((a, b) => a.kategori.localeCompare(b.kategori, 'id'));
  }, [selectedDepo, depoFolders]);

  // Level 3: 3 separate folders (REGULER, APBD, HIBAH) inside selected Kategori folder
  const jenisFolders = useMemo(() => {
    if (!selectedDepo || !selectedKatFolder) return [];
    const activeKat = kategoriFolders.find((k) => k.kategori === selectedKatFolder);
    const items = activeKat ? activeKat.items : [];

    return SUMBER_BARANG_OPTIONS.map((opt) => {
      const filtered = items
        .filter((s) => getRecordJenis(s) === opt.value)
        .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
      return {
        ...opt,
        items: filtered,
        count: filtered.length,
        totalObat: filtered.reduce((sum, i) => sum + i.totalItem, 0),
        lastUpdatedMs: filtered[0]?.updatedAtMs,
      };
    });
  }, [selectedDepo, selectedKatFolder, kategoriFolders]);

  // Combined summary & merged entries across REGULER, APBD, and HIBAH inside selected Kategori
  const combinedFolderSummary = useMemo(() => {
    if (!selectedDepo || !selectedKatFolder) {
      return {
        records: [] as SavedRekapanRecord[],
        entries: [] as Array<DraftEntryRow & { sumberBarang: SumberBarang; periode: string }>,
        counts: { REGULER: 0, APBD: 0, HIBAH: 0 },
        lastUpdatedMs: undefined as number | undefined,
        latestPeriode: '',
        latestPetugas: '',
      };
    }

    const activeKat = kategoriFolders.find((k) => k.kategori === selectedKatFolder);
    const records = activeKat ? activeKat.items : [];
    const seen = new Set<string>();
    const entries: Array<DraftEntryRow & { sumberBarang: SumberBarang; periode: string }> = [];
    const counts = { REGULER: 0, APBD: 0, HIBAH: 0 };

    records.forEach((rec) => {
      const recJenis = getRecordJenis(rec);
      rec.entries.forEach((row) => {
        if (seen.has(row.rowId)) return;
        seen.add(row.rowId);
        const jenis = row.sumberBarang ? normalizeSumberBarang(row.sumberBarang) : recJenis;
        counts[jenis] += 1;
        entries.push({ ...row, sumberBarang: jenis, periode: rec.periode });
      });
    });

    const jenisOrder: Record<SumberBarang, number> = { REGULER: 0, APBD: 1, HIBAH: 2 };
    entries.sort((a, b) => {
      if (jenisOrder[a.sumberBarang] !== jenisOrder[b.sumberBarang]) {
        return jenisOrder[a.sumberBarang] - jenisOrder[b.sumberBarang];
      }
      return a.namaObat.localeCompare(b.namaObat, 'id');
    });

    return {
      records,
      entries,
      counts,
      lastUpdatedMs: records[0]?.updatedAtMs,
      latestPeriode: records[0]?.periode || '',
      latestPetugas: records[0]?.petugas || '',
    };
  }, [selectedDepo, selectedKatFolder, kategoriFolders]);

  // Level 4: Records inside DEPO > Kategori > Jenis (R/A/H)
  const activeRecords = useMemo(() => {
    if (!selectedJenis || selectedJenis === 'SEMUA') return [];
    const folder = jenisFolders.find((j) => j.value === selectedJenis);
    return folder ? folder.items : [];
  }, [selectedJenis, jenisFolders]);

  const pageTitle = selectedJenis
    ? selectedJenis === 'SEMUA'
      ? 'SEMUA (REGULER · APBD · HIBAH)'
      : `${selectedJenis}`
    : selectedKatFolder
      ? selectedKatFolder
      : selectedDepo
        ? selectedDepo
        : selectedPeriode
          ? `Periode ${selectedPeriode}`
          : 'Rekapan per Periode';

  const pageSubtitle = selectedJenis
    ? selectedJenis === 'SEMUA'
      ? `Gabungan seluruh barang REGULER, APBD, dan HIBAH di dalam ${selectedPeriode} › ${selectedDepo} › ${selectedKatFolder}.`
      : `Daftar rekapan ${selectedJenis} di dalam ${selectedPeriode} › ${selectedDepo} › ${selectedKatFolder}.`
    : selectedKatFolder
      ? `Folder SEMUA (gabungan) serta folder terpisah REGULER, APBD, dan HIBAH di kategori ${selectedKatFolder}.`
      : selectedDepo
        ? `Folder kategori yang tersimpan di dalam ${selectedPeriode} › ${selectedDepo}.`
        : selectedPeriode
          ? `Daftar folder DEPO / UNIT pada periode ${selectedPeriode}.`
          : 'Struktur folder otomatis: Periode → DEPO / UNIT → Kategori → SEMUA / REGULER / APBD / HIBAH.';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-[#E2E8F0]">
        <div>
          {/* Breadcrumb navigation */}
          {selectedPeriode && (
            <nav
              aria-label="Breadcrumb folder rekapan"
              className="mb-1.5 flex flex-wrap items-center gap-1 text-xs font-medium text-[#64748B]"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedPeriode(null);
                  setSelectedDepo(null);
                  setSelectedKatFolder(null);
                  setSelectedJenis(null);
                }}
                className="text-[#0F766E] hover:underline cursor-pointer"
              >
                Semua Periode
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <button
                type="button"
                onClick={() => {
                  setSelectedDepo(null);
                  setSelectedKatFolder(null);
                  setSelectedJenis(null);
                }}
                className={
                  selectedDepo
                    ? 'text-[#0F766E] hover:underline cursor-pointer'
                    : 'text-[#0F172A] font-semibold'
                }
              >
                {selectedPeriode}
              </button>
              {selectedDepo && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedKatFolder(null);
                      setSelectedJenis(null);
                    }}
                    className={
                      selectedKatFolder
                        ? 'text-[#0F766E] hover:underline cursor-pointer'
                        : 'text-[#0F172A] font-semibold'
                    }
                  >
                    {selectedDepo}
                  </button>
                </>
              )}
              {selectedKatFolder && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <button
                    type="button"
                    onClick={() => setSelectedJenis(null)}
                    className={
                      selectedJenis
                        ? 'text-[#0F766E] hover:underline cursor-pointer'
                        : 'text-[#0F172A] font-semibold'
                    }
                  >
                    {selectedKatFolder}
                  </button>
                </>
              )}
              {selectedJenis && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span className="text-[#0F172A] font-semibold">{selectedJenis}</span>
                </>
              )}
            </nav>
          )}

          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">{pageSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNewSession(
              selectedDepo || undefined,
              selectedKatFolder || undefined,
              selectedPeriode || undefined
            )
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {selectedPeriode ? 'Input di Folder Ini' : 'Input Baru'}
        </button>
      </div>

      {/* LEVEL 1: PERIODE Folders */}
      {!selectedPeriode && (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {periodeFolders.map((folder) => {
            const hasItems = folder.count > 0;
            return (
              <button
                key={folder.periode}
                type="button"
                onClick={() => {
                  setSelectedPeriode(folder.periode);
                  setSelectedDepo(null);
                  setSelectedKatFolder(null);
                  setSelectedJenis(null);
                }}
                className="group text-left bg-white border border-[#E2E8F0] hover:border-[#0F766E] rounded-lg p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      hasItems
                        ? 'bg-[#F0FDFA] text-[#0F766E]'
                        : 'bg-[#F1F5F9] text-[#64748B] group-hover:bg-[#F0FDFA] group-hover:text-[#0F766E]'
                    }`}
                  >
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0F172A] leading-snug group-hover:text-[#0F766E] transition-colors">
                      {folder.periode}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      {hasItems
                        ? `${folder.depoCount} depo terisi · ${folder.count} rekapan · ${formatNumber(folder.totalObat)} obat`
                        : 'Belum ada rekapan di periode ini'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                  <span className="font-mono tabular-nums">
                    {folder.lastUpdatedMs
                      ? `Update: ${formatTimestampId(folder.lastUpdatedMs)}`
                      : 'Buka untuk lihat DEPO'}
                  </span>
                  <span className="font-semibold text-[#0F766E] group-hover:underline">
                    Buka
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* LEVEL 2: DEPO / UNIT Folders inside Selected PERIODE */}
      {selectedPeriode && !selectedDepo && (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {depoFolders.map((folder) => {
            const hasItems = folder.count > 0;
            return (
              <button
                key={folder.depo}
                type="button"
                onClick={() => {
                  setSelectedDepo(folder.depo);
                  setSelectedKatFolder(null);
                  setSelectedJenis(null);
                }}
                className="group text-left bg-white border border-[#E2E8F0] hover:border-[#0F766E] rounded-lg p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      hasItems
                        ? 'bg-[#F0FDFA] text-[#0F766E]'
                        : 'bg-[#F1F5F9] text-[#64748B] group-hover:bg-[#F0FDFA] group-hover:text-[#0F766E]'
                    }`}
                  >
                    {hasItems ? (
                      <FolderOpen className="w-5 h-5" />
                    ) : (
                      <Folder className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0F172A] leading-snug group-hover:text-[#0F766E] transition-colors">
                      {folder.depo}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      {hasItems
                        ? `${folder.kategoriCount} folder kategori · ${folder.count} rekapan · ${formatNumber(folder.totalObat)} obat`
                        : 'Belum ada rekapan'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                  <span className="font-mono tabular-nums">
                    {folder.lastUpdatedMs
                      ? `Update: ${formatTimestampId(folder.lastUpdatedMs)}`
                      : 'Folder kosong'}
                  </span>
                  <span className="font-semibold text-[#0F766E] group-hover:underline">
                    Buka
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* LEVEL 3: Kategori Folders inside Selected PERIODE > DEPO */}
      {selectedPeriode && selectedDepo && !selectedKatFolder && (
        kategoriFolders.length === 0 ? (
          <div className="mt-8 bg-white border border-[#E2E8F0] rounded-lg px-6 py-14 text-center max-w-lg mx-auto">
            <Folder className="w-7 h-7 text-[#64748B] mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              Folder {selectedDepo} Masih Kosong
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              Belum ada rekapan pada periode <strong>{selectedPeriode}</strong> untuk <strong>{selectedDepo}</strong>. Isi menu Input SO lalu klik <strong>Simpan Draft</strong>.
            </p>
            <button
              type="button"
              onClick={() => onNewSession(selectedDepo, undefined, selectedPeriode)}
              className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
            >
              Mulai Input untuk {selectedDepo}
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {kategoriFolders.map((folder) => (
              <button
                key={folder.kategori}
                type="button"
                onClick={() => {
                  setSelectedKatFolder(folder.kategori);
                  setSelectedJenis(null);
                }}
                className="group text-left bg-white border border-[#E2E8F0] hover:border-[#0F766E] rounded-lg p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-md flex items-center justify-center shrink-0 bg-[#F0FDFA] text-[#0F766E]">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0F172A] leading-snug group-hover:text-[#0F766E] transition-colors">
                      {folder.kategori}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      {folder.count} rekapan · {formatNumber(folder.totalObat)} obat
                    </p>
                    <p className="mt-1 text-[11px] font-mono tabular-nums text-[#475569]">
                      <span className="text-[#0F766E]">R:{folder.jenisCounts.REGULER}</span>
                      <span className="mx-1.5 text-[#CBD5E1]">·</span>
                      <span className="text-[#1D4ED8]">A:{folder.jenisCounts.APBD}</span>
                      <span className="mx-1.5 text-[#CBD5E1]">·</span>
                      <span className="text-[#B45309]">H:{folder.jenisCounts.HIBAH}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                  <span className="font-mono tabular-nums">
                    Update: {formatTimestampId(folder.lastUpdatedMs)}
                  </span>
                  <span className="font-semibold text-[#0F766E] group-hover:underline">
                    Buka
                  </span>
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {/* LEVEL 3: 4 Folders (SEMUA + REGULER, APBD, HIBAH) inside Selected Kategori */}
      {selectedDepo && selectedKatFolder && !selectedJenis && (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Combined SEMUA Folder */}
          <button
            type="button"
            onClick={() => setSelectedJenis('SEMUA')}
            className="group text-left bg-white border border-[#CBD5E1] hover:border-[#0F172A] rounded-lg p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${
                  combinedFolderSummary.entries.length > 0
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#0F172A] leading-snug">
                  SEMUA
                </h2>
                <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                  {combinedFolderSummary.entries.length > 0
                    ? `${formatNumber(combinedFolderSummary.entries.length)} obat gabungan`
                    : 'Folder kosong'}
                </p>
                <p className="mt-1 text-[11px] font-mono tabular-nums text-[#475569]">
                  <span className="text-[#0F766E]">R:{combinedFolderSummary.counts.REGULER}</span>
                  <span className="mx-1 text-[#CBD5E1]">·</span>
                  <span className="text-[#1D4ED8]">A:{combinedFolderSummary.counts.APBD}</span>
                  <span className="mx-1 text-[#CBD5E1]">·</span>
                  <span className="text-[#B45309]">H:{combinedFolderSummary.counts.HIBAH}</span>
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
              <span className="font-mono tabular-nums">
                {combinedFolderSummary.lastUpdatedMs
                  ? formatTimestampId(combinedFolderSummary.lastUpdatedMs)
                  : '-'}
              </span>
              <span className="font-semibold text-[#0F172A] group-hover:underline">
                Buka
              </span>
            </div>
          </button>

          {jenisFolders.map((jf) => {
            const hasItems = jf.count > 0;
            const iconBg =
              jf.value === 'REGULER'
                ? 'bg-[#F0FDFA] text-[#0F766E]'
                : jf.value === 'APBD'
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'bg-[#FFFBEB] text-[#B45309]';
            const hoverBorder =
              jf.value === 'REGULER'
                ? 'hover:border-[#0F766E]'
                : jf.value === 'APBD'
                  ? 'hover:border-[#1D4ED8]'
                  : 'hover:border-[#B45309]';
            const labelColor =
              jf.value === 'REGULER'
                ? 'text-[#0F766E]'
                : jf.value === 'APBD'
                  ? 'text-[#1D4ED8]'
                  : 'text-[#B45309]';
            return (
              <button
                key={jf.value}
                type="button"
                onClick={() => setSelectedJenis(jf.value)}
                className={`group text-left bg-white border border-[#E2E8F0] ${hoverBorder} rounded-lg p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 font-mono font-bold text-sm ${
                      hasItems ? iconBg : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {jf.code}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0F172A] leading-snug">
                      {jf.label}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      {hasItems
                        ? `${jf.count} rekapan · ${formatNumber(jf.totalObat)} obat`
                        : 'Folder kosong'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                  <span className="font-mono tabular-nums">
                    {jf.lastUpdatedMs
                      ? formatTimestampId(jf.lastUpdatedMs)
                      : '-'}
                  </span>
                  <span className={`font-semibold group-hover:underline ${labelColor}`}>
                    Buka
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* LEVEL 4A: Combined Table View for SEMUA (REGULER + APBD + HIBAH) */}
      {selectedDepo && selectedKatFolder && selectedJenis === 'SEMUA' && (
        combinedFolderSummary.entries.length === 0 ? (
          <div className="mt-8 bg-white border border-[#E2E8F0] rounded-lg px-6 py-14 text-center max-w-lg mx-auto">
            <Layers className="w-7 h-7 text-[#64748B] mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              Folder SEMUA Masih Kosong
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              Belum ada obat REGULER, APBD, maupun HIBAH untuk kategori <strong>{selectedKatFolder}</strong> di {selectedDepo}.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Toolbar */}
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs font-mono tabular-nums text-[#475569]">
                <span className="font-semibold text-[#0F172A]">
                  {formatNumber(combinedFolderSummary.entries.length)} obat gabungan
                </span>
                <span className="mx-2 text-[#CBD5E1]">|</span>
                <span className="text-[#0F766E] font-semibold">
                  R: {combinedFolderSummary.counts.REGULER}
                </span>
                <span className="mx-1.5 text-[#CBD5E1]">·</span>
                <span className="text-[#1D4ED8] font-semibold">
                  A: {combinedFolderSummary.counts.APBD}
                </span>
                <span className="mx-1.5 text-[#CBD5E1]">·</span>
                <span className="text-[#B45309] font-semibold">
                  H: {combinedFolderSummary.counts.HIBAH}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadStockOpnameCsv({
                      periode: combinedFolderSummary.latestPeriode || '-',
                      depo: selectedDepo,
                      kategori: `${selectedKatFolder} - SEMUA`,
                      petugas: combinedFolderSummary.latestPetugas,
                      items: combinedFolderSummary.entries.map((row) => {
                        const { kom, fisik, selisih } = getRowMetrics(row);
                        return {
                          namaObat: row.namaObat,
                          namaPabrik: row.namaPabrik,
                          noBatch: row.noBatch,
                          stockFisik: fisik,
                          stockKom: kom,
                          selisih,
                          exp: row.exp,
                          ket: row.ket,
                        };
                      }),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenCombined({
                      depo: selectedDepo,
                      kategori: selectedKatFolder,
                      periode: combinedFolderSummary.latestPeriode,
                      petugas: combinedFolderSummary.latestPetugas,
                      entries: combinedFolderSummary.entries.map((e) => ({
                        rowId: e.rowId,
                        medicineId: e.medicineId,
                        namaObat: e.namaObat,
                        namaPabrik: e.namaPabrik,
                        kategori: e.kategori,
                        satuan: e.satuan,
                        exp: e.exp,
                        noBatch: e.noBatch,
                        stockKom: e.stockKom,
                        stockFisik: e.stockFisik,
                        ket: e.ket,
                        sumberBarang: e.sumberBarang,
                      })),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1]/60 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Buka di Blanko
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Tabel
                </button>
              </div>
            </div>

            {/* Unified Printable Table */}
            <article className="print-blanko-container bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <header className="hidden print-only mb-4">
                <h2 className="text-xl font-black uppercase text-black">
                  STOCK OPNAME — {selectedDepo}
                </h2>
                <p className="mt-1 text-xs font-semibold text-black">
                  KATEGORI: {selectedKatFolder} (SEMUA: REGULER, APBD, HIBAH)
                </p>
              </header>

              <div className="overflow-x-auto">
                <table className="print-blanko-table w-full border-collapse text-left min-w-[860px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] font-semibold tracking-wide text-[#475569] uppercase">
                      <th className="w-10 px-2.5 py-3 text-center">No</th>
                      <th className="w-20 px-2.5 py-3 text-center">Jenis</th>
                      <th className="min-w-[200px] px-3 py-3">Nama Obat</th>
                      <th className="px-3 py-3">Nama Pabrik</th>
                      <th className="px-2.5 py-3 text-center">No Batch</th>
                      <th className="px-2.5 py-3 text-right">Stock Fisik</th>
                      <th className="px-2.5 py-3 text-right">Stock Kom</th>
                      <th className="px-2.5 py-3 text-right">Selisih</th>
                      <th className="px-2.5 py-3 text-center">Expired Date</th>
                      <th className="w-14 px-2.5 py-3 text-center">Ket</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-xs">
                    {combinedFolderSummary.entries.map((row, idx) => {
                      const { selisih } = getRowMetrics(row);
                      const expStatus = getExpiryStatus(row.exp);
                      const code = getSumberBarangCode(row.sumberBarang);
                      return (
                        <tr
                          key={row.rowId}
                          className={
                            expStatus === 'expired'
                              ? 'exp-row-red bg-[#FEE2E2]/70'
                              : expStatus === 'near'
                                ? 'exp-row-yellow bg-[#FEF9C3]/70'
                                : 'bg-white hover:bg-[#F8FAFC]'
                          }
                        >
                          <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-[#64748B]">
                            {idx + 1}
                          </td>
                          <td className="px-2.5 py-2.5 text-center font-mono font-bold">
                            <span
                              className={
                                code === 'R'
                                  ? 'text-[#0F766E]'
                                  : code === 'A'
                                    ? 'text-[#1D4ED8]'
                                    : 'text-[#B45309]'
                              }
                            >
                              {row.sumberBarang}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#0F172A]">
                            {row.namaObat || '-'}
                          </td>
                          <td className="px-3 py-2.5 text-[#334155]">
                            {row.namaPabrik || '-'}
                          </td>
                          <td className="px-2.5 py-2.5 text-center font-mono uppercase text-[#334155]">
                            {row.noBatch || '-'}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                            {row.stockFisik !== '' ? row.stockFisik : '-'}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                            {row.stockKom !== '' ? row.stockKom : '-'}
                          </td>
                          <td
                            className={`px-2.5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                              selisih < 0
                                ? 'text-[#B91C1C]'
                                : selisih > 0
                                  ? 'text-[#0369A1]'
                                  : 'text-[#15803D]'
                            }`}
                          >
                            {row.stockFisik === '' && row.stockKom === ''
                              ? '-'
                              : formatSelisih(selisih)}
                          </td>
                          <td
                            className={`px-2.5 py-2.5 text-center font-mono tabular-nums whitespace-nowrap ${
                              expStatus === 'expired'
                                ? 'exp-cell-red bg-[#FECACA] text-[#991B1B] font-bold'
                                : expStatus === 'near'
                                  ? 'exp-cell-yellow bg-[#FEF08A] text-[#854D0E] font-bold'
                                  : 'text-[#0F172A]'
                            }`}
                          >
                            {row.exp ? formatExpDisplay(row.exp) : '-'}
                          </td>
                          <td className="px-2.5 py-2.5 text-center font-bold text-[#0F172A]">
                            {row.ket || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        )
      )}

      {/* LEVEL 4B: Table of Saved Rekapan inside DEPO > Kategori > Jenis */}
      {selectedDepo && selectedKatFolder && selectedJenis && selectedJenis !== 'SEMUA' && (
        activeRecords.length === 0 ? (
          <div className="mt-8 bg-white border border-[#E2E8F0] rounded-lg px-6 py-14 text-center max-w-lg mx-auto">
            <Folder className="w-7 h-7 text-[#64748B] mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              Folder {selectedJenis} Kosong
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              Belum ada barang jenis <strong>{selectedJenis}</strong> untuk kategori <strong>{selectedKatFolder}</strong> di {selectedDepo}.
            </p>
            <button
              type="button"
              onClick={() =>
                onNewSession(
                  selectedDepo,
                  selectedKatFolder,
                  selectedPeriode || undefined
                )
              }
              className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
            >
              Mulai Input
            </button>
          </div>
        ) : (
          <div className="mt-5 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left min-w-[740px]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] font-semibold tracking-wide text-[#475569]">
                    <th className="px-4 py-3">Periode</th>
                    <th className="px-4 py-3">Nama Petugas</th>
                    <th className="px-4 py-3 text-right">Jumlah Obat</th>
                    <th className="px-4 py-3 text-right">Sesuai / - / +</th>
                    <th className="px-4 py-3">Terakhir Disimpan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {activeRecords.map((s) => {
                    const isActive = s.id === activeSessionId;
                    return (
                      <tr
                        key={s.id}
                        className={`${
                          isActive ? 'bg-[#F0FDFA]/60' : 'bg-white hover:bg-[#F8FAFC]'
                        } transition-colors`}
                      >
                        <td className="px-4 py-3 font-semibold text-[#0F172A]">
                          {s.periode || '-'}
                          {isActive && (
                            <span className="ml-2 text-xs font-medium text-[#0F766E]">
                              · Sedang dibuka
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">
                          {s.petugas || '-'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                          {formatNumber(s.totalItem)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                          <span className="text-[#15803D]">{s.totalSesuai}</span>
                          <span className="text-[#CBD5E1] mx-1">/</span>
                          <span className="text-[#B91C1C]">{s.totalKurang}</span>
                          <span className="text-[#CBD5E1] mx-1">/</span>
                          <span className="text-[#0369A1]">{s.totalLebih}</span>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatTimestampId(s.updatedAtMs)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {confirmDeleteId === s.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="text-xs text-[#B91C1C] font-medium">Hapus?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSession(s.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
                              >
                                Ya
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenSession(s, 'rekap')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Lihat
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenSession(s, 'form')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1]/60 rounded transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                title="Duplikat menjadi rekapan baru"
                                onClick={() => onDuplicateSession(s)}
                                className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Hapus rekapan"
                                onClick={() => setConfirmDeleteId(s.id)}
                                className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
