import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  type DraftEntryRow,
  type Medicine,
  type SessionHeaderDraft,
  type SessionStatus,
  type StockOpnameItemRecord,
  type StockOpnameSessionRecord,
} from '../types/stockOpname';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clampText, generateSafeId, getRowMetrics, isRowFilled } from './utils';

function toMillis(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  return undefined;
}

export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  photoURL: string | null;
}): Promise<void> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    const displayName = clampText(user.displayName || 'Petugas Farmasi', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    const photoUrl = clampText(user.photoURL || '', BLUEPRINT_LIMITS.PHOTO_URL_MAX);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      if (existingData.displayName !== displayName || (existingData.photoUrl || '') !== photoUrl) {
        await updateDoc(userRef, {
          displayName,
          photoUrl,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCustomMedicines(userId: string): Promise<Medicine[]> {
  const path = `users/${userId}/medicines`;
  try {
    const q = query(collection(db, 'users', userId, 'medicines'), orderBy('namaObat', 'asc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        namaObat: String(data.namaObat || ''),
        namaPabrik: String(data.namaPabrik || ''),
        kategori: String(data.kategori || 'Lainnya'),
        satuan: String(data.satuan || 'Tablet'),
        defaultNoBatch: data.defaultNoBatch ? String(data.defaultNoBatch) : undefined,
        defaultExp: data.defaultExp ? String(data.defaultExp) : undefined,
        defaultStockKom: typeof data.defaultStockKom === 'number' ? data.defaultStockKom : undefined,
        isCustom: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomMedicine(
  userId: string,
  input: Omit<Medicine, 'id' | 'isCustom'> & { id?: string }
): Promise<Medicine> {
  const isNew = !input.id;
  const medId = input.id && BLUEPRINT_LIMITS.ID_REGEX.test(input.id) ? input.id : generateSafeId('cmed');
  const path = `users/${userId}/medicines/${medId}`;
  const medRef = doc(db, 'users', userId, 'medicines', medId);

  const payload: Record<string, unknown> = {
    namaObat: clampText(input.namaObat, BLUEPRINT_LIMITS.NAMA_OBAT_MAX),
    namaPabrik: clampText(input.namaPabrik, BLUEPRINT_LIMITS.NAMA_PABRIK_MAX),
    kategori: clampText(input.kategori || 'Lainnya', BLUEPRINT_LIMITS.MEDICINE_KATEGORI_MAX),
    satuan: clampText(input.satuan || 'Tablet', BLUEPRINT_LIMITS.SATUAN_MAX),
    updatedAt: serverTimestamp(),
  };

  if (input.defaultNoBatch !== undefined) {
    payload.defaultNoBatch = clampText(input.defaultNoBatch, BLUEPRINT_LIMITS.NO_BATCH_MAX);
  }
  if (input.defaultExp !== undefined) {
    payload.defaultExp = clampText(input.defaultExp, BLUEPRINT_LIMITS.EXP_MAX);
  }
  if (typeof input.defaultStockKom === 'number' && Number.isFinite(input.defaultStockKom)) {
    payload.defaultStockKom = Math.max(0, Math.min(input.defaultStockKom, BLUEPRINT_LIMITS.STOCK_MAX));
  }

  try {
    if (isNew) {
      await setDoc(medRef, {
        ...payload,
        id: medId,
        ownerId: userId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(medRef, payload);
    }

    return {
      id: medId,
      namaObat: String(payload.namaObat),
      namaPabrik: String(payload.namaPabrik),
      kategori: String(payload.kategori),
      satuan: String(payload.satuan),
      defaultNoBatch: typeof payload.defaultNoBatch === 'string' ? payload.defaultNoBatch : undefined,
      defaultExp: typeof payload.defaultExp === 'string' ? payload.defaultExp : undefined,
      defaultStockKom: typeof payload.defaultStockKom === 'number' ? payload.defaultStockKom : undefined,
      isCustom: true,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCustomMedicine(userId: string, medicineId: string): Promise<void> {
  const path = `users/${userId}/medicines/${medicineId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'medicines', medicineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSessions(userId: string): Promise<StockOpnameSessionRecord[]> {
  const path = `users/${userId}/sessions`;
  try {
    const q = query(collection(db, 'users', userId, 'sessions'), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || userId),
        periode: String(data.periode || ''),
        depo: String(data.depo || ''),
        kategori: String(data.kategori || ''),
        petugas: data.petugas ? String(data.petugas) : '',
        catatan: data.catatan ? String(data.catatan) : '',
        status: data.status === 'final' ? 'final' : 'draft',
        totalItem: Number(data.totalItem || 0),
        totalSesuai: Number(data.totalSesuai || 0),
        totalKurang: Number(data.totalKurang || 0),
        totalLebih: Number(data.totalLebih || 0),
        totalSelisih: Number(data.totalSelisih || 0),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSessionItems(
  userId: string,
  sessionId: string
): Promise<StockOpnameItemRecord[]> {
  const path = `users/${userId}/sessions/${sessionId}/items`;
  try {
    const q = query(
      collection(db, 'users', userId, 'sessions', sessionId, 'items'),
      orderBy('namaObat', 'asc'),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || userId),
        sessionId: String(data.sessionId || sessionId),
        medicineId: String(data.medicineId || ''),
        namaObat: String(data.namaObat || ''),
        namaPabrik: String(data.namaPabrik || ''),
        kategori: data.kategori ? String(data.kategori) : '',
        satuan: data.satuan ? String(data.satuan) : '',
        exp: String(data.exp || ''),
        noBatch: String(data.noBatch || ''),
        stockKom: Number(data.stockKom || 0),
        stockFisik: Number(data.stockFisik || 0),
        selisih: Number(data.selisih || 0),
        ket: String(data.ket || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function computeSummaryFromRows(rows: DraftEntryRow[]) {
  const filled = rows.filter(isRowFilled);
  let totalSesuai = 0;
  let totalKurang = 0;
  let totalLebih = 0;
  let totalSelisih = 0;
  filled.forEach((row) => {
    const { selisih } = getRowMetrics(row);
    totalSelisih += selisih;
    if (selisih === 0) totalSesuai += 1;
    else if (selisih < 0) totalKurang += 1;
    else totalLebih += 1;
  });
  return {
    totalItem: filled.length,
    totalSesuai,
    totalKurang,
    totalLebih,
    totalSelisih: Math.round(totalSelisih * 100) / 100,
  };
}

export async function saveSessionWithFilledItems(params: {
  userId: string;
  existingSessionId?: string | null;
  existingItemIds?: string[];
  header: SessionHeaderDraft;
  rows: DraftEntryRow[];
  status: SessionStatus;
}): Promise<{ sessionId: string; savedItemIds: string[]; session: StockOpnameSessionRecord }> {
  const { userId, existingSessionId, existingItemIds = [], header, rows, status } = params;
  const filledRows = rows.filter(isRowFilled);
  if (filledRows.length === 0) {
    throw new Error('Belum ada data obat yang diisi untuk disimpan.');
  }

  const isUpdate = Boolean(existingSessionId);
  const sessionId = existingSessionId || generateSafeId('so');
  const sessionPath = `users/${userId}/sessions/${sessionId}`;
  const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
  const summary = computeSummaryFromRows(filledRows);

  const headerData = {
    periode: clampText(header.periode || 'Periode Berjalan', BLUEPRINT_LIMITS.PERIODE_MAX),
    depo: clampText(header.depo || 'Gudang Farmasi Utama', BLUEPRINT_LIMITS.DEPO_MAX),
    kategori: clampText(header.kategori || 'Semua Kategori', BLUEPRINT_LIMITS.KATEGORI_MAX),
    petugas: clampText(header.petugas || '', BLUEPRINT_LIMITS.PETUGAS_MAX),
    catatan: clampText(header.catatan || '', BLUEPRINT_LIMITS.CATATAN_MAX),
    status,
    ...summary,
    updatedAt: serverTimestamp(),
  };

  try {
    // Firestore writeBatch limit is 500 ops; chunk cleanly if large
    const existingSet = new Set(existingItemIds);
    const nextIds: string[] = [];
    const normalizedItems = filledRows.map((row) => {
      const safeItemId = BLUEPRINT_LIMITS.ID_REGEX.test(row.rowId)
        ? row.rowId
        : generateSafeId('item');
      nextIds.push(safeItemId);
      const { kom, fisik, selisih } = getRowMetrics(row);
      const safeMedId = BLUEPRINT_LIMITS.ID_REGEX.test(row.medicineId)
        ? row.medicineId
        : generateSafeId('med');
      return {
        itemId: safeItemId,
        isExisting: existingSet.has(safeItemId),
        payload: {
          id: safeItemId,
          ownerId: userId,
          sessionId,
          medicineId: safeMedId.slice(0, BLUEPRINT_LIMITS.ID_MAX),
          namaObat: clampText(row.namaObat, BLUEPRINT_LIMITS.NAMA_OBAT_MAX),
          namaPabrik: clampText(row.namaPabrik, BLUEPRINT_LIMITS.NAMA_PABRIK_MAX),
          kategori: clampText(row.kategori || 'Lainnya', BLUEPRINT_LIMITS.MEDICINE_KATEGORI_MAX),
          satuan: clampText(row.satuan || 'Tablet', BLUEPRINT_LIMITS.SATUAN_MAX),
          exp: clampText(row.exp, BLUEPRINT_LIMITS.EXP_MAX),
          noBatch: clampText(row.noBatch, BLUEPRINT_LIMITS.NO_BATCH_MAX),
          stockKom: kom,
          stockFisik: fisik,
          selisih,
          ket: clampText(row.ket, BLUEPRINT_LIMITS.KET_MAX),
        },
      };
    });

    const nextIdSet = new Set(nextIds);
    const removedIds = existingItemIds.filter((id) => !nextIdSet.has(id));

    // Commit session + items (first batch up to 400 ops)
    const batchOps: Array<(b: ReturnType<typeof writeBatch>) => void> = [];

    if (!isUpdate) {
      batchOps.push((b) =>
        b.set(sessionRef, {
          ...headerData,
          id: sessionId,
          ownerId: userId,
          createdAt: serverTimestamp(),
        })
      );
    } else {
      batchOps.push((b) => b.update(sessionRef, headerData));
    }

    normalizedItems.forEach((item) => {
      const ref = doc(db, 'users', userId, 'sessions', sessionId, 'items', item.itemId);
      if (item.isExisting) {
        batchOps.push((b) =>
          b.update(ref, {
            medicineId: item.payload.medicineId,
            namaObat: item.payload.namaObat,
            namaPabrik: item.payload.namaPabrik,
            kategori: item.payload.kategori,
            satuan: item.payload.satuan,
            exp: item.payload.exp,
            noBatch: item.payload.noBatch,
            stockKom: item.payload.stockKom,
            stockFisik: item.payload.stockFisik,
            selisih: item.payload.selisih,
            ket: item.payload.ket,
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        batchOps.push((b) =>
          b.set(ref, {
            ...item.payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    });

    removedIds.forEach((remId) => {
      const ref = doc(db, 'users', userId, 'sessions', sessionId, 'items', remId);
      batchOps.push((b) => b.delete(ref));
    });

    const CHUNK = 400;
    for (let i = 0; i < batchOps.length; i += CHUNK) {
      const batch = writeBatch(db);
      batchOps.slice(i, i + CHUNK).forEach((fn) => fn(batch));
      await batch.commit();
    }

    return {
      sessionId,
      savedItemIds: nextIds,
      session: {
        id: sessionId,
        ownerId: userId,
        periode: headerData.periode,
        depo: headerData.depo,
        kategori: headerData.kategori,
        petugas: headerData.petugas,
        catatan: headerData.catatan,
        status,
        ...summary,
        updatedAtMs: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}

export async function deleteSessionAndItems(userId: string, sessionId: string): Promise<void> {
  const path = `users/${userId}/sessions/${sessionId}`;
  try {
    const itemsSnap = await getDocs(
      query(collection(db, 'users', userId, 'sessions', sessionId, 'items'), limit(500))
    );
    const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
    itemsSnap.docs.forEach((d) => ops.push((b) => b.delete(d.ref)));
    ops.push((b) => b.delete(doc(db, 'users', userId, 'sessions', sessionId)));

    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      ops.slice(i, i + CHUNK).forEach((fn) => fn(batch));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
