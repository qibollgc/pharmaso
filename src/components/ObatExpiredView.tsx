import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileDown,
  Printer,
  Search,
} from 'lucide-react';
import { DEPO_PRESETS } from '../data/medicineCatalog';
import type { SavedRekapanRecord } from '../lib/localStore';
import {
  getSumberBarangCode,
  normalizeSumberBarang,
  type SumberBarang,
} from '../types/stockOpname';
import {
  downloadExpiredCsv,
  formatExpDisplay,
  formatNumber,
  getExpirySortKey,
} from '../lib/utils';
import { downloadExpiredPdf } from '../lib/exportExpiredPdf';

export interface ExpiredItemRow {
  key: string;
  rowId: string;
  sessionId: string | null;
  depo: string;
  kategori: string;
  sumberBarang: SumberBarang;
  periode: string;
  petugas: string;
  namaObat: string;
  namaPabrik: string;
  noBatch: string;
  stockFisik: string;
  stockKom: string;
  exp: string;
  expStatus: 'expired' | 'near';
  ket: string;
}

interface ObatExpiredViewProps {
  items: ExpiredItemRow[];
  sessions: SavedRekapanRecord[];
  onOpenSession: (session: SavedRekapanRecord, mode: 'form' | 'rekap') => void;
  onGoToForm: () => void;
}

type StatusFilter = 'ALL' | 'expired' | 'near';

