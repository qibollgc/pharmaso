/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { DEFAULT_MEDICINE_CATALOG } from './data/medicineCatalog';
import {
  loadCustomMedicines,
  loadRekapanList,
  loadWorkingDraft,
  saveCustomMedicines,
  saveRekapanList,
  saveWorkingDraft,
  type SavedRekapanRecord,
} from './lib/localStore';
import {
  loadTroleyStore,
  saveTroleyStore,
  type TroleyStoreMap,
} from './lib/troleyStore';
import {
  generateSafeId,
  getCurrentPeriodeLabel,
  getExpiryStatus,
  getRowMetrics,
  isRowFilled,
} from './lib/utils';
import {
  normalizeSumberBarang,
  type ActiveTab,
  type DraftEntryRow,
  type Medicine,
  type SessionHeaderDraft,
  type SumberBarang,
} from './types/stockOpname';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { FormIsianView } from './components/FormIsianView';
import { RekapBlankoView } from './components/RekapBlankoView';
import { RiwayatView } from './components/RiwayatView';
import { ObatExpiredView, type ExpiredItemRow } from './components/ObatExpiredView';
import { TroleyEmergensiView } from './components/TroleyEmergensiView';
import { MasterObatView } from './components/MasterObatView';
import { MedicineModal } from './components/MedicineModal';

