import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { DEPO_PRESETS, PABRIK_PRESETS } from '../data/medicineCatalog';
import {
  BLUEPRINT_LIMITS,
  SUMBER_BARANG_OPTIONS,
  getSumberBarangCode,
  normalizeSumberBarang,
  type DraftEntryRow,
  type Medicine,
  type SessionHeaderDraft,
  type SumberBarang,
} from '../types/stockOpname';
import {
  computeAutoKeterangan,
  downloadStockOpnameCsv,
  formatExpDisplay,
  formatNumber,
  formatSelisih,
  generateSafeId,
  getExpiryStatus,
  getRowMetrics,
  parseStockNumber,
} from '../lib/utils';

interface FormIsianViewProps {
  medicines: Medicine[];
  header: SessionHeaderDraft;
  onChangeHeader: (patch: Partial<SessionHeaderDraft>) => void;
  entries: DraftEntryRow[];
  onAddEntry: (entry: DraftEntryRow) => void;
  onUpdateEntry: (entry: DraftEntryRow) => void;
  onDeleteEntry: (rowId: string) => void;
  onClearAllEntries: () => void;
  onOpenRekap: () => void;
  onSaveDraft: () => void;
  onNewSession: () => void;
  activeSessionId: string | null;
  isDirty: boolean;
  isSaving: boolean;
}