export function ObatExpiredView({
  items,
  sessions,
  onOpenSession,
  onGoToForm,
}: ObatExpiredViewProps) {
  const [selectedDepo, setSelectedDepo] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const depoList = useMemo(() => {
    const known = new Set<string>(DEPO_PRESETS);
    items.forEach((item) => {
      if (item.depo) known.add(item.depo);
    });
    return Array.from(known);
  }, [items]);

  const depoCounts = useMemo(() => {
    const map = new Map<string, { total: number; expired: number; near: number }>();
    depoList.forEach((d) => map.set(d, { total: 0, expired: 0, near: 0 }));

    items.forEach((item) => {
      const curr = map.get(item.depo) || { total: 0, expired: 0, near: 0 };
      curr.total += 1;
      if (item.expStatus === 'expired') curr.expired += 1;
      else curr.near += 1;
      map.set(item.depo, curr);
    });
    return map;
  }, [depoList, items]);

  const totalExpiredCount = useMemo(
    () => items.filter((i) => i.expStatus === 'expired').length,
    [items]
  );
  const totalNearCount = useMemo(
    () => items.filter((i) => i.expStatus === 'near').length,
    [items]
  );

  const scopedByDepo = useMemo(() => {
    if (selectedDepo === 'ALL') return items;
    return items.filter((i) => i.depo.toUpperCase() === selectedDepo.toUpperCase());
  }, [items, selectedDepo]);

  const scopedExpiredCount = useMemo(
    () => scopedByDepo.filter((i) => i.expStatus === 'expired').length,
    [scopedByDepo]
  );
  const scopedNearCount = useMemo(
    () => scopedByDepo.filter((i) => i.expStatus === 'near').length,
    [scopedByDepo]
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedByDepo
      .filter((item) => (statusFilter === 'ALL' ? true : item.expStatus === statusFilter))
      .filter((item) => {
        if (!q) return true;
        return (
          item.namaObat.toLowerCase().includes(q) ||
          item.namaPabrik.toLowerCase().includes(q) ||
          item.noBatch.toLowerCase().includes(q) ||
          item.kategori.toLowerCase().includes(q) ||
          item.sumberBarang.toLowerCase().includes(q) ||
          item.depo.toLowerCase().includes(q) ||
          item.exp.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.expStatus !== b.expStatus) {
          return a.expStatus === 'expired' ? -1 : 1;
        }
        const keyA = getExpirySortKey(a.exp);
        const keyB = getExpirySortKey(b.exp);
        if (keyA !== keyB) return keyA - keyB;
        return a.namaObat.localeCompare(b.namaObat, 'id');
      });
  }, [scopedByDepo, statusFilter, searchQuery]);

  const handleOpenRowSource = (item: ExpiredItemRow) => {
    if (!item.sessionId) {
      onGoToForm();
      return;
    }
    const found = sessions.find((s) => s.id === item.sessionId);
    if (found) {
      onOpenSession(found, 'form');
    } else {
      onGoToForm();
    }
  };

  const handleExportCsv = () => {
    downloadExpiredCsv({
      depoLabel: selectedDepo === 'ALL' ? 'SEMUA_DEPO' : selectedDepo,
      items: visibleItems.map((i) => ({
        depo: i.depo,
        kategori: i.kategori,
        jenis: normalizeSumberBarang(i.sumberBarang),
        namaObat: i.namaObat,
        namaPabrik: i.namaPabrik,
        noBatch: i.noBatch,
        stockFisik: i.stockFisik,
        exp: i.exp,
        status: i.expStatus === 'expired' ? 'EXPIRED (<= 2026)' : 'MENDEKATI (JAN-JUN 2027)',
        ket: i.ket,
      })),
    });
  };

  const handleExportPdf = () => {
    const statusLabel =
      statusFilter === 'expired'
        ? 'EXPIRED (<= 2026)'
        : statusFilter === 'near'
          ? 'MENDEKATI EXPIRED (JAN-JUN 2027)'
          : 'SEMUA STATUS';
    downloadExpiredPdf({
      depoLabel: selectedDepo === 'ALL' ? 'SEMUA DEPO' : selectedDepo,
      statusLabel,
      items: visibleItems.map((i) => ({
        depo: i.depo,
        kategori: i.kategori,
        jenis: normalizeSumberBarang(i.sumberBarang),
        namaObat: i.namaObat,
        namaPabrik: i.namaPabrik,
        noBatch: i.noBatch,
        stockFisik: i.stockFisik,
        exp: i.exp,
        expStatus: i.expStatus,
      })),
    });
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-6 pb-16">
      {/* Header Toolbar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Obat Expired & Mendekati Expired
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Gabungan otomatis semua kategori & jenis (R/A/H) per depo yang sudah expired (≤ 2026) atau mendekati expired (Jan–Jun 2027).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visibleItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={visibleItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={visibleItems.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Daftar
          </button>
        </div>
      </div>

      {/* DEPO Selector Cards */}
      <div className="no-print mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedDepo('ALL')}
          className={`text-left px-3.5 py-3 rounded-lg border transition-colors cursor-pointer ${
            selectedDepo === 'ALL'
              ? 'bg-[#0F172A] text-white border-[#0F172A]'
              : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#0F766E]'
          }`}
        >
          <div className="text-xs font-bold tracking-tight truncate">SEMUA DEPO</div>
          <div
            className={`mt-1.5 flex items-center gap-2.5 text-[11px] font-mono tabular-nums ${
              selectedDepo === 'ALL' ? 'text-[#CBD5E1]' : 'text-[#64748B]'
            }`}
          >
            <span>{formatNumber(items.length)} item</span>
            {totalExpiredCount > 0 && (
              <span className={selectedDepo === 'ALL' ? 'text-[#FCA5A5]' : 'text-[#B91C1C]'}>
                Exp:{totalExpiredCount}
              </span>
            )}
            {totalNearCount > 0 && (
              <span className={selectedDepo === 'ALL' ? 'text-[#FDE047]' : 'text-[#A16207]'}>
                Dekat:{totalNearCount}
              </span>
            )}
          </div>
        </button>

        {depoList.map((depo) => {
          const stat = depoCounts.get(depo) || { total: 0, expired: 0, near: 0 };
          const active = selectedDepo === depo;
          return (
            <button
              key={depo}
              type="button"
              onClick={() => setSelectedDepo(depo)}
              className={`text-left px-3.5 py-3 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F0FDFA] text-[#0F766E] border-[#0F766E]'
                  : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#0F766E]'
              }`}
            >
              <div className="text-xs font-bold tracking-tight truncate" title={depo}>
                {depo}
              </div>
              <div className="mt-1.5 flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#64748B]">
                <span>{stat.total > 0 ? `${formatNumber(stat.total)} item` : 'Kosong'}</span>
                {stat.expired > 0 && (
                  <span className="text-[#B91C1C] font-semibold">Exp:{stat.expired}</span>
                )}
                {stat.near > 0 && (
                  <span className="text-[#A16207] font-semibold">Dekat:{stat.near}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="no-print mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap tabular-nums ${
              statusFilter === 'ALL'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            Semua ({scopedByDepo.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('expired')}
            className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
              statusFilter === 'expired'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] hover:bg-[#FEE2E2]'
            }`}
          >
            Expired ≤ 2026 ({scopedExpiredCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('near')}
            className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
              statusFilter === 'near'
                ? 'bg-[#A16207] text-white border-[#A16207]'
                : 'bg-[#FEFCE8] text-[#854D0E] border-[#FEF08A] hover:bg-[#FEF9C3]'
            }`}
          >
            Jan–Jun 2027 ({scopedNearCount})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari obat, batch, kategori..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E]"
          />
        </div>
      </div>

      {/* Unified Printable Table */}
      <article className="print-blanko-container mt-4 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {/* Print-only Heading */}
        <header className="hidden print-only mb-4">
          <h2 className="text-xl font-black text-black uppercase tracking-tight">
            DAFTAR OBAT EXPIRED &amp; MENDEKATI EXPIRED
          </h2>
          <p className="mt-1 text-xs font-semibold text-black">
            DEPO / UNIT: {selectedDepo === 'ALL' ? 'SEMUA DEPO' : selectedDepo}
            {statusFilter === 'expired'
              ? ' · EXPIRED (≤ 2026)'
              : statusFilter === 'near'
                ? ' · MENDEKATI EXPIRED (JAN–JUN 2027)'
                : ' · SEMUA STATUS'}
          </p>
        </header>

        {visibleItems.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <AlertTriangle className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              {items.length === 0
                ? 'Belum Ada Obat Expired / Mendekati Expired'
                : 'Tidak Ada Data Sesuai Filter'}
            </h2>
            <p className="mt-1.5 text-sm text-[#475569] max-w-md mx-auto">
              {items.length === 0
                ? 'Setiap obat dari kategori mana pun yang diisi dengan Expired Date tahun ≤ 2026 (merah) atau Jan–Jun 2027 (kuning) akan otomatis masuk ke tabel ini.'
                : 'Coba ubah filter depo, status expired, atau kata kunci pencarian.'}
            </p>
            {items.length === 0 && (
              <button
                type="button"
                onClick={onGoToForm}
                className="no-print mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
              >
                Buka Input SO
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="print-blanko-table w-full border-collapse text-left min-w-[880px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] font-semibold tracking-wide text-[#475569] uppercase">
                  <th className="w-10 px-3 py-3 text-center">No</th>
                  <th className="px-3 py-3">Depo / Unit</th>
                  <th className="px-3 py-3">Kategori / Jenis</th>
                  <th className="min-w-[200px] px-3 py-3">Nama Obat</th>
                  <th className="px-3 py-3">Nama Pabrik</th>
                  <th className="px-3 py-3 text-center">No Batch</th>
                  <th className="px-3 py-3 text-right">Stock Fisik</th>
                  <th className="px-3 py-3 text-center">Expired Date</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="no-print w-20 px-3 py-3 text-center">Sumber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {visibleItems.map((item, idx) => {
                  const isExpired = item.expStatus === 'expired';
                  const jenisCode = getSumberBarangCode(item.sumberBarang);
                  return (
                    <tr
                      key={item.key}
                      className={
                        isExpired
                          ? 'exp-row-red bg-[#FEE2E2]/65 hover:bg-[#FEE2E2]'
                          : 'exp-row-yellow bg-[#FEF9C3]/65 hover:bg-[#FEF9C3]'
                      }
                    >
                      <td className="px-3 py-2.5 text-center font-mono tabular-nums text-[#475569]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A] whitespace-nowrap">
                        {item.depo}
                      </td>
                      <td className="px-3 py-2.5 text-[#334155]">
                        <div className="font-medium">{item.kategori}</div>
                        <div className="text-[11px] font-mono text-[#64748B]">
                          {jenisCode} · {item.sumberBarang}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A]">
                        {item.namaObat || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-[#334155]">
                        {item.namaPabrik || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono uppercase text-[#334155]">
                        {item.noBatch || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                        {item.stockFisik !== '' ? item.stockFisik : '-'}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-center font-mono font-bold tabular-nums whitespace-nowrap ${
                          isExpired
                            ? 'exp-cell-red bg-[#FECACA] text-[#991B1B]'
                            : 'exp-cell-yellow bg-[#FEF08A] text-[#854D0E]'
                        }`}
                      >
                        {formatExpDisplay(item.exp)}
                      </td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold tracking-wide ${
                            isExpired ? 'text-[#991B1B]' : 'text-[#854D0E]'
                          }`}
                        >
                          {isExpired ? 'EXPIRED' : 'MENDEKATI'}
                        </span>
                      </td>
                      <td className="no-print px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenRowSource(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0F766E] bg-white/90 border border-[#99F6E4] hover:bg-[#F0FDFA] rounded cursor-pointer whitespace-nowrap"
                          title={item.sessionId ? 'Buka di Form Input' : 'Sedang di Draft Input'}
                        >
                          <span>{item.sessionId ? 'Buka' : 'Draft'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