function createInitialHeader(
  defaultDepo = 'GUDANG FARMASI',
  defaultKategori = ''
): SessionHeaderDraft {
  return {
    periode: getCurrentPeriodeLabel(),
    depo: defaultDepo,
    kategori: defaultKategori,
    petugas: '',
    catatan: '',
  };
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

function PharmaSOApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('form');

  const [customMedicines, setCustomMedicines] = useState<Medicine[]>(() => loadCustomMedicines());
  const [rekapanList, setRekapanList] = useState<SavedRekapanRecord[]>(() => loadRekapanList());
  const [troleyStore, setTroleyStore] = useState<TroleyStoreMap>(() => loadTroleyStore());

  const [activeRekapanId, setActiveRekapanId] = useState<string | null>(null);
  const [header, setHeader] = useState<SessionHeaderDraft>(() => createInitialHeader());
  const [entries, setEntries] = useState<DraftEntryRow[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const [medicineModalOpen, setMedicineModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [isMasterUnlocked, setIsMasterUnlocked] = useState(false);
  const blankoPdfExportRef = useRef<(() => void) | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3400);
  }, []);

  const allMedicines = useMemo(() => {
    const merged = [...customMedicines, ...DEFAULT_MEDICINE_CATALOG];
    return merged.sort((a, b) => a.namaObat.localeCompare(b.namaObat, 'id'));
  }, [customMedicines]);

  // Restore active working draft on boot so refresh never loses unsaved entries
  useEffect(() => {
    const draft = loadWorkingDraft();
    if (!draft) return;
    if (draft.activeRekapanId) setActiveRekapanId(draft.activeRekapanId);
    setHeader((prev) => ({ ...prev, ...draft.header }));
    if (draft.entries.length > 0) {
      setEntries(draft.entries.filter(isRowFilled));
      setIsDirty(true);
    }
  }, []);

  // Auto-backup active working draft locally
  useEffect(() => {
    if (entries.length === 0 && !activeRekapanId) {
      saveWorkingDraft(null);
      return;
    }
    saveWorkingDraft({ activeRekapanId, header, entries });
  }, [activeRekapanId, header, entries]);

  // Persist custom medicines locally
  useEffect(() => {
    saveCustomMedicines(customMedicines);
  }, [customMedicines]);

  // Persist saved rekapan list locally
  useEffect(() => {
    saveRekapanList(rekapanList);
  }, [rekapanList]);

  // Persist troley emergensi checklists locally
  useEffect(() => {
    saveTroleyStore(troleyStore);
  }, [troleyStore]);

  const handleChangeHeader = useCallback((patch: Partial<SessionHeaderDraft>) => {
    setHeader((prev) => ({ ...prev, ...patch }));
    setIsDirty(true);
  }, []);

  const handleAddEntry = useCallback(
    (entry: DraftEntryRow) => {
      setEntries((prev) => [entry, ...prev]);
      setIsDirty(true);
      showToast(`"${entry.namaObat}" masuk ke Data Stock Opname.`, 'success');
    },
    [showToast]
  );

  const handleUpdateEntry = useCallback(
    (entry: DraftEntryRow) => {
      setEntries((prev) => prev.map((r) => (r.rowId === entry.rowId ? entry : r)));
      setIsDirty(true);
      showToast(`"${entry.namaObat}" diperbarui.`, 'success');
    },
    [showToast]
  );

  const handleDeleteEntry = useCallback(
    (rowId: string) => {
      setEntries((prev) => prev.filter((r) => r.rowId !== rowId));
      setIsDirty(true);
      showToast('Baris dihapus dari Data Stock Opname.', 'info');
    },
    [showToast]
  );

  const handleClearAllEntries = useCallback(() => {
    setEntries([]);
    setIsDirty(true);
    saveWorkingDraft(null);
    showToast('Semua data pada form dikosongkan.', 'info');
  }, [showToast]);

  const handleNewSession = useCallback(
    (targetDepo?: string, targetKategori?: string, targetPeriode?: string) => {
      const depoValue = typeof targetDepo === 'string' && targetDepo ? targetDepo : 'GUDANG FARMASI';
      const katValue = typeof targetKategori === 'string' ? targetKategori : '';
      const periodeValue =
        typeof targetPeriode === 'string' && targetPeriode.trim()
          ? targetPeriode.trim()
          : getCurrentPeriodeLabel();
      setActiveRekapanId(null);
      setHeader({
        ...createInitialHeader(depoValue, katValue),
        periode: periodeValue,
      });
      setEntries([]);
      setIsDirty(false);
      saveWorkingDraft(null);
      setActiveTab('form');
      showToast(
        katValue
          ? `Form baru siap diisi (${periodeValue} › ${depoValue} › ${katValue}).`
          : `Form stock opname baru siap diisi (${periodeValue} › ${depoValue}).`,
        'info'
      );
    },
    [showToast]
  );

  // Simpan Draft -> saves into DEPO folder › Kategori folder › Jenis folder (REGULER / APBD / HIBAH)
  // Merges into existing matching folder record instead of creating duplicate records!
  const handleSaveDraftToRekapan = useCallback(() => {
    if (entries.length === 0) {
      showToast('Tambahkan minimal satu obat terlebih dahulu.', 'info');
      setActiveTab('form');
      return;
    }

    const now = Date.now();
    const periodeVal = header.periode.trim() || getCurrentPeriodeLabel();
    const depoVal = header.depo.trim() || 'GUDANG FARMASI';
    const rawKat = header.kategori.trim().toUpperCase();
    const folderKategori =
      rawKat && rawKat !== 'REGULER' && rawKat !== 'APBD' && rawKat !== 'HIBAH'
        ? rawKat
        : 'UMUM';
    const petugasVal = header.petugas.trim();
    const catatanVal = header.catatan.trim();

    const getRecordFolderKat = (r: SavedRekapanRecord): string => {
      const k = (r.kategori || '').trim().toUpperCase();
      if (!k || k === 'FORMULARIUM RSUD BAYU ASIH' || k === 'REGULER' || k === 'APBD' || k === 'HIBAH') {
        return 'UMUM';
      }
      return k;
    };
    const getRecordJenis = (r: SavedRekapanRecord): SumberBarang => {
      if (r.sumberBarang) return normalizeSumberBarang(r.sumberBarang);
      const k = (r.kategori || '').trim().toUpperCase();
      if (k === 'APBD' || k === 'HIBAH' || k === 'REGULER') return k;
      return r.entries.length > 0 ? normalizeSumberBarang(r.entries[0].sumberBarang) : 'REGULER';
    };

    // Group entries by R=REGULER, A=APBD, H=HIBAH
    const grouped = new Map<SumberBarang, DraftEntryRow[]>();
    entries.forEach((row) => {
      const jenis = normalizeSumberBarang(row.sumberBarang);
      if (!grouped.has(jenis)) grouped.set(jenis, []);
      grouped.get(jenis)!.push({ ...row, sumberBarang: jenis });
    });

    const jenisList = Array.from(grouped.keys());
    const existingActive = activeRekapanId
      ? rekapanList.find((r) => r.id === activeRekapanId)
      : undefined;

    const updatedRecords: SavedRekapanRecord[] = [];
    const replacedIds = new Set<string>();
    const actionMessages: string[] = [];

    const normalizePeriodeKey = (p?: string) => (p || '').trim().toUpperCase();
    const periodeKey = normalizePeriodeKey(periodeVal);

    jenisList.forEach((jenis) => {
      const incomingEntries = grouped.get(jenis)!;

      // Check if user is directly editing this exact record
      const isDirectEditOfActive = Boolean(
        existingActive &&
          !replacedIds.has(existingActive.id) &&
          normalizePeriodeKey(existingActive.periode) === periodeKey &&
          (existingActive.depo || '').trim().toUpperCase() === depoVal.toUpperCase() &&
          getRecordFolderKat(existingActive) === folderKategori &&
          getRecordJenis(existingActive) === jenis
      );

      // Otherwise check if a record already exists for the same (Periode, DEPO, Kategori, Jenis)
      const existingSameFolder = !isDirectEditOfActive
        ? rekapanList.find(
            (r) =>
              !replacedIds.has(r.id) &&
              normalizePeriodeKey(r.periode) === periodeKey &&
              (r.depo || '').trim().toUpperCase() === depoVal.toUpperCase() &&
              getRecordFolderKat(r) === folderKategori &&
              getRecordJenis(r) === jenis
          )
        : undefined;

      let finalEntries: DraftEntryRow[];
      let targetId: string;
      let createdAtMs = now;
      let finalPetugas = petugasVal;
      let finalPeriode = periodeVal;
      let finalCatatan = catatanVal;

      if (isDirectEditOfActive && existingActive) {
        // User edited this exact record directly (supports edit, delete, reorder, add)
        targetId = existingActive.id;
        createdAtMs = existingActive.createdAtMs || now;
        finalEntries = incomingEntries;
        actionMessages.push(`${jenis} diperbarui (${finalEntries.length})`);
      } else if (existingSameFolder) {
        // Merge/append into the existing folder record without duplicating rowIds
        targetId = existingSameFolder.id;
        createdAtMs = existingSameFolder.createdAtMs || now;
        const mergedMap = new Map<string, DraftEntryRow>();
        existingSameFolder.entries.forEach((oldRow) => {
          mergedMap.set(oldRow.rowId, {
            ...oldRow,
            sumberBarang: jenis,
          });
        });
        let addedCount = 0;
        incomingEntries.forEach((newRow) => {
          if (!mergedMap.has(newRow.rowId)) addedCount += 1;
          mergedMap.set(newRow.rowId, newRow);
        });
        finalEntries = Array.from(mergedMap.values());
        finalPetugas = petugasVal || existingSameFolder.petugas || '';
        finalPeriode = existingSameFolder.periode || periodeVal;
        finalCatatan = catatanVal || existingSameFolder.catatan || '';
        actionMessages.push(
          addedCount > 0
            ? `${jenis} +${addedCount} obat (total ${finalEntries.length})`
            : `${jenis} diperbarui (${finalEntries.length})`
        );
      } else {
        targetId = generateSafeId('rekap');
        finalEntries = incomingEntries;
        actionMessages.push(`${jenis} (${finalEntries.length})`);
      }

      let totalSesuai = 0;
      let totalKurang = 0;
      let totalLebih = 0;
      finalEntries.forEach((row) => {
        const { selisih } = getRowMetrics(row);
        if (selisih === 0) totalSesuai += 1;
        else if (selisih < 0) totalKurang += 1;
        else totalLebih += 1;
      });

      replacedIds.add(targetId);

      updatedRecords.push({
        id: targetId,
        periode: finalPeriode,
        depo: depoVal,
        kategori: folderKategori,
        sumberBarang: jenis,
        petugas: finalPetugas,
        catatan: finalCatatan,
        status: 'draft',
        totalItem: finalEntries.length,
        totalSesuai,
        totalKurang,
        totalLebih,
        createdAtMs,
        updatedAtMs: now,
        entries: finalEntries,
      });
    });

    setRekapanList((prev) => [
      ...updatedRecords,
      ...prev.filter((r) => !replacedIds.has(r.id)),
    ]);

    setHeader((prev) => ({ ...prev, kategori: folderKategori }));

    if (updatedRecords.length === 1) {
      setActiveRekapanId(updatedRecords[0].id);
      setEntries(updatedRecords[0].entries.map((r) => ({ ...r })));
    } else {
      setActiveRekapanId(null);
    }

    setIsDirty(false);

    showToast(
      `Tersimpan ke ${periodeVal} › ${depoVal} › ${folderKategori}: ${actionMessages.join(', ')}.`,
      'success'
    );
  }, [entries, activeRekapanId, rekapanList, header, showToast]);

  const handleOpenRekapan = useCallback((record: SavedRekapanRecord, mode: 'form' | 'rekap') => {
    setActiveRekapanId(record.id);
    setHeader({
      periode: record.periode,
      depo: record.depo,
      kategori: record.kategori,
      petugas: record.petugas || '',
      catatan: record.catatan || '',
    });
    setEntries(record.entries.map((r) => ({ ...r })));
    setIsDirty(false);
    setActiveTab(mode);
  }, []);

  const handleDuplicateRekapan = useCallback(
    (record: SavedRekapanRecord) => {
      const clonedEntries = record.entries.map((r) => ({
        ...r,
        rowId: generateSafeId('row'),
      }));
      setActiveRekapanId(null);
      setHeader({
        periode: getCurrentPeriodeLabel(),
        depo: record.depo,
        kategori: record.kategori,
        petugas: record.petugas || '',
        catatan: record.catatan || '',
      });
      setEntries(clonedEntries);
      setIsDirty(true);
      setActiveTab('form');
      showToast('Rekapan diduplikat sebagai draft baru.', 'info');
    },
    [showToast]
  );

  const handleDeleteRekapan = useCallback(
    (recordId: string) => {
      setRekapanList((prev) => prev.filter((r) => r.id !== recordId));
      if (activeRekapanId === recordId) {
        setActiveRekapanId(null);
        setEntries([]);
        setIsDirty(false);
        saveWorkingDraft(null);
      }
      showToast('Rekapan berhasil dihapus.', 'success');
    },
    [activeRekapanId, showToast]
  );

  const handleSaveMedicine = useCallback(
    async (input: Omit<Medicine, 'id' | 'isCustom'> & { id?: string }) => {
      const saved: Medicine = {
        ...input,
        id: input.id || generateSafeId('lmed'),
        isCustom: true,
      };
      setCustomMedicines((prev) => {
        const exists = prev.some((m) => m.id === saved.id);
        if (exists) return prev.map((m) => (m.id === saved.id ? saved : m));
        return [saved, ...prev];
      });
      showToast(
        input.id
          ? `Obat "${saved.namaObat}" diperbarui.`
          : `Obat "${saved.namaObat}" ditambahkan ke Master Obat.`,
        'success'
      );
    },
    [showToast]
  );

  const handleDeleteCustomMedicine = useCallback(
    (medId: string) => {
      setCustomMedicines((prev) => prev.filter((m) => m.id !== medId));
      showToast('Obat tambahan dihapus.', 'info');
    },
    [showToast]
  );

  const handleImportMedicines = useCallback(
    (items: Array<Omit<Medicine, 'id' | 'isCustom'>>) => {
      const existingNames = new Set(
        allMedicines.map((m) => m.namaObat.trim().toLowerCase())
      );
      const newMedicines: Medicine[] = [];
      let skipped = 0;

      items.forEach((item) => {
        const key = item.namaObat.trim().toLowerCase();
        if (!key || existingNames.has(key)) {
          skipped += 1;
          return;
        }
        existingNames.add(key);
        newMedicines.push({
          ...item,
          id: generateSafeId('lmed'),
          isCustom: true,
        });
      });

      if (newMedicines.length > 0) {
        setCustomMedicines((prev) => [...newMedicines, ...prev]);
        showToast(
          skipped > 0
            ? `${newMedicines.length} obat baru berhasil diimpor dari Excel (${skipped} duplikat dilewati).`
            : `${newMedicines.length} obat baru berhasil diimpor dari Excel.`,
          'success'
        );
      } else {
        showToast(
          `Tidak ada obat baru yang ditambahkan (${skipped} duplikat dilewati).`,
          'info'
        );
      }

      return { added: newMedicines.length, skipped };
    },
    [allMedicines, showToast]
  );

  // Aggregate all expired (<= 2026) and near-expired (Jan-Jun 2027) items across all depos, categories, and jenis
  const expiredItems = useMemo<ExpiredItemRow[]>(() => {
    const result: ExpiredItemRow[] = [];
    const seenRowIds = new Set<string>();

    const normalizeDepoLabel = (val?: string) => (val || '').trim().toUpperCase() || 'GUDANG FARMASI';
    const normalizeKategoriLabel = (val?: string) => {
      const k = (val || '').trim().toUpperCase();
      if (!k || k === 'FORMULARIUM RSUD BAYU ASIH' || k === 'REGULER' || k === 'APBD' || k === 'HIBAH') {
        return 'UMUM';
      }
      return k;
    };

    const pushRow = (params: {
      row: DraftEntryRow;
      sessionId: string | null;
      depo: string;
      kategori: string;
      sumberFallback?: SumberBarang;
      periode: string;
      petugas: string;
    }) => {
      const status = getExpiryStatus(params.row.exp);
      if (status !== 'expired' && status !== 'near') return;
      const jenis = params.row.sumberBarang
        ? normalizeSumberBarang(params.row.sumberBarang)
        : params.sumberFallback || 'REGULER';
      const depo = normalizeDepoLabel(params.depo);
      const key = `${params.sessionId || 'draft'}::${params.row.rowId}`;
      result.push({
        key,
        rowId: params.row.rowId,
        sessionId: params.sessionId,
        depo,
        kategori: normalizeKategoriLabel(params.kategori),
        sumberBarang: jenis,
        periode: params.periode,
        petugas: params.petugas,
        namaObat: params.row.namaObat,
        namaPabrik: params.row.namaPabrik,
        noBatch: params.row.noBatch,
        stockFisik: params.row.stockFisik,
        stockKom: params.row.stockKom,
        exp: params.row.exp,
        expStatus: status,
        ket: params.row.ket,
      });
    };

    // 1. Live active working draft entries first (overrides saved version if editing an existing session)
    if (entries.length > 0) {
      entries.forEach((row) => {
        seenRowIds.add(row.rowId);
        pushRow({
          row,
          sessionId: activeRekapanId,
          depo: header.depo,
          kategori: header.kategori,
          sumberFallback: normalizeSumberBarang(row.sumberBarang),
          periode: header.periode,
          petugas: header.petugas,
        });
      });
    }

    // 2. Saved rekapan records (skip activeRekapanId if already replaced by live entries above)
    rekapanList.forEach((rec) => {
      if (activeRekapanId && rec.id === activeRekapanId) return;
      const fallbackJenis = rec.sumberBarang
        ? normalizeSumberBarang(rec.sumberBarang)
        : (() => {
            const k = (rec.kategori || '').trim().toUpperCase();
            if (k === 'APBD' || k === 'HIBAH' || k === 'REGULER') return k;
            return 'REGULER';
          })();

      rec.entries.forEach((row) => {
        if (seenRowIds.has(row.rowId)) return;
        seenRowIds.add(row.rowId);
        pushRow({
          row,
          sessionId: rec.id,
          depo: rec.depo,
          kategori: rec.kategori,
          sumberFallback: fallbackJenis,
          periode: rec.periode,
          petugas: rec.petugas || '',
        });
      });
    });

    return result;
  }, [entries, activeRekapanId, header, rekapanList]);

  const primaryAction = useMemo(() => {
    if (activeTab === 'rekap') {
      return {
        label: 'Cetak PDF',
        disabled: false,
        action: () => {
          if (blankoPdfExportRef.current) blankoPdfExportRef.current();
          else window.print();
        },
      };
    }
    if (activeTab === 'expired') {
      return {
        label: 'Cetak Daftar',
        disabled: expiredItems.length === 0,
        action: () => window.print(),
      };
    }
    if (activeTab === 'troley') {
      return {
        label: 'Cetak Troli',
        disabled: false,
        action: () => window.print(),
      };
    }
    if (activeTab === 'master') {
      if (!isMasterUnlocked) {
        return {
          label: 'Terkunci',
          disabled: true,
          action: () => {},
        };
      }
      return {
        label: 'Tambah Obat',
        disabled: false,
        action: () => {
          setEditingMedicine(null);
          setMedicineModalOpen(true);
        },
      };
    }
    if (activeTab === 'riwayat') {
      return { label: 'Input Baru', disabled: false, action: () => handleNewSession() };
    }
    return {
      label: 'Simpan Draft',
      disabled: entries.length === 0,
      action: handleSaveDraftToRekapan,
    };
  }, [
    activeTab,
    entries.length,
    expiredItems.length,
    isMasterUnlocked,
    handleNewSession,
    handleSaveDraftToRekapan,
  ]);

  return (
    <div className="min-h-screen bg-[#F6F8F9] text-[#0F172A] flex flex-col md:flex-row">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        rekapanCount={rekapanList.length}
        expiredCount={expiredItems.length}
        isSaving={false}
        onPrimaryAction={primaryAction.action}
        primaryActionLabel={primaryAction.label}
        primaryActionDisabled={primaryAction.disabled}
      />

      <main className="flex-1 min-w-0">
        {activeTab === 'form' && (
          <FormIsianView
            medicines={allMedicines}
            header={header}
            onChangeHeader={handleChangeHeader}
            entries={entries}
            onAddEntry={handleAddEntry}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onClearAllEntries={handleClearAllEntries}
            onOpenRekap={() => setActiveTab('rekap')}
            onSaveDraft={handleSaveDraftToRekapan}
            onNewSession={() => handleNewSession()}
            activeSessionId={activeRekapanId}
            isDirty={isDirty}
            isSaving={false}
          />
        )}

        {activeTab === 'rekap' && (
          <RekapBlankoView
            header={header}
            rows={entries}
            activeSessionId={activeRekapanId}
            isDirty={isDirty}
            isSaving={false}
            onChangeHeader={handleChangeHeader}
            onUpdateRow={(updated) => {
              setEntries((prev) => prev.map((r) => (r.rowId === updated.rowId ? updated : r)));
              setIsDirty(true);
            }}
            onAddRow={(added) => {
              setEntries((prev) => [...prev, added]);
              setIsDirty(true);
            }}
            onDeleteRow={(rowId) => {
              setEntries((prev) => prev.filter((r) => r.rowId !== rowId));
              setIsDirty(true);
            }}
            onBackToForm={() => setActiveTab('form')}
            onSaveDraft={handleSaveDraftToRekapan}
            onRegisterExportPdf={(fn) => {
              blankoPdfExportRef.current = fn;
            }}
          />
        )}

        {activeTab === 'riwayat' && (
          <RiwayatView
            sessions={rekapanList}
            activeSessionId={activeRekapanId}
            onOpenSession={handleOpenRekapan}
            onOpenCombined={({ depo, kategori, periode, petugas, entries: mergedRows }) => {
              setActiveRekapanId(null);
              setHeader({
                periode: periode || getCurrentPeriodeLabel(),
                depo,
                kategori,
                petugas: petugas || '',
                catatan: '',
              });
              setEntries(mergedRows.map((r) => ({ ...r })));
              setIsDirty(false);
              setActiveTab('rekap');
            }}
            onDuplicateSession={handleDuplicateRekapan}
            onDeleteSession={handleDeleteRekapan}
            onNewSession={handleNewSession}
          />
        )}

        {activeTab === 'expired' && (
          <ObatExpiredView
            items={expiredItems}
            sessions={rekapanList}
            onOpenSession={handleOpenRekapan}
            onGoToForm={() => setActiveTab('form')}
          />
        )}

        {activeTab === 'troley' && (
          <TroleyEmergensiView
            store={troleyStore}
            onUpdateStore={setTroleyStore}
            onNotify={showToast}
          />
        )}

        {activeTab === 'master' && (
          <MasterObatView
            medicines={allMedicines}
            isUnlocked={isMasterUnlocked}
            onUnlock={() => setIsMasterUnlocked(true)}
            onLock={() => {
              setIsMasterUnlocked(false);
              setMedicineModalOpen(false);
            }}
            onAddMedicine={() => {
              setEditingMedicine(null);
              setMedicineModalOpen(true);
            }}
            onEditMedicine={(med) => {
              setEditingMedicine(med);
              setMedicineModalOpen(true);
            }}
            onDeleteMedicine={handleDeleteCustomMedicine}
            onImportMedicines={handleImportMedicines}
          />
        )}
      </main>

      <MedicineModal
        open={medicineModalOpen}
        initial={editingMedicine}
        onClose={() => setMedicineModalOpen(false)}
        onSubmit={handleSaveMedicine}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed top-16 md:top-4 right-4 z-50 max-w-sm bg-[#0F172A] text-white text-xs font-medium px-4 py-3 rounded-md shadow-lg flex items-center gap-2.5"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#5EEAD4] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#CBD5E1] shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#94A3B8] hover:text-white cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PharmaSOApp />
    </ErrorBoundary>
  );
}
