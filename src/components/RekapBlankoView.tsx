import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileDown,
  FileText,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { DEPO_PRESETS } from '../data/medicineCatalog';
import {
  SUMBER_BARANG_OPTIONS,
  normalizeSumberBarang,
  type DraftEntryRow,
  type SessionHeaderDraft,
  type SumberBarang,
} from '../types/stockOpname';
import {
  computeAutoKeterangan,
  downloadStockOpnameCsv,
  generateSafeId,
  getExpiryStatus,
  getRowMetrics,
  parseStockNumber,
} from '../lib/utils';
import { downloadBlankoPdf } from '../lib/exportBlankoPdf';

interface RekapBlankoViewProps {
  header: SessionHeaderDraft;
  rows: DraftEntryRow[];
  activeSessionId: string | null;
  isDirty: boolean;
  isSaving: boolean;
  onChangeHeader: (patch: Partial<SessionHeaderDraft>) => void;
  onUpdateRow: (row: DraftEntryRow) => void;
  onAddRow: (row: DraftEntryRow) => void;
  onDeleteRow: (rowId: string) => void;
  onBackToForm: () => void;
  onSaveDraft: () => void;
  onRegisterExportPdf?: (fn: (() => void) | null) => void;
}

export function RekapBlankoView({
  header,
  rows,
  activeSessionId,
  isDirty,
  isSaving,
  onChangeHeader,
  onUpdateRow,
  onAddRow,
  onDeleteRow,
  onBackToForm,
  onSaveDraft,
  onRegisterExportPdf,
}: RekapBlankoViewProps) {
  const [extraBlankRows, setExtraBlankRows] = useState<number>(5);
  const [showPdfRef, setShowPdfRef] = useState(false);
  const [katFilter, setKatFilter] = useState<'ALL' | SumberBarang>('ALL');

  const katCounts = useMemo(() => {
    const counts = { REGULER: 0, APBD: 0, HIBAH: 0 };
    rows.forEach((row) => {
      counts[normalizeSumberBarang(row.sumberBarang)] += 1;
    });
    return counts;
  }, [rows]);

  const activeCategoryLabel = useMemo(() => {
    const folderKat = (header.kategori || '').trim();
    const isGenericLegacy =
      !folderKat ||
      folderKat === 'Formularium RSUD Bayu Asih' ||
      folderKat === 'REGULER' ||
      folderKat === 'APBD' ||
      folderKat === 'HIBAH';
    if (katFilter !== 'ALL') {
      return isGenericLegacy ? katFilter : `${folderKat} · ${katFilter}`;
    }
    const activeKinds = SUMBER_BARANG_OPTIONS.filter((o) => katCounts[o.value] > 0).map(
      (o) => o.value
    );
    if (activeKinds.length === 1) {
      return isGenericLegacy ? activeKinds[0] : `${folderKat} · ${activeKinds[0]}`;
    }
    return isGenericLegacy ? 'UMUM' : folderKat;
  }, [header.kategori, katFilter, katCounts]);

  const visibleItems = useMemo(() => {
    return rows
      .filter((row) =>
        katFilter === 'ALL' ? true : normalizeSumberBarang(row.sumberBarang) === katFilter
      )
      .map((row) => {
        const { kom, fisik, selisih } = getRowMetrics(row);
        return {
          ...row,
          stockKomNum: kom,
          stockFisikNum: fisik,
          selisih,
          expStatus: getExpiryStatus(row.exp),
        };
      });
  }, [rows, katFilter]);

  const handleFieldChange = (
    row: DraftEntryRow,
    field: keyof DraftEntryRow,
    value: string
  ) => {
    const next: DraftEntryRow = { ...row, [field]: value };

    // Auto-update KETERANGAN (+ / -) whenever STOCK FISIK or STOCK KOMPUTER is edited
    if (field === 'stockFisik' || field === 'stockKom') {
      const fRaw = field === 'stockFisik' ? value : row.stockFisik;
      const kRaw = field === 'stockKom' ? value : row.stockKom;
      if (fRaw.trim() !== '' || kRaw.trim() !== '') {
        const fNum = parseStockNumber(fRaw) ?? 0;
        const kNum = parseStockNumber(kRaw) ?? 0;
        next.ket = computeAutoKeterangan(fNum, kNum);
      } else {
        next.ket = '';
      }
    }

    onUpdateRow(next);
  };

  const handleAddInlineRow = () => {
    const defaultJenis: SumberBarang = katFilter === 'ALL' ? 'REGULER' : katFilter;
    onAddRow({
      rowId: generateSafeId('row'),
      medicineId: generateSafeId('med'),
      namaObat: '',
      namaPabrik: '',
      kategori: 'Lainnya',
      satuan: 'Tablet',
      noBatch: '',
      stockFisik: '',
      stockKom: '',
      exp: '',
      ket: '',
      sumberBarang: defaultJenis,
    });
  };

  const handleExportCsv = () => {
    downloadStockOpnameCsv({
      periode: header.periode || '-',
      depo: header.depo || '-',
      kategori: activeCategoryLabel,
      petugas: header.petugas || '',
      items: visibleItems.map((i) => ({
        namaObat: i.namaObat,
        namaPabrik: i.namaPabrik,
        noBatch: i.noBatch,
        stockFisik: i.stockFisikNum,
        stockKom: i.stockKomNum,
        selisih: i.selisih,
        exp: i.exp,
        ket: i.ket,
      })),
    });
  };

  const handleExportPdf = () => {
    downloadBlankoPdf({
      periode: header.periode || '-',
      depo: header.depo || '-',
      kategori: activeCategoryLabel,
      petugas: header.petugas || '',
      items: visibleItems.map((i) => ({
        namaObat: i.namaObat,
        namaPabrik: i.namaPabrik,
        noBatch: i.noBatch,
        stockFisik: i.stockFisik,
        stockKom: i.stockKom,
        selisih: i.selisih,
        exp: i.exp,
        ket: i.ket,
      })),
      extraBlankRows,
    });
  };

  useEffect(() => {
    if (!onRegisterExportPdf) return;
    onRegisterExportPdf(handleExportPdf);
    return () => onRegisterExportPdf(null);
  });

  const blankRowsArray = Array.from({ length: extraBlankRows }, (_, idx) => idx);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-6 pb-16">
      {/* Toolbar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Blanko Cetak Stock Opname
            </h1>
            {activeSessionId && (
              <span className="text-xs font-medium text-[#64748B]">
                · Tersimpan di Rekapan
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#475569]">
            Klik langsung sel mana pun pada blanko di bawah untuk mengedit, lalu tekan <strong>Simpan</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Form Input
          </button>

          <button
            type="button"
            onClick={() => setShowPdfRef(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Blanko Asli
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visibleItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>

          <button
            type="button"
            onClick={onSaveDraft}
            disabled={isSaving || rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1]/60 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {isSaving ? 'Menyimpan...' : isDirty ? 'Simpan*' : 'Simpan'}
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Cetak PDF
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print mt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-[#475569]">
        <div className="flex flex-wrap items-center gap-3">
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setKatFilter('ALL')}
                className={`px-2.5 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap tabular-nums ${
                  katFilter === 'ALL'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                Semua ({rows.length})
              </button>
              {SUMBER_BARANG_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setKatFilter(opt.value)}
                  className={`px-2.5 py-1.5 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                    katFilter === opt.value
                      ? opt.value === 'REGULER'
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : opt.value === 'APBD'
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-[#B45309] text-white border-[#B45309]'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {opt.code} · {opt.label} ({katCounts[opt.value]})
                </button>
              ))}
            </div>
          )}

          <label className="inline-flex items-center gap-2">
            <span>Baris kosong:</span>
            <select
              value={extraBlankRows}
              onChange={(e) => setExtraBlankRows(Number(e.target.value))}
              className="h-8 px-2 bg-white border border-[#CBD5E1] rounded text-xs text-[#0F172A] cursor-pointer"
            >
              <option value={0}>0</option>
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={30}>30</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={handleAddInlineRow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer whitespace-nowrap self-start lg:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Baris
        </button>
      </div>

      {/* Editable Printable Sheet */}
      <article className="print-blanko-container mt-5 bg-white border border-[#0F172A]/20 rounded-md p-6 sm:p-10 shadow-xs">
        <header className="mb-5">
          <div className="flex items-start justify-between gap-6">
            <div>
              <h2 className="text-[28px] font-black leading-[0.95] tracking-tight text-black uppercase">
                STOCK
                <br />
                OPNAME
              </h2>
              <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold italic text-black tracking-wide">
                <span>PERIODE :</span>
                <input
                  type="text"
                  value={header.periode}
                  onChange={(e) => onChangeHeader({ periode: e.target.value })}
                  placeholder="Isi periode..."
                  className="blanko-inline-input not-italic font-bold text-xs text-black bg-transparent border-b border-dashed border-[#94A3B8] focus:border-[#0F766E] focus:outline-none px-1 py-0.5 min-w-[160px]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-black">
              <span className="font-medium">Petugas:</span>
              <input
                type="text"
                value={header.petugas}
                onChange={(e) => onChangeHeader({ petugas: e.target.value })}
                placeholder="Nama petugas"
                className="blanko-inline-input text-right font-semibold text-xs text-black bg-transparent border-b border-dashed border-[#94A3B8] focus:border-[#0F766E] focus:outline-none px-1 py-0.5 w-[160px]"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs font-semibold italic text-black">
            <div className="flex items-baseline gap-2">
              <span className="whitespace-nowrap">DEPO :</span>
              <select
                value={DEPO_PRESETS.includes(header.depo) ? header.depo : DEPO_PRESETS[6]}
                onChange={(e) => onChangeHeader({ depo: e.target.value })}
                className="blanko-inline-input flex-1 not-italic font-bold text-xs text-black bg-transparent border-b border-black pb-0.5 focus:outline-none cursor-pointer"
              >
                {DEPO_PRESETS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="whitespace-nowrap">KATEGORI :</span>
              <input
                type="text"
                value={header.kategori}
                onChange={(e) => onChangeHeader({ kategori: e.target.value.toUpperCase() })}
                placeholder="Contoh: OBAT TABLET"
                className="blanko-inline-input flex-1 not-italic font-bold text-xs text-black bg-transparent border-b border-black pb-0.5 focus:outline-none"
              />
            </div>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="print-blanko-table w-full border-collapse border-[1.5px] border-black text-black text-xs">
            <thead>
              <tr className="font-bold italic text-[11px] bg-[#F8FAFC] print:bg-white">
                <th className="w-9 border border-black px-1.5 py-2 text-center">NO</th>
                <th className="min-w-[200px] border border-black px-2 py-2 text-center">NAMA OBAT</th>
                <th className="w-[130px] border border-black px-2 py-2 text-center">NAMA PABRIK</th>
                <th className="w-[96px] border border-black px-2 py-2 text-center">NO BATCH</th>
                <th className="w-[74px] border border-black px-1.5 py-2 text-center">STOCK FISIK</th>
                <th className="w-[80px] border border-black px-1.5 py-2 text-center">STOCK KOMPUTER</th>
                <th className="w-[66px] border border-black px-1.5 py-2 text-center">SELISIH</th>
                <th className="w-[96px] border border-black px-1.5 py-2 text-center">EXPIRED DATE</th>
                <th className="w-[70px] border border-black px-1.5 py-2 text-center">KET</th>
                <th className="no-print w-8 border border-black px-1 py-2 text-center" aria-label="Hapus baris" />
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 && extraBlankRows === 0 ? (
                <tr>
                  <td colSpan={10} className="border border-black px-4 py-10 text-center text-sm text-[#64748B]">
                    Belum ada data obat. Klik <strong>Tambah Baris</strong> atau kembali ke <strong>Form Input</strong>.
                  </td>
                </tr>
              ) : (
                <>
                  {visibleItems.map((item, idx) => (
                    <tr
                      key={item.rowId}
                      className={
                        item.expStatus === 'expired'
                          ? 'exp-row-red bg-[#FEE2E2]/80'
                          : item.expStatus === 'near'
                            ? 'exp-row-yellow bg-[#FEF9C3]/80'
                            : ''
                      }
                    >
                      <td className="border border-black px-1.5 py-1 text-center font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-black p-0">
                        <input
                          type="text"
                          aria-label={`Nama obat baris ${idx + 1}`}
                          value={item.namaObat}
                          onChange={(e) => handleFieldChange(item, 'namaObat', e.target.value)}
                          className="blanko-cell-input w-full h-full px-2 py-1.5 font-medium bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td className="border border-black p-0">
                        <input
                          type="text"
                          aria-label={`Nama pabrik baris ${idx + 1}`}
                          value={item.namaPabrik}
                          onChange={(e) => handleFieldChange(item, 'namaPabrik', e.target.value)}
                          className="blanko-cell-input w-full h-full px-2 py-1.5 bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td className="border border-black p-0">
                        <input
                          type="text"
                          aria-label={`No batch baris ${idx + 1}`}
                          value={item.noBatch}
                          onChange={(e) =>
                            handleFieldChange(item, 'noBatch', e.target.value.toUpperCase())
                          }
                          className="blanko-cell-input w-full h-full px-1.5 py-1.5 text-center font-mono uppercase bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td className="border border-black p-0">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          aria-label={`Stock fisik baris ${idx + 1}`}
                          value={item.stockFisik}
                          onChange={(e) => handleFieldChange(item, 'stockFisik', e.target.value)}
                          className="blanko-cell-input w-full h-full px-1.5 py-1.5 text-right font-mono font-semibold tabular-nums bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td className="border border-black p-0">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          aria-label={`Stock komputer baris ${idx + 1}`}
                          value={item.stockKom}
                          onChange={(e) => handleFieldChange(item, 'stockKom', e.target.value)}
                          className="blanko-cell-input w-full h-full px-1.5 py-1.5 text-right font-mono tabular-nums bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td
                        className={`border border-black px-1.5 py-1.5 text-right font-mono font-semibold tabular-nums ${
                          item.selisih < 0
                            ? 'text-[#B91C1C] print:text-black'
                            : item.selisih > 0
                              ? 'text-[#0369A1] print:text-black'
                              : 'text-[#15803D] print:text-black'
                        }`}
                      >
                        {item.stockFisik === '' && item.stockKom === ''
                          ? ''
                          : item.selisih > 0
                            ? `+${item.selisih}`
                            : String(item.selisih)}
                      </td>
                      <td
                        className={`border border-black p-0 ${
                          item.expStatus === 'expired'
                            ? 'exp-cell-red bg-[#FECACA] text-[#991B1B] font-bold'
                            : item.expStatus === 'near'
                              ? 'exp-cell-yellow bg-[#FEF08A] text-[#854D0E] font-bold'
                              : ''
                        }`}
                      >
                        <input
                          type="text"
                          aria-label={`Expired date baris ${idx + 1}`}
                          value={item.exp}
                          onChange={(e) => handleFieldChange(item, 'exp', e.target.value)}
                          placeholder="-"
                          className="blanko-cell-input w-full h-full px-1.5 py-1.5 text-center font-mono tabular-nums bg-transparent focus:bg-white focus:text-[#0F172A] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td className="border border-black p-0">
                        <input
                          type="text"
                          aria-label={`Keterangan baris ${idx + 1}`}
                          value={item.ket}
                          onChange={(e) => handleFieldChange(item, 'ket', e.target.value)}
                          className="blanko-cell-input w-full h-full px-1.5 py-1.5 text-center font-bold bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0F766E]"
                        />
                      </td>
                      <td className="no-print border border-black p-0 text-center">
                        <button
                          type="button"
                          title="Hapus baris"
                          onClick={() => onDeleteRow(item.rowId)}
                          className="w-full h-full min-h-[30px] inline-flex items-center justify-center text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {blankRowsArray.map((idx) => (
                    <tr key={`blank-${idx}`} className="h-7">
                      <td className="border border-black px-1.5 py-1 text-center font-mono tabular-nums text-[#94A3B8] print:text-transparent">
                        {visibleItems.length + idx + 1}
                      </td>
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="border border-black px-2 py-1" />
                      <td className="no-print border border-black px-1 py-1" />
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </article>

      {showPdfRef && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Referensi Blanko SO Asli"
        >
          <div className="bg-white w-full max-w-4xl h-[85vh] rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Referensi Blanko Stock Opname Asli (PDF)
              </h3>
              <button
                type="button"
                onClick={() => setShowPdfRef(false)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="Tutup preview PDF"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-[#F1F5F9]">
              <iframe
                src="/assets/aistudio/blanko_SO_16098ad6.pdf"
                title="Blanko Stock Opname Asli"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
