import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  writeBatch,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { firestoreDb } from './firebaseClient';

export async function fsSetDoc(colName, id, data) {
  if (!firestoreDb) return;
  await setDoc(doc(firestoreDb, colName, id), data, { merge: true });
}

export async function fsUpdateDoc(colName, id, updates) {
  if (!firestoreDb) return;
  await updateDoc(doc(firestoreDb, colName, id), updates);
}

export async function fsDeleteDoc(colName, id) {
  if (!firestoreDb) return;
  await deleteDoc(doc(firestoreDb, colName, id));
}

export async function fetchAllFirestoreData() {
  if (!firestoreDb) return null;

  const [
    settingsSnap,
    staffSnap,
    supSnap,
    custSnap,
    prodSnap,
    barcodeSnap,
    purSnap,
    lotsSnap,
    salesSnap,
    txnsSnap,
    impSnap,
    auditSnap,
  ] = await Promise.all([
    getDocs(collection(firestoreDb, 'shop_settings')),
    getDocs(collection(firestoreDb, 'staff_profiles')),
    getDocs(collection(firestoreDb, 'suppliers')),
    getDocs(collection(firestoreDb, 'customers')),
    getDocs(collection(firestoreDb, 'products')),
    getDocs(collection(firestoreDb, 'product_barcodes')),
    getDocs(query(collection(firestoreDb, 'purchases'), orderBy('date', 'desc'), limit(250))),
    getDocs(collection(firestoreDb, 'purchase_lots')),
    getDocs(query(collection(firestoreDb, 'sales'), orderBy('date', 'desc'), limit(300))),
    getDocs(
      query(collection(firestoreDb, 'stock_transactions'), orderBy('date', 'desc'), limit(100))
    ),
    getDocs(
      query(collection(firestoreDb, 'import_history'), orderBy('createdAt', 'desc'), limit(50))
    ),
    getDocs(
      query(collection(firestoreDb, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100))
    ),
  ]);

  const settingsDoc = settingsSnap.docs[0];

  return {
    settings: settingsDoc ? { id: settingsDoc.id, ...settingsDoc.data() } : null,
    staff: staffSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    suppliers: supSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    customers: custSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    products: prodSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    barcodeMappings: barcodeSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    purchases: purSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    purchaseLots: lotsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    sales: salesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    stockTxns: txnsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    importHistory: impSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    auditLogs: auditSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}

/**
 * Atomic Firestore Transaction for POS Sales:
 * Validates stock, deducts product quantities, updates FIFO purchase lots,
 * and writes the sale invoice atomically.
 */
export async function firestoreCreateSaleWithFifo({
  sale,
  lotUpdates = [],
  allowNegativeStock = false,
}) {
  if (!firestoreDb) return;

  await runTransaction(firestoreDb, async (tx) => {
    // 1. Read all product docs first (Firestore requirement: all reads before writes)
    const prodSnaps = [];
    for (const item of sale.items) {
      const pRef = doc(firestoreDb, 'products', item.productId);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists()) {
        throw new Error(`Product "${item.name}" no longer exists in Firestore.`);
      }
      const currentQty = Number(pSnap.data().quantity || 0);
      if (!allowNegativeStock && item.quantity > currentQty) {
        throw new Error(
          `Insufficient stock for ${pSnap.data().name}. Available: ${currentQty}`
        );
      }
      prodSnaps.push({ ref: pRef, currentQty, soldQty: Number(item.quantity) });
    }

    // Read all lot docs to update
    const lotSnaps = [];
    for (const lu of lotUpdates) {
      const lRef = doc(firestoreDb, 'purchase_lots', lu.id);
      const lSnap = await tx.get(lRef);
      if (lSnap.exists()) {
        lotSnaps.push({
          ref: lRef,
          soldQty: Number(lu.soldQty),
          remainingQty: Number(lu.remainingQty),
        });
      }
    }

    // 2. Perform all writes atomically
    for (const ps of prodSnaps) {
      const nextQty = allowNegativeStock
        ? ps.currentQty - ps.soldQty
        : Math.max(0, ps.currentQty - ps.soldQty);
      tx.update(ps.ref, { quantity: nextQty });
    }

    for (const ls of lotSnaps) {
      tx.update(ls.ref, {
        soldQty: ls.soldQty,
        remainingQty: ls.remainingQty,
      });
    }

    tx.set(doc(firestoreDb, 'sales', sale.id), sale);
  });
}

/**
 * Atomic Batch Write for Purchase Confirmation (Purchase + Products + Lots + Supplier Balance)
 */
export async function firestoreConfirmPurchase({
  purchase,
  productsToSave = [],
  newLots = [],
  newMappings = [],
  supplierUpdate = null,
}) {
  if (!firestoreDb) return;
  const batch = writeBatch(firestoreDb);

  batch.set(doc(firestoreDb, 'purchases', purchase.id), purchase);

  productsToSave.forEach((p) => {
    batch.set(doc(firestoreDb, 'products', p.id), p, { merge: true });
  });

  newLots.forEach((l) => {
    batch.set(doc(firestoreDb, 'purchase_lots', l.id), l);
  });

  newMappings.forEach((m) => {
    batch.set(doc(firestoreDb, 'product_barcodes', m.id), m);
  });

  if (supplierUpdate) {
    batch.update(doc(firestoreDb, 'suppliers', supplierUpdate.id), {
      outstandingBalance: supplierUpdate.outstandingBalance,
    });
  }

  await batch.commit();
}

/**
 * Chunked Batch Write for Excel/CSV Product Imports (handles >500 ops safely)
 */
export async function firestoreBatchImportProducts({
  productsToSave = [],
  newMappings = [],
  newSuppliers = [],
  newLots = [],
  historyEntry,
  auditEntry,
}) {
  if (!firestoreDb) return;

  const ops = [];
  newSuppliers.forEach((s) =>
    ops.push({ ref: doc(firestoreDb, 'suppliers', s.id), data: s, merge: true })
  );
  productsToSave.forEach((p) =>
    ops.push({ ref: doc(firestoreDb, 'products', p.id), data: p, merge: true })
  );
  newMappings.forEach((m) =>
    ops.push({ ref: doc(firestoreDb, 'product_barcodes', m.id), data: m, merge: false })
  );
  newLots.forEach((l) =>
    ops.push({ ref: doc(firestoreDb, 'purchase_lots', l.id), data: l, merge: false })
  );
  if (historyEntry) {
    ops.push({ ref: doc(firestoreDb, 'import_history', historyEntry.id), data: historyEntry, merge: false });
  }
  if (auditEntry) {
    ops.push({ ref: doc(firestoreDb, 'audit_logs', auditEntry.id), data: auditEntry, merge: false });
  }

  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(firestoreDb);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    slice.forEach((op) => {
      if (op.merge) batch.set(op.ref, op.data, { merge: true });
      else batch.set(op.ref, op.data);
    });
    await batch.commit();
  }
}
