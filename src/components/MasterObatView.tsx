import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { KATEGORI_LIST } from '../data/medicineCatalog';
import {
  downloadMasterObatTemplate,
  parseMasterObatExcel,
  type ImportedMedicineInput,
} from '../lib/importMasterExcel';
import type { Medicine } from '../types/stockOpname';

const MASTER_OBAT_PASSWORD = 'IFRS111';

interface MasterObatViewProps {
  medicines: Medicine[];
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onAddMedicine: () => void;
  onEditMedicine: (med: Medicine) => void;
  onDeleteMedicine: (medId: string) => void;
  onImportMedicines: (items: ImportedMedicineInput[]) => { added: number; skipped: number };
}

export function MasterObatView({
  medicines,
  isUnlocked,
  onUnlock,
  onLock,
  onAddMedicine,
  onEditMedicine,
  onDeleteMedicine,
  onImportMedicines,
}: MasterObatViewProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [originFilter, setOriginFilter] = useState<'all' | 'custom' | 'default'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showFormulariumPdf, setShowFormulariumPdf] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const customCount = useMemo(() => medicines.filter((m) => m.isCustom).length, [medicines]);

  const categories = useMemo(() => {
    const set = new Set<string>(KATEGORI_LIST);
    medicines.forEach((m) => {
      if (m.kategori) set.add(m.kategori);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [medicines]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (categoryFilter !== 'all' && m.kategori !== categoryFilter) return false;
      if (originFilter === 'custom' && !m.isCustom) return false;
      if (originFilter === 'default' && m.isCustom) return false;
      if (!q) return true;
      return (
        m.namaObat.toLowerCase().includes(q) ||
        (m.namaDagang || '').toLowerCase().includes(q) ||
        m.namaPabrik.toLowerCase().includes(q) ||
        m.kategori.toLowerCase().includes(q) ||
        m.satuan.toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, categoryFilter, originFilter]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const ext = file.name.toLowerCase().split('.').pop();
    if (!ext || !['xlsx', 'xls', 'csv'].includes(ext)) {
      setImportNotice({
        tone: 'error',
        message: 'Format file tidak didukung. Gunakan file Excel (.xlsx, .xls) atau .csv.',
      });
      event.target.value = '';
      return;
    }

    setIsImporting(true);
    setImportNotice(null);

    try {
      const parsed = await parseMasterObatExcel(file);
      if (parsed.items.length === 0) {
        setImportNotice({
          tone: 'error',
          message: `Tidak ditemukan baris data obat yang valid di file "${file.name}". Pastikan terdapat kolom NAMA OBAT.`,
        });
        return;
      }

      const { added, skipped } = onImportMedicines(parsed.items);
      if (originFilter === 'default' && added > 0) {
        setOriginFilter('all');
      }

      const parts = [`${added} obat baru berhasil ditambahkan dari "${file.name}"`];
      if (skipped > 0) parts.push(`${skipped} duplikat dilewati`);
      if (parsed.skippedEmpty > 0) parts.push(`${parsed.skippedEmpty} baris kosong/judul diabaikan`);

      setImportNotice({
        tone: added > 0 ? 'success' : 'error',
        message:
          added > 0
            ? `${parts.join(' · ')}.`
            : `Semua data (${skipped} obat) dari "${file.name}" sudah ada di Master Obat.`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membaca file Excel. Periksa kembali format file Anda.';
      setImportNotice({ tone: 'error', message });
    } finally {
      setIsImporting(false);
      event.target.value = '';
    }
  };

  const handleUnlockSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (passwordInput === MASTER_OBAT_PASSWORD) {
      setPasswordError(null);
      setPasswordInput('');
      setShowPassword(false);
      onUnlock();
      return;
    }
    setPasswordError('Password salah. Silakan coba lagi.');
  };

  if (!isUnlocked) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 min-h-[75vh] flex items-center justify-center py-12">
        <div className="w-full max-w-sm bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-7 shadow-xs">
          <div className="w-11 h-11 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center text-[#0F766E] mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-center text-[#0F172A]">
            Panel Master Obat Terkunci
          </h1>
          <p className="mt-1.5 text-xs text-center text-[#64748B] leading-relaxed">
            Masukkan password untuk membuka dan mengelola data Master Obat.
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-3">
            <div>
              <label htmlFor="master-obat-password" className="block text-xs font-medium text-[#334155] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="master-obat-password"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  autoFocus
                  autoComplete="off"
                  placeholder="Masukkan password"
                  className={`w-full h-10 pl-3 pr-10 text-sm bg-white border rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none ${
                    passwordError
                      ? 'border-[#DC2626] focus:border-[#DC2626]'
                      : 'border-[#CBD5E1] focus:border-[#0F766E]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordError && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {passwordError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              Buka Kunci
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 pb-16">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload file Excel Master Obat"
      />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-5 border-b border-[#E2E8F0]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Master Obat — Formularium RSUD Bayu Asih
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            {medicines.length} obat tersedia ({medicines.length - customCount} dari Formularium RSBA 2025/2026 · {customCount} tambahan).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFormulariumPdf(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Lihat PDF Formularium
          </button>
          <button
            type="button"
            onClick={downloadMasterObatTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template Excel
          </button>
          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {isImporting ? 'Memproses...' : 'Upload Excel'}
          </button>
          <button
            type="button"
            onClick={onAddMedicine}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Obat
          </button>
          <button
            type="button"
            onClick={onLock}
            title="Kunci kembali panel Master Obat"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] bg-white border border-[#CBD5E1] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            Kunci
          </button>
        </div>
      </div>

      <p className="mt-3 text-xs text-[#64748B]">
        Import massal mendukung file <span className="font-medium text-[#334155]">.xlsx, .xls, .csv</span> dengan kolom:{' '}
        <span className="font-medium text-[#334155]">NAMA OBAT, NAMA PABRIK, REFERENSI / GENERIK, KELAS TERAPI, SATUAN, F/NF</span>.
        Data baru langsung tersimpan dan muncul di pencarian Input SO.
      </p>

      {importNotice && (
        <div
          role="status"
          className={`mt-3 flex items-start justify-between gap-3 px-4 py-3 rounded-md border text-xs ${
            importNotice.tone === 'success'
              ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <div className="flex items-start gap-2">
            {importNotice.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
            )}
            <span className="font-medium leading-relaxed">{importNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Tutup pesan impor"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama generik, dagang, atau kelas terapi..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F766E]"
          />
        </div>

        <select
          aria-label="Filter kelas terapi"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E] cursor-pointer max-w-[280px]"
        >
          <option value="all">Semua Kelas Terapi</option>
          {categories.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center p-1 bg-[#E2E8F0]/70 rounded-md shrink-0">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'custom', label: `Tambahan (${customCount})` },
              { id: 'default', label: 'Formularium' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setOriginFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                originFilter === opt.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Table */}
      <div className="mt-4 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
          Menampilkan <span className="font-semibold text-[#0F172A] tabular-nums">{filtered.length}</span> obat
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[760px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] font-semibold tracking-wide text-[#475569]">
                <th className="w-12 px-3 py-2.5 text-center">No</th>
                <th className="px-4 py-2.5">Nama Obat</th>
                <th className="px-4 py-2.5">Referensi / Generik</th>
                <th className="px-4 py-2.5">Kelas Terapi</th>
                <th className="px-3 py-2.5">Satuan</th>
                <th className="px-3 py-2.5 text-center">F/NF</th>
                <th className="w-[90px] px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-[#64748B]">
                    Tidak ada obat yang cocok dengan pencarian Anda.
                  </td>
                </tr>
              ) : (
                filtered.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-3 py-2 text-center text-xs font-mono tabular-nums text-[#64748B]">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-2">
                      <span className="font-medium text-[#0F172A]">{m.namaObat}</span>
                      {m.isCustom && (
                        <span className="ml-2 text-[11px] font-medium text-[#0F766E]">
                          · Tambahan
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#475569]">
                      {m.namaDagang || m.namaPabrik || '-'}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#64748B]">{m.kategori}</td>
                    <td className="px-3 py-2 text-xs text-[#475569]">{m.satuan}</td>
                    <td className="px-3 py-2 text-center text-xs font-mono font-semibold text-[#334155]">
                      {m.statusFornas || '-'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {m.isCustom ? (
                        confirmDeleteId === m.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteMedicine(m.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
                            >
                              Ya
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 text-xs text-[#64748B] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              title="Sunting obat"
                              onClick={() => onEditMedicine(m)}
                              className="p-1.5 text-[#64748B] hover:text-[#0F766E] hover:bg-[#F0FDFA] rounded cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Hapus obat"
                              onClick={() => setConfirmDeleteId(m.id)}
                              className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">RSBA</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formularium RSUD Bayu Asih PDF Reference Modal */}
      {showFormulariumPdf && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Formularium RSUD Bayu Asih PDF"
        >
          <div className="bg-white w-full max-w-5xl h-[86vh] rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Formularium RSUD Bayu Asih Edisi 2025/2026 (PDF)
              </h3>
              <button
                type="button"
                onClick={() => setShowFormulariumPdf(false)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="Tutup PDF"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-[#F1F5F9]">
              <iframe
                src="/assets/aistudio/FORMULARIUM_RSBA_2025__a4dc5919.pdf"
                title="Formularium RSUD Bayu Asih"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