export function FormIsianView({
  medicines,
  header,
  onChangeHeader,
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onClearAllEntries,
  onOpenRekap,
  onSaveDraft,
  onNewSession,
  activeSessionId,
  isDirty,
  isSaving,
}: FormIsianViewProps) {

  // Form state matching exact requested order
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [namaObat, setNamaObat] = useState('');
  const [namaPabrik, setNamaPabrik] = useState('');
  const [noBatch, setNoBatch] = useState('');
  const [stockFisik, setStockFisik] = useState('');
  const [stockKom, setStockKom] = useState('');
  const [exp, setExp] = useState('');
  const [ket, setKet] = useState('');
  const [sumberBarang, setSumberBarang] = useState<SumberBarang>('REGULER');
  const [tableFilter, setTableFilter] = useState<'ALL' | SumberBarang>('ALL');
  const [formError, setFormError] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Instant autocomplete state for NAMA OBAT
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const namaObatInputRef = useRef<HTMLInputElement>(null);
  const namaPabrikInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Filter master data immediately as user types
  const suggestions = useMemo(() => {
    const q = namaObat.trim().toLowerCase();
    if (!q) return medicines.slice(0, 10);
    const startsWith: Medicine[] = [];
    const containsName: Medicine[] = [];
    const containsBrand: Medicine[] = [];

    for (const m of medicines) {
      const nameLow = m.namaObat.toLowerCase();
      const brandLow = (m.namaDagang || '').toLowerCase();
      if (nameLow.startsWith(q)) {
        startsWith.push(m);
      } else if (nameLow.includes(q)) {
        containsName.push(m);
      } else if (brandLow.includes(q)) {
        containsBrand.push(m);
      }
      if (startsWith.length + containsName.length + containsBrand.length >= 25) break;
    }

    return [...startsWith, ...containsName, ...containsBrand].slice(0, 15);
  }, [medicines, namaObat]);

  // Reset highlight when suggestions change
  useEffect(() => {
    setHighlightedIdx(0);
  }, [namaObat]);

  // Close autocomplete on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Auto-calculate SELISIH = STOCK FISIK - STOCK KOMPUTER
  const hasStockInput = stockFisik.trim() !== '' || stockKom.trim() !== '';
  const fisikNum = parseStockNumber(stockFisik) ?? 0;
  const komNum = parseStockNumber(stockKom) ?? 0;
  const selisihVal = hasStockInput ? Math.round((fisikNum - komNum) * 100) / 100 : null;
  const inputExpStatus = getExpiryStatus(exp);

  // Automatically sync KETERANGAN: "+" if FISIK > KOM, "-" if FISIK < KOM
  const handleStockFisikChange = (nextVal: string) => {
    setStockFisik(nextVal);
    if (nextVal.trim() !== '' || stockKom.trim() !== '') {
      const f = parseStockNumber(nextVal) ?? 0;
      const k = parseStockNumber(stockKom) ?? 0;
      setKet(computeAutoKeterangan(f, k));
    } else {
      setKet('');
    }
  };

  const handleStockKomChange = (nextVal: string) => {
    setStockKom(nextVal);
    if (stockFisik.trim() !== '' || nextVal.trim() !== '') {
      const f = parseStockNumber(stockFisik) ?? 0;
      const k = parseStockNumber(nextVal) ?? 0;
      setKet(computeAutoKeterangan(f, k));
    } else {
      setKet('');
    }
  };

  const handleSelectSuggestion = (med: Medicine) => {
    setSelectedMedicine(med);
    setNamaObat(med.namaObat);
    if (med.namaPabrik) setNamaPabrik(med.namaPabrik);
    if (med.defaultNoBatch && !noBatch) setNoBatch(med.defaultNoBatch);
    if (med.defaultExp && !exp) setExp(med.defaultExp);
    if (med.defaultStockKom !== undefined && !stockKom) {
      handleStockKomChange(String(med.defaultStockKom));
    }
    setShowSuggestions(false);
    setFormError('');
    window.setTimeout(() => namaPabrikInputRef.current?.focus(), 10);
  };

  const handleNamaObatKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter' && showSuggestions && suggestions[highlightedIdx]) {
      // Only select suggestion if text doesn't already exactly match
      if (namaObat.trim().toLowerCase() !== suggestions[highlightedIdx].namaObat.toLowerCase()) {
        e.preventDefault();
        handleSelectSuggestion(suggestions[highlightedIdx]);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const resetForm = () => {
    setEditingRowId(null);
    setSelectedMedicine(null);
    setNamaObat('');
    setNamaPabrik('');
    setNoBatch('');
    setStockFisik('');
    setStockKom('');
    setExp('');
    setKet('');
    setFormError('');
    setShowSuggestions(false);
    window.setTimeout(() => namaObatInputRef.current?.focus(), 10);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = namaObat.trim();
    if (!trimmedName) {
      setFormError('Nama obat wajib diisi.');
      namaObatInputRef.current?.focus();
      return;
    }
    if (stockFisik.trim() === '' && stockKom.trim() === '') {
      setFormError('Isi minimal Stock Fisik atau Stock Komputer.');
      return;
    }

    const fVal = parseStockNumber(stockFisik) ?? 0;
    const kVal = parseStockNumber(stockKom) ?? 0;
    const autoSign = computeAutoKeterangan(fVal, kVal);
    const finalKet = ket.trim() !== '' ? ket.trim() : autoSign;

    const matchedMed =
      selectedMedicine && selectedMedicine.namaObat === trimmedName
        ? selectedMedicine
        : medicines.find((m) => m.namaObat.toLowerCase() === trimmedName.toLowerCase()) || null;

    const entry: DraftEntryRow = {
      rowId: editingRowId || generateSafeId('row'),
      medicineId: matchedMed?.id || generateSafeId('med'),
      namaObat: trimmedName.slice(0, BLUEPRINT_LIMITS.NAMA_OBAT_MAX),
      namaPabrik: namaPabrik.trim().slice(0, BLUEPRINT_LIMITS.NAMA_PABRIK_MAX),
      kategori: matchedMed?.kategori || 'Lainnya',
      satuan: matchedMed?.satuan || 'Tablet',
      noBatch: noBatch.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.NO_BATCH_MAX),
      stockFisik: String(fVal),
      stockKom: String(kVal),
      exp: exp.trim().slice(0, BLUEPRINT_LIMITS.EXP_MAX),
      ket: finalKet.slice(0, BLUEPRINT_LIMITS.KET_MAX),
      sumberBarang,
    };

    if (editingRowId) {
      onUpdateEntry(entry);
    } else {
      onAddEntry(entry);
    }
    resetForm();
  };

  const handleStartEdit = (row: DraftEntryRow) => {
    setEditingRowId(row.rowId);
    setSelectedMedicine(medicines.find((m) => m.id === row.medicineId) || null);
    setNamaObat(row.namaObat);
    setNamaPabrik(row.namaPabrik);
    setNoBatch(row.noBatch);
    setStockFisik(row.stockFisik);
    setStockKom(row.stockKom);
    setExp(row.exp);
    setKet(row.ket);
    setSumberBarang(normalizeSumberBarang(row.sumberBarang));
    setFormError('');
    setShowSuggestions(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => namaObatInputRef.current?.focus(), 100);
  };

  const categoryCounts = useMemo(() => {
    const counts = { REGULER: 0, APBD: 0, HIBAH: 0 };
    entries.forEach((row) => {
      counts[normalizeSumberBarang(row.sumberBarang)] += 1;
    });
    return counts;
  }, [entries]);

  const visibleEntries = useMemo(() => {
    if (tableFilter === 'ALL') return entries;
    return entries.filter((row) => normalizeSumberBarang(row.sumberBarang) === tableFilter);
  }, [entries, tableFilter]);

  const summary = useMemo(() => {
    let sesuai = 0;
    let kurang = 0;
    let lebih = 0;
    visibleEntries.forEach((row) => {
      const { selisih } = getRowMetrics(row);
      if (selisih === 0) sesuai += 1;
      else if (selisih < 0) kurang += 1;
      else lebih += 1;
    });
    return { total: visibleEntries.length, sesuai, kurang, lebih };
  }, [visibleEntries]);

  const handleExportCsv = () => {
    downloadStockOpnameCsv({
      periode: header.periode || '-',
      depo: header.depo || '-',
      kategori: tableFilter === 'ALL' ? (header.kategori || 'SEMUA') : tableFilter,
      petugas: header.petugas || '',
      items: visibleEntries.map((row) => {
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
    });
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 pb-20">
      {/* Compact Header & Account Info */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Stock Opname Obat
          </h1>
          <p className="mt-0.5 text-sm text-[#475569]">
            Master data: <span className="font-medium text-[#0F172A]">{medicines.length} obat</span> dari Formularium RSUD Bayu Asih 2025/2026. Ketik nama obat, lalu tekan Enter untuk memasukkan ke data SO.
          </p>
        </div>

        {activeSessionId && (
          <div className="flex items-center gap-3 text-xs text-[#64748B] whitespace-nowrap shrink-0">
            <span className="font-semibold text-[#0F766E]">
              Mengedit Rekapan
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onNewSession}
              className="text-[#0F172A] hover:underline font-medium cursor-pointer"
            >
              Input Baru
            </button>
          </div>
        )}
      </div>

      {/* Compact Blanko Identity Row: Periode, Depo/Unit, Nama Petugas, Kategori */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] mb-1">
            Periode
          </span>
          <input
            type="text"
            value={header.periode}
            maxLength={BLUEPRINT_LIMITS.PERIODE_MAX}
            onChange={(e) => onChangeHeader({ periode: e.target.value })}
            placeholder="Desember 2026"
            className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] mb-1">
            Depo / Unit
          </span>
          <select
            value={DEPO_PRESETS.includes(header.depo) ? header.depo : DEPO_PRESETS[6]}
            onChange={(e) => onChangeHeader({ depo: e.target.value })}
            className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E] cursor-pointer"
          >
            {DEPO_PRESETS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] mb-1">
            Nama Petugas
          </span>
          <input
            type="text"
            value={header.petugas}
            maxLength={BLUEPRINT_LIMITS.PETUGAS_MAX}
            onChange={(e) => onChangeHeader({ petugas: e.target.value })}
            placeholder="Nama petugas"
            className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold text-[#475569] mb-1">
            Kategori (Folder dalam Depo)
          </span>
          <input
            type="text"
            list="kategori-folder-presets"
            value={header.kategori}
            maxLength={BLUEPRINT_LIMITS.KATEGORI_MAX}
            onChange={(e) => onChangeHeader({ kategori: e.target.value.toUpperCase() })}
            placeholder="Mis. TABLET, INJEKSI, ALKES"
            className="w-full h-9 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F766E]"
          />
          <datalist id="kategori-folder-presets">
            <option value="OBAT TABLET" />
            <option value="OBAT INJEKSI" />
            <option value="OBAT SIRUP" />
            <option value="OBAT LUAR" />
            <option value="CAIRAN INFUS" />
            <option value="NARKOTIKA & PSIKOTROPIKA" />
            <option value="OBAT MATA & THT" />
            <option value="ALKES / BHP" />
            <option value="VAKSIN & SERUM" />
            <option value="UMUM" />
          </datalist>
        </label>
      </div>

      {/* Simple Entry Form Card */}
      <form
        onSubmit={handleSubmit}
        aria-label="Form isian obat stock opname"
        className="mt-5 bg-white border border-[#CBD5E1] rounded-lg p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-[#0F172A]">
            {editingRowId ? 'Sunting Baris Obat' : 'Form Isian Obat'}
          </h2>
            {editingRowId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Batal Sunting
              </button>
            )}
          </div>

          {formError && (
            <div className="mb-4 px-3 py-2 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {formError}
            </div>
          )}

          {/* Row 1: NAMA OBAT (full width autocomplete), NAMA PABRIK, NO BATCH */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div ref={dropdownRef} className="md:col-span-6 relative">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  NAMA OBAT *
                </span>
                <input
                  ref={namaObatInputRef}
                  type="text"
                  autoComplete="off"
                  value={namaObat}
                  maxLength={BLUEPRINT_LIMITS.NAMA_OBAT_MAX}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setNamaObat(e.target.value);
                    setSelectedMedicine(null);
                    setShowSuggestions(true);
                    setFormError('');
                  }}
                  onKeyDown={handleNamaObatKeyDown}
                  placeholder="Ketik nama obat atau merek (mis. Parasetamol, Sanmol, Kalnex)..."
                  className="w-full h-11 px-3.5 text-sm bg-white border border-[#94A3B8] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </label>

              {/* Live Autocomplete Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <ul
                  role="listbox"
                  aria-label="Saran nama obat Formularium RSUD Bayu Asih"
                  className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-72 overflow-y-auto bg-white border border-[#CBD5E1] rounded-md shadow-lg divide-y divide-[#F1F5F9]"
                >
                  {suggestions.map((med, idx) => {
                    const active = idx === highlightedIdx;
                    return (
                      <li key={med.id} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectSuggestion(med)}
                          onMouseEnter={() => setHighlightedIdx(idx)}
                          className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                            active ? 'bg-[#F0FDFA]' : 'hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-[#0F172A]">
                              {med.namaObat}
                            </span>
                            <span className="text-[11px] font-mono text-[#64748B] whitespace-nowrap shrink-0">
                              {med.satuan}
                              {med.statusFornas ? ` · ${med.statusFornas}` : ''}
                            </span>
                          </div>
                          {med.namaDagang && (
                            <div className="mt-0.5 text-[11px] text-[#64748B] truncate">
                              {med.namaDagang}
                            </div>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {showSuggestions && namaObat.trim() !== '' && suggestions.length === 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 px-3.5 py-3 bg-white border border-[#CBD5E1] rounded-md shadow-lg text-xs text-[#64748B]">
                  Tidak ada di master formularium. Tekan lanjut untuk tetap menggunakan nama &ldquo;{namaObat.trim()}&rdquo;.
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  NAMA PABRIK
                </span>
                <input
                  ref={namaPabrikInputRef}
                  type="text"
                  list="pabrik-presets"
                  value={namaPabrik}
                  maxLength={BLUEPRINT_LIMITS.NAMA_PABRIK_MAX}
                  onChange={(e) => setNamaPabrik(e.target.value)}
                  placeholder="Contoh: Kimia Farma"
                  className="w-full h-11 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
                <datalist id="pabrik-presets">
                  {PABRIK_PRESETS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="md:col-span-3">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  NO BATCH
                </span>
                <input
                  type="text"
                  value={noBatch}
                  maxLength={BLUEPRINT_LIMITS.NO_BATCH_MAX}
                  onChange={(e) => setNoBatch(e.target.value.toUpperCase())}
                  placeholder="Contoh: B250912"
                  className="w-full h-11 px-3 text-sm font-mono uppercase bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] placeholder:normal-case focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </label>
            </div>
          </div>

          {/* Row 2: STOCK FISIK, STOCK KOMPUTER, SELISIH (auto), EXPIRED DATE, KETERANGAN (auto +/-) */}
          <div className="mt-4 grid grid-cols-2 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  STOCK FISIK *
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={stockFisik}
                  onChange={(e) => handleStockFisikChange(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 text-right text-base font-mono font-semibold tabular-nums bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </label>
            </div>

            <div className="md:col-span-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  STOCK KOMPUTER *
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={stockKom}
                  onChange={(e) => handleStockKomChange(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 text-right text-base font-mono tabular-nums bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </label>
            </div>

            <div className="md:col-span-2">
              <div className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  SELISIH (FISIK - KOM)
                </span>
                <div
                  aria-live="polite"
                  className={`w-full h-11 px-3 flex items-center justify-end font-mono text-base font-bold tabular-nums rounded-md border ${
                    selisihVal === null
                      ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
                      : selisihVal > 0
                        ? 'bg-[#F0F9FF] border-[#BAE6FD] text-[#0369A1]'
                        : selisihVal < 0
                          ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                          : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                  }`}
                >
                  {selisihVal === null ? '0' : formatSelisih(selisihVal)}
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  EXPIRED DATE
                </span>
                <input
                  type="text"
                  value={exp}
                  maxLength={BLUEPRINT_LIMITS.EXP_MAX}
                  onChange={(e) => setExp(e.target.value)}
                  placeholder="Mis. 03/2027 (opsional)"
                  className={`w-full h-11 px-2.5 text-sm font-mono tabular-nums border rounded-md focus:outline-none focus:ring-2 ${
                    inputExpStatus === 'expired'
                      ? 'bg-[#FEE2E2] border-[#EF4444] text-[#991B1B] font-semibold focus:border-[#DC2626] focus:ring-[#EF4444]/20'
                      : inputExpStatus === 'near'
                        ? 'bg-[#FEF9C3] border-[#EAB308] text-[#854D0E] font-semibold focus:border-[#CA8A04] focus:ring-[#EAB308]/20'
                        : 'bg-white border-[#CBD5E1] text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-sans focus:border-[#0F766E] focus:ring-[#0F766E]/15'
                  }`}
                />
              </label>
            </div>

            <div className="col-span-2 md:col-span-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[#334155] mb-1.5">
                  KETERANGAN
                </span>
                <input
                  type="text"
                  value={ket}
                  maxLength={BLUEPRINT_LIMITS.KET_MAX}
                  onChange={(e) => setKet(e.target.value)}
                  placeholder={selisihVal === 0 ? 'Sesuai' : 'Otomatis + / -'}
                  className={`w-full h-11 px-3 text-sm font-semibold text-center bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F766E] ${
                    ket.startsWith('+')
                      ? 'text-[#0369A1]'
                      : ket.startsWith('-')
                        ? 'text-[#B91C1C]'
                        : 'text-[#0F172A]'
                  }`}
                />
              </label>
            </div>

            <div className="col-span-2 md:col-span-2">
              <button
                type="submit"
                className="w-full h-11 inline-flex items-center justify-center gap-1.5 px-4 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                <Plus className="w-4 h-4" />
                {editingRowId ? 'Update Data' : 'Tambah'}
              </button>
            </div>
          </div>

          {/* Category Toggle: R = REGULER, A = APBD, H = HIBAH */}
          <div className="mt-4 pt-3.5 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-[#334155]">
                Jenis Barang:
              </span>
              <div
                role="radiogroup"
                aria-label="Kategori sumber barang"
                className="inline-flex items-center p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-md gap-1"
              >
                {SUMBER_BARANG_OPTIONS.map((opt) => {
                  const selected = sumberBarang === opt.value;
                  const activeStyle =
                    opt.value === 'REGULER'
                      ? 'bg-[#0F766E] text-white'
                      : opt.value === 'APBD'
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-[#B45309] text-white';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSumberBarang(opt.value)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? activeStyle
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/70'
                      }`}
                    >
                      <span className="font-mono font-bold">{opt.code}</span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <span className="text-[11px] text-[#64748B]">
              R = REGULER · A = APBD · H = HIBAH (otomatis terpisah saat disimpan ke Rekapan)
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <p>
              Rumus otomatis: <span className="font-mono text-[#334155]">SELISIH = STOCK FISIK - STOCK KOMPUTER</span>. Lebih besar = <span className="font-bold text-[#0369A1]">+</span>, lebih kecil = <span className="font-bold text-[#B91C1C]">-</span>.
            </p>
            <p className="flex flex-wrap items-center gap-3">
              <span>Expired Date boleh dikosongkan atau diketik manual</span>
              <span className="inline-flex items-center gap-1 text-[#991B1B] font-medium">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#FCA5A5] border border-[#EF4444]" />
                Merah: 2026
              </span>
              <span className="inline-flex items-center gap-1 text-[#854D0E] font-medium">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#FDE047] border border-[#CA8A04]" />
                Kuning: Jan–Jun 2027
              </span>
            </p>
          </div>
        </form>

      {/* Live Data Stock Opname Table (only filled entries!) */}
      <section className="mt-7" aria-label="Data Stock Opname">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-base font-bold text-[#0F172A]">
              Data Stock Opname ({summary.total})
            </h2>
            {summary.total > 0 && (
              <div className="text-xs text-[#64748B] flex items-center gap-2 tabular-nums">
                <span className="text-[#15803D] font-medium">Sesuai: {summary.sesuai}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#B91C1C] font-medium">Kurang (-): {summary.kurang}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0369A1] font-medium">Lebih (+): {summary.lebih}</span>
                {isDirty && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#B45309]">Perubahan belum disimpan ke Rekapan</span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {entries.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={onOpenRekap}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Blanko Cetak
                </button>
                {confirmClearAll ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs">
                    <span className="text-[#B91C1C] font-medium">Kosongkan?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllEntries();
                        setConfirmClearAll(false);
                      }}
                      className="px-2 py-0.5 font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="px-1.5 py-0.5 text-[#475569] cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#64748B] hover:text-[#B91C1C] bg-white border border-[#E2E8F0] rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {entries.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Semua (${entries.length})` },
                { id: 'REGULER', label: `R · REGULER (${categoryCounts.REGULER})` },
                { id: 'APBD', label: `A · APBD (${categoryCounts.APBD})` },
                { id: 'HIBAH', label: `H · HIBAH (${categoryCounts.HIBAH})` },
              ] as const
            ).map((tab) => {
              const active = tableFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTableFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[990px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] font-semibold tracking-wide text-[#334155]">
                  <th className="w-11 px-3 py-2.5 text-center border-r border-[#E2E8F0]">NO</th>
                  <th className="min-w-[230px] px-3 py-2.5 border-r border-[#E2E8F0]">NAMA OBAT</th>
                  <th className="w-[140px] px-3 py-2.5 border-r border-[#E2E8F0]">NAMA PABRIK</th>
                  <th className="w-[115px] px-3 py-2.5 border-r border-[#E2E8F0]">NO BATCH</th>
                  <th className="w-[95px] px-3 py-2.5 text-right border-r border-[#E2E8F0]">STOCK FISIK</th>
                  <th className="w-[110px] px-3 py-2.5 text-right border-r border-[#E2E8F0]">STOCK KOMPUTER</th>
                  <th className="w-[88px] px-3 py-2.5 text-right border-r border-[#E2E8F0]">SELISIH</th>
                  <th className="w-[112px] px-3 py-2.5 text-center border-r border-[#E2E8F0]">EXPIRED DATE</th>
                  <th className="w-[100px] px-3 py-2.5 text-center border-r border-[#E2E8F0]">KETERANGAN</th>
                  <th className="w-[56px] px-2 py-2.5 text-center border-r border-[#E2E8F0]">KAT</th>
                  <th className="w-[74px] px-2 py-2.5 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {visibleEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-6 py-12 text-center text-sm text-[#64748B]"
                    >
                      {entries.length === 0 ? (
                        <>
                          Belum ada obat yang dimasukkan. Isi form di atas lalu klik <strong className="text-[#0F172A]">Tambah</strong> agar langsung masuk ke Data Stock Opname.
                        </>
                      ) : (
                        <>Belum ada obat dengan kategori <strong>{tableFilter}</strong>.</>
                      )}
                    </td>
                  </tr>
                ) : (
                  visibleEntries.map((row, idx) => {
                    const { kom, fisik, selisih } = getRowMetrics(row);
                    const expStatus = getExpiryStatus(row.exp);
                    const katCode = getSumberBarangCode(row.sumberBarang);
                    const katFull = normalizeSumberBarang(row.sumberBarang);
                    return (
                      <tr
                        key={row.rowId}
                        className={`${
                          editingRowId === row.rowId
                            ? 'bg-[#F0FDFA]'
                            : expStatus === 'expired'
                              ? 'bg-[#FEE2E2]/80 hover:bg-[#FEE2E2]'
                              : expStatus === 'near'
                                ? 'bg-[#FEF9C3]/80 hover:bg-[#FEF9C3]'
                                : 'bg-white hover:bg-[#F8FAFC]'
                        } transition-colors`}
                      >
                        <td className="px-3 py-2.5 text-center text-xs font-mono tabular-nums text-[#64748B] border-r border-[#E2E8F0]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[#0F172A] border-r border-[#E2E8F0]">
                          {row.namaObat}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-[#475569] border-r border-[#E2E8F0]">
                          {row.namaPabrik || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-mono uppercase text-[#0F172A] border-r border-[#E2E8F0]">
                          {row.noBatch || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F172A] border-r border-[#E2E8F0]">
                          {formatNumber(fisik)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569] border-r border-[#E2E8F0]">
                          {formatNumber(kom)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold tabular-nums border-r border-[#E2E8F0] ${
                            selisih > 0
                              ? 'text-[#0369A1]'
                              : selisih < 0
                                ? 'text-[#B91C1C]'
                                : 'text-[#15803D]'
                          }`}
                        >
                          {formatSelisih(selisih)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-center text-xs font-mono tabular-nums border-r border-[#E2E8F0] ${
                            expStatus === 'expired'
                              ? 'bg-[#FECACA] text-[#991B1B] font-bold'
                              : expStatus === 'near'
                                ? 'bg-[#FEF08A] text-[#854D0E] font-bold'
                                : 'text-[#334155]'
                          }`}
                        >
                          {formatExpDisplay(row.exp)}
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold border-r border-[#E2E8F0]">
                          {row.ket ? (
                            <span
                              className={
                                row.ket.startsWith('+')
                                  ? 'text-[#0369A1] text-base'
                                  : row.ket.startsWith('-')
                                    ? 'text-[#B91C1C] text-base'
                                    : 'text-[#334155] text-xs font-medium'
                              }
                            >
                              {row.ket}
                            </span>
                          ) : (
                            <span className="text-xs font-normal text-[#15803D]">Sesuai</span>
                          )}
                        </td>
                        <td
                          title={katFull}
                          className={`px-2 py-2.5 text-center text-xs font-mono font-bold border-r border-[#E2E8F0] ${
                            katCode === 'A'
                              ? 'text-[#1D4ED8]'
                              : katCode === 'H'
                                ? 'text-[#B45309]'
                                : 'text-[#0F766E]'
                          }`}
                        >
                          {katCode}
                        </td>
                        <td className="px-1.5 py-2 text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              title="Sunting baris"
                              onClick={() => handleStartEdit(row)}
                              className="p-1.5 text-[#64748B] hover:text-[#0F766E] hover:bg-[#F0FDFA] rounded cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Hapus baris"
                              onClick={() => onDeleteEntry(row.rowId)}
                              className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Save Bar below table */}
        {entries.length > 0 && (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
            <p className="text-xs text-[#64748B]">
              {activeSessionId
                ? 'Perubahan akan memperbarui rekapan ini dan tetap bisa diedit kembali.'
                : 'Klik Simpan Draft untuk menyimpan data ke menu Rekapan agar bisa dilihat atau diedit kembali.'}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenRekap}
                className="px-4 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md whitespace-nowrap cursor-pointer"
              >
                Lihat Blanko Cetak
              </button>
              <button
                type="button"
                onClick={onSaveDraft}
                disabled={isSaving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isSaving ? 'Menyimpan...' : activeSessionId ? 'Simpan Perubahan Draft' : 'Simpan Draft'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
