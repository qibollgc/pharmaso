import { Fragment, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BriefcaseMedical,
  CheckCheck,
  ChevronRight,
  ClipboardEdit,
  Eraser,
  Eye,
  FileDown,
  FileText,
  Lock,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { TROLEY_ROOMS, type TroleyRoom } from '../data/troleyEmergensiData';
import {
  createEmptyRoomState,
  type TroleyCustomItem,
  type TroleyItemEntry,
  type TroleyRoomState,
  type TroleyStoreMap,
} from '../lib/troleyStore';
import {
  formatExpDisplay,
  formatTimestampId,
  generateSafeId,
  getExpiryStatus,
  parseStockNumber,
} from '../lib/utils';
import { downloadTroleyPdf } from '../lib/exportTroleyPdf';

interface TroleyEmergensiViewProps {
  store: TroleyStoreMap;
  onUpdateStore: (next: TroleyStoreMap) => void;
  onNotify: (message: string, tone?: 'success' | 'info') => void;
}

interface CombinedTroleyItem {
  key: string;
  laci: string;
  namaBarang: string;
  satuan: string;
  standar: number;
  isCustom: boolean;
}

function getShortLaciLabel(laci: string): string {
  const idx = laci.indexOf(':');
  return idx > -1 ? laci.slice(0, idx).trim() : laci;
}

export function TroleyEmergensiView({
  store,
  onUpdateStore,
  onNotify,
}: TroleyEmergensiViewProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'troli' | 'tas'>('ALL');
  const [roomSearch, setRoomSearch] = useState('');

  const [laciFilter, setLaciFilter] = useState<string>('ALL');
  const [itemSearch, setItemSearch] = useState('');
  const [viewMode, setViewMode] = useState<'form' | 'preview'>('form');
  const [showPdfRef, setShowPdfRef] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newLaci, setNewLaci] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newSatuan, setNewSatuan] = useState('AMPUL');
  const [newStandar, setNewStandar] = useState('1');

  const selectedRoom: TroleyRoom | null = useMemo(
    () => TROLEY_ROOMS.find((r) => r.id === selectedRoomId) || null,
    [selectedRoomId]
  );

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return TROLEY_ROOMS.filter((room) =>
      typeFilter === 'ALL' ? true : room.tipe === typeFilter
    ).filter((room) => {
      if (!q) return true;
      return (
        room.nama.toLowerCase().includes(q) ||
        room.tabelLabel.toLowerCase().includes(q) ||
        room.items.some((i) => i.namaBarang.toLowerCase().includes(q))
      );
    });
  }, [typeFilter, roomSearch]);

  const getRoomState = (roomId: string): TroleyRoomState => {
    return store[roomId] || createEmptyRoomState();
  };

  const getCombinedItems = (room: TroleyRoom, state: TroleyRoomState): CombinedTroleyItem[] => {
    const base: CombinedTroleyItem[] = room.items.map((item) => ({
      key: item.itemKey,
      laci: item.laci,
      namaBarang: item.namaBarang,
      satuan: item.satuan,
      standar: item.standar,
      isCustom: false,
    }));
    const extras: CombinedTroleyItem[] = (state.customItems || []).map((c) => ({
      key: c.id,
      laci: c.laci,
      namaBarang: c.namaBarang,
      satuan: c.satuan,
      standar: c.standar,
      isCustom: true,
    }));
    return [...base, ...extras];
  };

  const getRoomSummary = (room: TroleyRoom) => {
    const state = getRoomState(room.id);
    const items = getCombinedItems(room, state);
    let filledCount = 0;
    let kurangCount = 0;
    let expCount = 0;

    items.forEach((item) => {
      const entry = state.entries[item.key];
      if (!entry) return;
      if (entry.jumlah.trim() !== '') {
        filledCount += 1;
        const num = parseStockNumber(entry.jumlah);
        if (num !== null && num < item.standar) kurangCount += 1;
      }
      const st = getExpiryStatus(entry.exp);
      if (st === 'expired' || st === 'near') expCount += 1;
    });

    return {
      totalItems: items.length,
      filledCount,
      kurangCount,
      expCount,
      updatedAtMs: state.updatedAtMs,
    };
  };

  const updateRoomState = (
    roomId: string,
    updater: (prev: TroleyRoomState) => TroleyRoomState
  ) => {
    const prev = store[roomId] || createEmptyRoomState();
    const nextRoom: TroleyRoomState = {
      ...updater(prev),
      updatedAtMs: Date.now(),
    };
    onUpdateStore({
      ...store,
      [roomId]: nextRoom,
    });
  };

  const handleOpenRoom = (room: TroleyRoom) => {
    setSelectedRoomId(room.id);
    setLaciFilter('ALL');
    setItemSearch('');
    setViewMode('form');
    setAddOpen(false);
    setNewLaci(room.laciList[0] || '');
  };

  const handleEntryChange = (
    roomId: string,
    itemKey: string,
    patch: Partial<TroleyItemEntry>
  ) => {
    updateRoomState(roomId, (prev) => {
      const current = prev.entries[itemKey] || {
        jumlah: '',
        noBatch: '',
        exp: '',
        ket: '',
      };
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [itemKey]: { ...current, ...patch },
        },
      };
    });
  };

  const handleFillAllStandard = (room: TroleyRoom) => {
    const state = getRoomState(room.id);
    const items = getCombinedItems(room, state);
    updateRoomState(room.id, (prev) => {
      const nextEntries = { ...prev.entries };
      items.forEach((item) => {
        const curr = nextEntries[item.key] || {
          jumlah: '',
          noBatch: '',
          exp: '',
          ket: '',
        };
        nextEntries[item.key] = { ...curr, jumlah: String(item.standar) };
      });
      return { ...prev, entries: nextEntries };
    });
    onNotify(`Semua jumlah ${room.nama} diisi sesuai standar.`, 'success');
  };

  const handleClearCounts = (room: TroleyRoom) => {
    updateRoomState(room.id, (prev) => {
      const nextEntries: Record<string, TroleyItemEntry> = {};
      Object.entries(prev.entries).forEach(([k, v]) => {
        nextEntries[k] = { ...v, jumlah: '' };
      });
      return { ...prev, entries: nextEntries };
    });
    onNotify(`Kolom jumlah ${room.nama} dikosongkan.`, 'info');
  };

  const handleAddCustomItem = (room: TroleyRoom) => {
    const nama = newNama.trim();
    if (!nama) return;
    const standarNum = Math.max(0, Number(newStandar) || 0);
    const targetLaci = newLaci || room.laciList[0] || 'Tambahan';
    const custom: TroleyCustomItem = {
      id: generateSafeId('tcustom'),
      laci: targetLaci,
      namaBarang: nama.toUpperCase(),
      satuan: newSatuan.trim().toUpperCase() || 'BUAH',
      standar: standarNum,
    };
    updateRoomState(room.id, (prev) => ({
      ...prev,
      customItems: [...(prev.customItems || []), custom],
    }));
    setNewNama('');
    setNewStandar('1');
    setAddOpen(false);
    onNotify(`"${custom.namaBarang}" ditambahkan ke ${room.nama}.`, 'success');
  };

  const handleDeleteCustomItem = (room: TroleyRoom, itemKey: string) => {
    updateRoomState(room.id, (prev) => {
      const nextEntries = { ...prev.entries };
      delete nextEntries[itemKey];
      return {
        ...prev,
        customItems: (prev.customItems || []).filter((c) => c.id !== itemKey),
        entries: nextEntries,
      };
    });
    onNotify('Barang tambahan dihapus.', 'info');
  };

  const handleSaveRoom = (room: TroleyRoom) => {
    updateRoomState(room.id, (prev) => prev);
    onNotify(`Data ${room.nama} tersimpan.`, 'success');
  };

  const handleExportPdf = (room: TroleyRoom) => {
    const state = getRoomState(room.id);
    const items = getCombinedItems(room, state);
    downloadTroleyPdf({
      roomName: room.nama,
      tabelLabel: room.tabelLabel,
      petugas: state.petugas,
      noKunci: state.noKunci,
      tanggalCek: state.tanggalCek,
      rows: items.map((item) => {
        const entry = state.entries[item.key] || {
          jumlah: '',
          noBatch: '',
          exp: '',
          ket: '',
        };
        return {
          laci: item.laci,
          namaBarang: item.namaBarang,
          satuan: item.satuan,
          standar: item.standar,
          jumlah: entry.jumlah,
          exp: entry.exp,
        };
      }),
    });
  };

  const pdfModal = showPdfRef && (
    <div
      className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Pelayanan Troli Emergensi"
    >
      <div className="bg-white w-full max-w-4xl h-[85vh] rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Panduan Pelayanan Troli Emergensi RSUD Bayu Asih (PDF)
          </h3>
          <button
            type="button"
            onClick={() => setShowPdfRef(false)}
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#F1F5F9] cursor-pointer"
            aria-label="Tutup PDF"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 bg-[#F1F5F9]">
          <iframe
            src="/assets/aistudio/PANDUAN_TROLI_f6201a02.pdf"
            title="Panduan Pelayanan Troli Emergensi"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );

  // LEVEL 1: Directory of all 29 rooms
  if (!selectedRoom) {
    return (
      <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-6 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Troley Emergensi
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Daftar ruangan, nama obat/BMHP per laci, dan jumlah yang bisa diisi sesuai Panduan Troli Emergensi RSUD Bayu Asih 2025.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPdfRef(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Panduan Asli
          </button>
        </div>

        {/* Filter & Search */}
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter('ALL')}
              className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap tabular-nums ${
                typeFilter === 'ALL'
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              Semua ({TROLEY_ROOMS.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('troli')}
              className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap tabular-nums ${
                typeFilter === 'troli'
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              Troli Ruangan (27)
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('tas')}
              className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap tabular-nums ${
                typeFilter === 'tas'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              Tas Emergensi (2)
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Cari ruangan atau nama obat..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E]"
            />
          </div>
        </div>

        {/* Rooms Grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredRooms.map((room) => {
            const sum = getRoomSummary(room);
            const hasFilled = sum.filledCount > 0;
            const isTas = room.tipe === 'tas';
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => handleOpenRoom(room)}
                className="group text-left bg-white border border-[#E2E8F0] hover:border-[#0F766E] rounded-lg p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                      isTas
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : hasFilled
                          ? 'bg-[#F0FDFA] text-[#0F766E]'
                          : 'bg-[#F1F5F9] text-[#64748B] group-hover:bg-[#F0FDFA] group-hover:text-[#0F766E]'
                    }`}
                  >
                    <BriefcaseMedical className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-bold text-[#0F172A] leading-snug group-hover:text-[#0F766E] transition-colors">
                      {room.nama}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      {room.tabelLabel} · {sum.totalItems} item · {sum.filledCount}/{sum.totalItems} diisi
                    </p>
                    {(sum.kurangCount > 0 || sum.expCount > 0) && (
                      <div className="mt-1 flex items-center gap-2.5 text-[11px] font-mono tabular-nums font-semibold">
                        {sum.kurangCount > 0 && (
                          <span className="text-[#B91C1C]">Kurang: {sum.kurangCount}</span>
                        )}
                        {sum.expCount > 0 && (
                          <span className="text-[#A16207]">Exp/Dekat: {sum.expCount}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                  <span className="font-mono tabular-nums">
                    {sum.updatedAtMs
                      ? `Update: ${formatTimestampId(sum.updatedAtMs)}`
                      : 'Belum dicek'}
                  </span>
                  <span className="font-semibold text-[#0F766E] group-hover:underline">
                    Buka
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {pdfModal}
      </div>
    );
  }

  // LEVEL 2: Room Checklist & Editable Quantities
  const roomState = getRoomState(selectedRoom.id);
  const allItems = getCombinedItems(selectedRoom, roomState);
  const q = itemSearch.trim().toLowerCase();

  const visibleItems = allItems
    .filter((item) => (laciFilter === 'ALL' ? true : item.laci === laciFilter))
    .filter((item) => {
      if (!q) return true;
      return (
        item.namaBarang.toLowerCase().includes(q) ||
        item.laci.toLowerCase().includes(q) ||
        item.satuan.toLowerCase().includes(q)
      );
    });

  const groupedVisible = new Map<string, CombinedTroleyItem[]>();
  visibleItems.forEach((item) => {
    if (!groupedVisible.has(item.laci)) groupedVisible.set(item.laci, []);
    groupedVisible.get(item.laci)!.push(item);
  });

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-6 pb-16">
      {/* Toolbar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <nav
            aria-label="Breadcrumb troley emergensi"
            className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[#64748B]"
          >
            <button
              type="button"
              onClick={() => setSelectedRoomId(null)}
              className="text-[#0F766E] hover:underline cursor-pointer"
            >
              Semua Ruangan
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
            <span className="text-[#0F172A] font-semibold">{selectedRoom.nama}</span>
          </nav>

          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {selectedRoom.nama}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Standar acuan <strong>{selectedRoom.tabelLabel}</strong> ({allItems.length} item).{' '}
            {viewMode === 'form'
              ? 'Isi jumlah dan expired date ke bawah; hasil otomatis tersusun ke tabel.'
              : 'Preview tabel otomatis sesuai isian terakhir — siap cetak atau unduh PDF.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedRoomId(null)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Daftar Ruangan
          </button>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'form' ? 'preview' : 'form'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap border transition-colors ${
              viewMode === 'preview'
                ? 'bg-[#0F172A] text-white border-[#0F172A] hover:bg-[#1E293B]'
                : 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] hover:bg-[#CCFBF1]/70'
            }`}
          >
            {viewMode === 'preview' ? (
              <>
                <ClipboardEdit className="w-3.5 h-3.5" />
                Kembali ke Isian
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                Preview Tabel
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowPdfRef(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Panduan
          </button>
          <button
            type="button"
            onClick={() => handleExportPdf(selectedRoom)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-md cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
          <button
            type="button"
            onClick={() => handleSaveRoom(selectedRoom)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan
          </button>
        </div>
      </div>

      {/* Room Metadata Inputs */}
      <div className="no-print mt-4 bg-white border border-[#E2E8F0] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] uppercase tracking-wide mb-1">
            Tanggal Cek
          </span>
          <input
            type="date"
            value={roomState.tanggalCek}
            onChange={(e) =>
              updateRoomState(selectedRoom.id, (prev) => ({
                ...prev,
                tanggalCek: e.target.value,
              }))
            }
            className="w-full h-9 px-3 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] uppercase tracking-wide mb-1">
            No. Kunci Segel
          </span>
          <input
            type="text"
            value={roomState.noKunci}
            onChange={(e) =>
              updateRoomState(selectedRoom.id, (prev) => ({
                ...prev,
                noKunci: e.target.value.toUpperCase(),
              }))
            }
            placeholder="Contoh: K-024"
            className="w-full h-9 px-3 text-xs font-mono uppercase bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] uppercase tracking-wide mb-1">
            Nama Petugas
          </span>
          <input
            type="text"
            value={roomState.petugas}
            onChange={(e) =>
              updateRoomState(selectedRoom.id, (prev) => ({
                ...prev,
                petugas: e.target.value,
              }))
            }
            placeholder="Nama petugas farmasi / perawat"
            className="w-full h-9 px-3 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
          />
        </label>
      </div>

      {/* Filter Tabs + Quick Actions */}
      <div className="no-print mt-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLaciFilter('ALL')}
            className={`px-2.5 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap ${
              laciFilter === 'ALL'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            Semua ({allItems.length})
          </button>
          {selectedRoom.laciList.map((laci) => {
            const count = allItems.filter((i) => i.laci === laci).length;
            return (
              <button
                key={laci}
                type="button"
                onClick={() => setLaciFilter(laci)}
                title={laci}
                className={`px-2.5 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap ${
                  laciFilter === laci
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                {getShortLaciLabel(laci)} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-52">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Cari obat..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <button
            type="button"
            onClick={() => handleFillAllStandard(selectedRoom)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1]/60 rounded-md cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Isi Sesuai Standar
          </button>
          <button
            type="button"
            onClick={() => handleClearCounts(selectedRoom)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Eraser className="w-3.5 h-3.5" />
            Kosongkan
          </button>
          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Barang
          </button>
        </div>
      </div>

      {/* Inline Add Custom Item Drawer */}
      {addOpen && (
        <div className="no-print mt-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg p-4 flex flex-col md:flex-row md:items-end gap-3">
          <label className="block md:w-52">
            <span className="block text-[11px] font-semibold text-[#475569] mb-1">
              Laci / Kategori
            </span>
            <select
              value={newLaci || selectedRoom.laciList[0]}
              onChange={(e) => setNewLaci(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
            >
              {selectedRoom.laciList.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="block flex-1">
            <span className="block text-[11px] font-semibold text-[#475569] mb-1">
              Nama Obat / BMHP
            </span>
            <input
              type="text"
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              placeholder="Contoh: ADRENALIN 1mg/mL"
              className="w-full h-9 px-3 text-xs bg-white border border-[#CBD5E1] rounded-md"
            />
          </label>
          <label className="block w-full md:w-28">
            <span className="block text-[11px] font-semibold text-[#475569] mb-1">
              Satuan
            </span>
            <input
              type="text"
              value={newSatuan}
              onChange={(e) => setNewSatuan(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
            />
          </label>
          <label className="block w-full md:w-24">
            <span className="block text-[11px] font-semibold text-[#475569] mb-1">
              Standar
            </span>
            <input
              type="number"
              min={0}
              value={newStandar}
              onChange={(e) => setNewStandar(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md"
            />
          </label>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleAddCustomItem(selectedRoom)}
              disabled={!newNama.trim()}
              className="h-9 px-4 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md cursor-pointer"
            >
              Tambahkan
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="h-9 px-3 text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* MODE 1: Vertical Stacked Input Form (Isian ke Bawah) */}
      {viewMode === 'form' && (
        <div className="no-print mt-5 space-y-6">
          {Array.from(groupedVisible.entries()).map(([laci, items]) => (
            <section key={`form-group-${laci}`}>
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#F1F5F9] border border-[#CBD5E1] rounded-t-lg">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                  {laci}
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#475569]">
                  {items.length} item
                </span>
              </div>

              <div className="divide-y divide-[#E2E8F0] border-x border-b border-[#CBD5E1] rounded-b-lg bg-white overflow-hidden">
                {items.map((item, idx) => {
                  const entry = roomState.entries[item.key] || {
                    jumlah: '',
                    noBatch: '',
                    exp: '',
                    ket: '',
                  };
                  const expStatus = getExpiryStatus(entry.exp);

                  return (
                    <div
                      key={item.key}
                      className={`p-4 space-y-3 transition-colors ${
                        expStatus === 'expired'
                          ? 'bg-[#FEF2F2]/75'
                          : expStatus === 'near'
                            ? 'bg-[#FEFCE8]/75'
                            : 'bg-white'
                      }`}
                    >
                      {/* Baris 1: Nama Obat / Barang - Satuan */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex items-baseline gap-2">
                          <span className="text-xs font-mono tabular-nums text-[#64748B] shrink-0">
                            {idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-[#0F172A] leading-snug">
                              {item.namaBarang}
                            </span>
                            {item.isCustom && (
                              <span className="ml-2 text-[11px] font-semibold text-[#0F766E]">
                                (tambahan)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-[#475569] uppercase tracking-wide bg-[#F1F5F9] px-2.5 py-1 rounded">
                            {item.satuan}
                          </span>
                          {item.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomItem(selectedRoom, item.key)}
                              title="Hapus barang tambahan"
                              className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Baris 2: Standar (Baku / Read-Only) - Jumlah */}
                      <div className="grid grid-cols-2 gap-3 max-w-xl">
                        <div>
                          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mb-1">
                            <Lock className="w-3 h-3" />
                            <span>Standar (Baku)</span>
                          </div>
                          <div
                            aria-label={`Standar ${item.namaBarang}`}
                            className="h-10 px-3 flex items-center justify-between bg-[#F1F5F9] border border-[#CBD5E1] rounded-md text-sm font-mono font-bold tabular-nums text-[#334155] select-none cursor-not-allowed"
                          >
                            <span>{item.standar}</span>
                            <span className="text-[11px] font-sans font-medium text-[#64748B]">
                              {item.satuan}
                            </span>
                          </div>
                        </div>

                        <label className="block">
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#0F766E] mb-1">
                            Jumlah
                          </span>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            aria-label={`Jumlah ${item.namaBarang}`}
                            value={entry.jumlah}
                            onChange={(e) =>
                              handleEntryChange(selectedRoom.id, item.key, {
                                jumlah: e.target.value,
                              })
                            }
                            placeholder="Isi jumlah..."
                            className="w-full h-10 px-3 text-sm font-mono font-semibold tabular-nums bg-white border border-[#94A3B8] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-sans placeholder:font-normal focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
                          />
                        </label>
                      </div>

                      {/* Baris 3: Expired Date */}
                      <div className="max-w-xl">
                        <label className="block">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                              Expired Date
                            </span>
                            {expStatus === 'expired' && (
                              <span className="text-[11px] font-bold text-[#991B1B]">
                                Expired (≤ 2026)
                              </span>
                            )}
                            {expStatus === 'near' && (
                              <span className="text-[11px] font-bold text-[#854D0E]">
                                Mendekati Expired (Jan–Jun 2027)
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            aria-label={`Expired date ${item.namaBarang}`}
                            value={entry.exp}
                            onChange={(e) =>
                              handleEntryChange(selectedRoom.id, item.key, {
                                exp: e.target.value,
                              })
                            }
                            placeholder="DD/MM/YYYY atau MM/YYYY"
                            className={`w-full h-10 px-3 text-sm font-mono tabular-nums rounded-md border focus:outline-none focus:ring-2 ${
                              expStatus === 'expired'
                                ? 'bg-[#FEE2E2] border-[#F87171] text-[#991B1B] font-bold focus:ring-[#DC2626]/25'
                                : expStatus === 'near'
                                  ? 'bg-[#FEF9C3] border-[#FACC15] text-[#854D0E] font-bold focus:ring-[#CA8A04]/25'
                                  : 'bg-white border-[#CBD5E1] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:ring-[#0F766E]/20'
                            }`}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {/* Bottom Preview Shortcut */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setViewMode('preview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1]/70 rounded-md cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              Preview Hasil Tabel
            </button>
            <button
              type="button"
              onClick={() => handleSaveRoom(selectedRoom)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Simpan
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: Auto-Populated Table Preview (always used for printing) */}
      <article
        className={`print-blanko-container mt-4 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden ${
          viewMode === 'preview' ? 'block' : 'hidden print-only'
        }`}
      >
        <header className="px-5 pt-5 pb-3 border-b border-[#E2E8F0] print:px-0 print:pt-0 print:border-none">
          <h2 className="text-lg font-black uppercase text-[#0F172A] print:text-black">
            DAFTAR CEK TROLI EMERGENSI — {selectedRoom.nama}
          </h2>
          <p className="mt-1 text-xs font-semibold text-[#475569] print:text-black">
            Acuan: {selectedRoom.tabelLabel} | Tanggal Cek: {roomState.tanggalCek || '-'} | No. Kunci: {roomState.noKunci || '-'} | Petugas: {roomState.petugas || '-'}
          </p>
        </header>

        <div className="overflow-x-auto">
          <table className="print-blanko-table w-full border-collapse text-left min-w-[640px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] font-semibold tracking-wide text-[#475569] uppercase">
                <th className="w-10 px-2 py-2.5 text-center border-r border-[#E2E8F0]">No</th>
                <th className="min-w-[260px] px-3 py-2.5 border-r border-[#E2E8F0]">Nama Obat / BMHP</th>
                <th className="w-24 px-2 py-2.5 text-center border-r border-[#E2E8F0]">Satuan</th>
                <th className="w-24 px-2 py-2.5 text-center border-r border-[#E2E8F0]">Standar</th>
                <th className="w-24 px-2 py-2.5 text-center border-r border-[#E2E8F0]">Jumlah</th>
                <th className="w-44 px-2 py-2.5 text-center">Expired Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {Array.from(groupedVisible.entries()).map(([laci, items]) => (
                <Fragment key={`preview-group-${laci}`}>
                  <tr className="bg-[#F1F5F9]">
                    <td
                      colSpan={6}
                      className="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-[#0F172A] border-y border-[#CBD5E1]"
                    >
                      {laci}
                    </td>
                  </tr>
                  {items.map((item, idx) => {
                    const entry = roomState.entries[item.key] || {
                      jumlah: '',
                      noBatch: '',
                      exp: '',
                      ket: '',
                    };
                    const expStatus = getExpiryStatus(entry.exp);

                    return (
                      <tr
                        key={`preview-${item.key}`}
                        className={
                          expStatus === 'expired'
                            ? 'exp-row-red bg-[#FEE2E2]/70'
                            : expStatus === 'near'
                              ? 'exp-row-yellow bg-[#FEF9C3]/70'
                              : 'bg-white'
                        }
                      >
                        <td className="px-2 py-2 text-center font-mono tabular-nums text-[#64748B] border-r border-[#E2E8F0]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2 font-medium text-[#0F172A] border-r border-[#E2E8F0]">
                          {item.namaBarang}
                          {item.isCustom && (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#0F766E]">
                              (tambahan)
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center text-[#475569] border-r border-[#E2E8F0]">
                          {item.satuan}
                        </td>
                        <td className="px-2 py-2 text-center font-mono font-semibold tabular-nums text-[#0F172A] border-r border-[#E2E8F0]">
                          {item.standar}
                        </td>
                        <td className="px-2 py-2 text-center font-mono font-bold tabular-nums text-[#0F172A] border-r border-[#E2E8F0]">
                          {entry.jumlah !== '' ? entry.jumlah : '-'}
                        </td>
                        <td
                          className={`px-2 py-2 text-center font-mono tabular-nums ${
                            expStatus === 'expired'
                              ? 'exp-cell-red bg-[#FECACA] text-[#991B1B] font-bold'
                              : expStatus === 'near'
                                ? 'exp-cell-yellow bg-[#FEF08A] text-[#854D0E] font-bold'
                                : 'text-[#0F172A]'
                          }`}
                        >
                          {entry.exp ? formatExpDisplay(entry.exp) : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {pdfModal}
    </div>
  );
}
