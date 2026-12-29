import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { KATEGORI_LIST, SATUAN_LIST } from '../data/medicineCatalog';
import { BLUEPRINT_LIMITS, type Medicine } from '../types/stockOpname';

interface MedicineModalProps {
  open: boolean;
  initial?: Medicine | null;
  onClose: () => void;
  onSubmit: (data: Omit<Medicine, 'id' | 'isCustom'> & { id?: string }) => Promise<void>;
}

export function MedicineModal({ open, initial, onClose, onSubmit }: MedicineModalProps) {
  const [namaObat, setNamaObat] = useState('');
  const [namaPabrik, setNamaPabrik] = useState('');
  const [kategori, setKategori] = useState(KATEGORI_LIST[0]);
  const [satuan, setSatuan] = useState('Tablet');
  const [defaultNoBatch, setDefaultNoBatch] = useState('');
  const [defaultExp, setDefaultExp] = useState('');
  const [defaultStockKom, setDefaultStockKom] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setNamaObat(initial?.namaObat || '');
    setNamaPabrik(initial?.namaPabrik || '');
    setKategori(initial?.kategori || KATEGORI_LIST[0]);
    setSatuan(initial?.satuan || 'Tablet');
    setDefaultNoBatch(initial?.defaultNoBatch || '');
    setDefaultExp(initial?.defaultExp || '');
    setDefaultStockKom(
      initial?.defaultStockKom !== undefined ? String(initial.defaultStockKom) : ''
    );
    setError('');
  }, [open, initial]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!namaObat.trim()) {
      setError('Nama obat wajib diisi.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const parsedKom = defaultStockKom.trim() === '' ? undefined : Number(defaultStockKom);
      await onSubmit({
        id: initial?.id,
        namaObat: namaObat.trim(),
        namaPabrik: namaPabrik.trim(),
        kategori: kategori.trim() || 'Lainnya',
        satuan: satuan.trim() || 'Tablet',
        defaultNoBatch: defaultNoBatch.trim() || undefined,
        defaultExp: defaultExp.trim() || undefined,
        defaultStockKom:
          parsedKom !== undefined && Number.isFinite(parsedKom) && parsedKom >= 0
            ? parsedKom
            : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data obat.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Sunting Obat' : 'Tambah Obat Baru'}
    >
      <div className="bg-white w-full max-w-md rounded-lg border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {initial ? 'Sunting Data Obat' : 'Tambah Obat Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
              {error}
            </p>
          )}

          <label className="block">
            <span className="block text-xs font-semibold text-[#475569] mb-1">
              Nama Obat *
            </span>
            <input
              type="text"
              required
              autoFocus
              maxLength={BLUEPRINT_LIMITS.NAMA_OBAT_MAX}
              value={namaObat}
              onChange={(e) => setNamaObat(e.target.value)}
              placeholder="Contoh: Paracetamol 650 mg Forte"
              className="w-full h-10 px-3 text-sm border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#475569] mb-1">
              Nama Pabrik / Produsen
            </span>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.NAMA_PABRIK_MAX}
              value={namaPabrik}
              onChange={(e) => setNamaPabrik(e.target.value)}
              placeholder="Contoh: Kimia Farma"
              className="w-full h-10 px-3 text-sm border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold text-[#475569] mb-1">
                Kategori
              </span>
              <input
                type="text"
                list="modal-kategori-list"
                maxLength={BLUEPRINT_LIMITS.MEDICINE_KATEGORI_MAX}
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
              <datalist id="modal-kategori-list">
                {KATEGORI_LIST.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#475569] mb-1">
                Satuan
              </span>
              <input
                type="text"
                list="modal-satuan-list"
                maxLength={BLUEPRINT_LIMITS.SATUAN_MAX}
                value={satuan}
                onChange={(e) => setSatuan(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#CBD5E1] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
              />
              <datalist id="modal-satuan-list">
                {SATUAN_LIST.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </label>
          </div>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <p className="text-[11px] font-medium text-[#64748B] mb-2.5">
              Nilai default opsional (mempercepat input SO)
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="block text-[11px] text-[#475569] mb-1">No. Batch</span>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.NO_BATCH_MAX}
                  value={defaultNoBatch}
                  onChange={(e) => setDefaultNoBatch(e.target.value)}
                  className="w-full h-9 px-2 text-xs font-mono uppercase border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F766E]"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] text-[#475569] mb-1">EXP</span>
                <input
                  type="month"
                  value={defaultExp}
                  onChange={(e) => setDefaultExp(e.target.value)}
                  className="w-full h-9 px-1.5 text-xs font-mono border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F766E]"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] text-[#475569] mb-1">Stock KOM</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={defaultStockKom}
                  onChange={(e) => setDefaultStockKom(e.target.value)}
                  className="w-full h-9 px-2 text-xs font-mono text-right border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F766E]"
                />
              </label>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-md cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Tambah ke Katalog'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
