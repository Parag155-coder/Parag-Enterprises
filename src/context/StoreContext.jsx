import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  initialProducts,
  initialSuppliers,
  initialCustomers,
  initialSales,
  initialPurchases,
  initialPurchaseLots,
  initialStaff,
  initialSettings,
} from '../data/demoData';
import { getDaysUntilExpiry, getTodayISO } from '../utils/formatters';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { fetchAllStoreData } from '../lib/supabaseSync';
import {
  isFirebaseConfigured,
  firebaseAuth,
} from '../lib/firebaseClient';
import {
  fetchAllFirestoreData,
  fsSetDoc,
  fsUpdateDoc,
  fsDeleteDoc,
  firestoreCreateSaleWithFifo,
  firestoreConfirmPurchase,
  firestoreBatchImportProducts,
} from '../lib/firestoreSync';
import {
  normalizeBarcodeText,
  detectBarcodeType,
  findProductByExactBarcode,
  findProductsByExactBarcode,
} from '../utils/barcodeHelpers';

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Prevent QuotaExceededError crash when 10k+ products exceed 5MB localStorage limit
  }
}

const StoreContext = createContext(null);

const STORAGE_KEYS = {
  products: 'pe_v5_products',
  suppliers: 'pe_v5_suppliers',
  customers: 'pe_v5_customers',
  sales: 'pe_v5_sales',
  purchases: 'pe_v5_purchases',
  purchaseLots: 'pe_v5_purchase_lots',
  stockTxns: 'pe_v5_stock_txns',
  staff: 'pe_v5_staff',
  activeStaffId: 'pe_v5_active_staff',
  settings: 'pe_v5_settings',
  activityNotifs: 'pe_v5_activity_notifs',
  readNotifIds: 'pe_v5_read_notifs',
  posDrafts: 'pe_v5_pos_drafts',
  barcodeMappings: 'pe_v5_barcode_mappings',
  importHistory: 'pe_v5_import_history',
  auditLogs: 'pe_v5_audit_logs',
  scannerConfig: 'pe_v5_scanner_config',
};

function loadState(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState(() => loadState(STORAGE_KEYS.products, initialProducts));
  const [suppliers, setSuppliers] = useState(() => loadState(STORAGE_KEYS.suppliers, initialSuppliers));
  const [customers, setCustomers] = useState(() => loadState(STORAGE_KEYS.customers, initialCustomers));
  const [sales, setSales] = useState(() => loadState(STORAGE_KEYS.sales, initialSales));
  const [purchases, setPurchases] = useState(() => loadState(STORAGE_KEYS.purchases, initialPurchases));
  const [purchaseLots, setPurchaseLots] = useState(() =>
    loadState(STORAGE_KEYS.purchaseLots, initialPurchaseLots)
  );
  const [stockTxns, setStockTxns] = useState(() => loadState(STORAGE_KEYS.stockTxns, []));
  const [staff, setStaff] = useState(() => loadState(STORAGE_KEYS.staff, initialStaff));
  const [activeStaffId, setActiveStaffId] = useState(() =>
    loadState(STORAGE_KEYS.activeStaffId, initialStaff[0].id)
  );
  const [settings, setSettings] = useState(() => loadState(STORAGE_KEYS.settings, initialSettings));
  const [activityNotifs, setActivityNotifs] = useState(() =>
    loadState(STORAGE_KEYS.activityNotifs, [])
  );
  const [readNotifIds, setReadNotifIds] = useState(() => loadState(STORAGE_KEYS.readNotifs, []));
  const [posDrafts, setPosDrafts] = useState(() => loadState(STORAGE_KEYS.posDrafts, []));
  const [barcodeMappings, setBarcodeMappings] = useState(() =>
    loadState(STORAGE_KEYS.barcodeMappings, [])
  );
  const [importHistory, setImportHistory] = useState(() =>
    loadState(STORAGE_KEYS.importHistory, [])
  );
  const [auditLogs, setAuditLogs] = useState(() => loadState(STORAGE_KEYS.auditLogs, []));
  const [scannerConfig, setScannerConfig] = useState(() =>
    loadState(STORAGE_KEYS.scannerConfig, {
      suffix: 'Enter',
      preserveLeadingZeros: true,
      debounceMs: 150,
    })
  );
  const [toasts, setToasts] = useState([]);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured || isSupabaseConfigured);

  // Native Firebase Auth (Primary) or Supabase Auth fallback
  useEffect(() => {
    if (isFirebaseConfigured && firebaseAuth) {
      const unsub = onAuthStateChanged(firebaseAuth, (user) => {
        setSession(user ? { user: { id: user.uid, email: user.email } } : null);
        setAuthLoading(false);
      });
      return () => unsub();
    }

    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data?.session || null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Hydrate all store data from Cloud Firestore (or Supabase) on login
  useEffect(() => {
    if (!session) return;
    let active = true;

    if (isFirebaseConfigured) {
      fetchAllFirestoreData()
        .then((data) => {
          if (!active || !data) return;
          if (data.settings) setSettings(data.settings);
          if (data.staff.length > 0) {
            setStaff(data.staff);
            const me = data.staff.find(
              (s) => s.userId === session.user.id || s.id === session.user.id
            );
            if (me) setActiveStaffId(me.id);
          }
          if (data.suppliers.length > 0) setSuppliers(data.suppliers);
          if (data.customers.length > 0) setCustomers(data.customers);
          if (data.products.length > 0) setProducts(data.products);
          if (data.barcodeMappings.length > 0) setBarcodeMappings(data.barcodeMappings);
          if (data.purchases.length > 0) setPurchases(data.purchases);
          if (data.purchaseLots.length > 0) setPurchaseLots(data.purchaseLots);
          if (data.sales.length > 0) setSales(data.sales);
          if (data.stockTxns.length > 0) setStockTxns(data.stockTxns);
          if (data.importHistory.length > 0) setImportHistory(data.importHistory);
          if (data.auditLogs.length > 0) setAuditLogs(data.auditLogs);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }

    if (!isSupabaseConfigured) return;
    fetchAllStoreData()
      .then((data) => {
        if (!active || !data) return;
        if (data.settings) setSettings(data.settings);
        if (data.staff.length > 0) {
          setStaff(data.staff);
          const me = data.staff.find((s) => s.userId === session.user.id);
          if (me) setActiveStaffId(me.id);
        }
        if (data.suppliers.length > 0) setSuppliers(data.suppliers);
        if (data.customers.length > 0) setCustomers(data.customers);
        if (data.products.length > 0) setProducts(data.products);
        if (data.purchases.length > 0) setPurchases(data.purchases);
        if (data.purchaseLots.length > 0) setPurchaseLots(data.purchaseLots);
        if (data.sales.length > 0) setSales(data.sales);
        if (data.stockTxns.length > 0) setStockTxns(data.stockTxns);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session]);

  const signIn = useCallback(async (email, password) => {
    if (isFirebaseConfigured && firebaseAuth) {
      return signInWithEmailAndPassword(firebaseAuth, email, password);
    }
    if (!supabase) throw new Error('Auth is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }, []);

  const signUpAdmin = useCallback(async (name, email, password) => {
    if (isFirebaseConfigured && firebaseAuth) {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
      const profile = {
        id: cred.user.uid,
        userId: cred.user.uid,
        name: name.trim(),
        username: email.split('@')[0],
        role: 'Admin',
        status: 'Active',
        createdAt: new Date().toISOString(),
      };
      await fsSetDoc('staff_profiles', cred.user.uid, profile);
      return cred;
    }
    if (!supabase) throw new Error('Auth is not configured.');
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (data?.user) {
      await supabase.from('staff_profiles').insert({
        user_id: data.user.id,
        name: name.trim(),
        username: email.split('@')[0],
        role: 'Admin',
        status: 'Active',
      });
    }
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (isFirebaseConfigured && firebaseAuth) {
      await firebaseSignOut(firebaseAuth);
      setSession(null);
      return;
    }
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  // Persist to localStorage safely (never crashes on 10k+ products)
  useEffect(() => safeSetStorage(STORAGE_KEYS.products, products), [products]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.suppliers, suppliers), [suppliers]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.customers, customers), [customers]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.sales, sales), [sales]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.purchases, purchases), [purchases]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.purchaseLots, purchaseLots), [purchaseLots]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.stockTxns, stockTxns), [stockTxns]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.staff, staff), [staff]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.activeStaffId, activeStaffId), [activeStaffId]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.settings, settings), [settings]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.activityNotifs, activityNotifs), [activityNotifs]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.readNotifs, readNotifIds), [readNotifIds]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.posDrafts, posDrafts), [posDrafts]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.barcodeMappings, barcodeMappings), [barcodeMappings]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.importHistory, importHistory), [importHistory]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.auditLogs, auditLogs), [auditLogs]);
  useEffect(() => safeSetStorage(STORAGE_KEYS.scannerConfig, scannerConfig), [scannerConfig]);

  const showToast = useCallback((message, type = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const activeStaff = useMemo(
    () => staff.find((s) => s.id === activeStaffId) || staff[0],
    [staff, activeStaffId]
  );

  // Generate unique internal Code 128 barcode (checks products + legacy barcode mappings)
  const generateInternalBarcode = useCallback(() => {
    const existingCodes = new Set([
      ...products.map((p) => normalizeBarcodeText(p.barcode).toUpperCase()),
      ...barcodeMappings.map((m) => normalizeBarcodeText(m.barcode).toUpperCase()),
    ]);
    let num = 100001 + products.length;
    let candidate = `PE${num}`;
    while (existingCodes.has(candidate)) {
      num++;
      candidate = `PE${num}`;
    }
    return candidate;
  }, [products, barcodeMappings]);

  const logAudit = useCallback(
    (action, entityType, entityId, details = {}) => {
      const entry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        action,
        entityType,
        entityId,
        details,
        performedBy: `${activeStaff?.name || 'Staff'} (${activeStaff?.role || 'Admin'})`,
        createdAt: new Date().toISOString(),
      };
      setAuditLogs((prev) => [entry, ...prev.slice(0, 199)]);
      if (isFirebaseConfigured) {
        fsSetDoc('audit_logs', entry.id, entry).catch(() => {});
      }
    },
    [activeStaff]
  );

  // Lookup product(s) by exact barcode (checks barcodeMappings first, then products)
  const findProductByBarcode = useCallback(
    (code) => findProductByExactBarcode(code, products, barcodeMappings),
    [products, barcodeMappings]
  );

  const findProductsByBarcode = useCallback(
    (code) => findProductsByExactBarcode(code, products, barcodeMappings),
    [products, barcodeMappings]
  );

  // Add a barcode mapping (Midvision, Manufacturer, or Internal) with duplicate check
  const addBarcodeMapping = useCallback(
    ({ productId, barcode, barcodeType, isPrimary = false }) => {
      const exact = normalizeBarcodeText(barcode);
      if (!exact) {
        showToast('Barcode cannot be empty.', 'error');
        return null;
      }
      const existing = findProductByExactBarcode(exact, products, barcodeMappings);
      if (existing) {
        showToast(
          `Duplicate barcode "${exact}" is already assigned to "${existing.product.name}".`,
          'error'
        );
        return null;
      }
      const newMapping = {
        id: `bmap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        productId,
        barcode: exact,
        barcodeType: barcodeType || detectBarcodeType(exact),
        isPrimary,
        createdAt: new Date().toISOString(),
      };
      setBarcodeMappings((prev) => [...prev, newMapping]);
      if (isFirebaseConfigured) {
        fsSetDoc('product_barcodes', newMapping.id, newMapping).catch(() => {});
      }
      logAudit('BARCODE_MAPPED', 'product_barcodes', newMapping.id, {
        productId,
        barcode: exact,
        barcodeType: newMapping.barcodeType,
      });
      showToast(`Barcode "${exact}" mapped successfully.`);
      return newMapping;
    },
    [products, barcodeMappings, logAudit, showToast]
  );

  const removeBarcodeMapping = useCallback(
    (mappingId, confirmLegacy = false) => {
      const target = barcodeMappings.find((m) => m.id === mappingId);
      if (!target) return false;
      if (target.barcodeType === 'midvision' && !confirmLegacy) {
        showToast('Legacy Midvision barcodes are protected from accidental deletion.', 'error');
        return false;
      }
      setBarcodeMappings((prev) => prev.filter((m) => m.id !== mappingId));
      if (isFirebaseConfigured) {
        fsDeleteDoc('product_barcodes', mappingId).catch(() => {});
      }
      logAudit('BARCODE_REMOVED', 'product_barcodes', mappingId, {
        barcode: target.barcode,
        barcodeType: target.barcodeType,
      });
      showToast(`Barcode "${target.barcode}" removed.`, 'info');
      return true;
    },
    [barcodeMappings, logAudit, showToast]
  );

  // Product CRUD
  const addProduct = useCallback(
    (productData) => {
      const barcodeVal = normalizeBarcodeText(productData.barcode) || generateInternalBarcode();
      const sameBarcodeMatches = findProductsByExactBarcode(barcodeVal, products, barcodeMappings);
      const exactSameVariant = sameBarcodeMatches.find(
        (m) =>
          m.product.name.trim().toLowerCase() === (productData.name || '').trim().toLowerCase() &&
          Number(m.product.mrp || 0) === Number(productData.mrp || 0) &&
          Number(m.product.sellingPrice || 0) === Number(productData.sellingPrice || 0)
      );
      if (exactSameVariant) {
        showToast(
          `Same product "${exactSameVariant.product.name}" with MRP ₹${exactSameVariant.product.mrp} already exists on barcode "${barcodeVal}".`,
          'error'
        );
        return null;
      }
      const prodId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const newProduct = {
        ...productData,
        id: prodId,
        image: productData.image || '📦',
        brand: productData.brand || productData.manufacturer || 'General Brand',
        sku:
          (productData.sku || '').trim() ||
          `PE-${Math.floor(1000 + Math.random() * 9000)}`,
        barcode: barcodeVal,
        isInternalBarcode:
          productData.isInternalBarcode ?? barcodeVal.toUpperCase().startsWith('PE'),
        unit: productData.unit || 'pcs',
        quantity: Number(productData.quantity) || 0,
        purchasePrice: Number(productData.purchasePrice) || 0,
        sellingPrice: Number(productData.sellingPrice) || 0,
        mrp: Number(productData.mrp) || 0,
        gst: Number(productData.gst) || 0,
        minStock: Number(productData.minStock) || settings.lowStockThreshold || 15,
        preferredSupplierId: productData.preferredSupplierId || suppliers[0]?.id || '',
        createdAt: getTodayISO(),
      };
      setProducts((prev) => [newProduct, ...prev]);

      const primaryMapping = {
        id: `bmap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        productId: prodId,
        barcode: barcodeVal,
        barcodeType: detectBarcodeType(barcodeVal),
        isPrimary: true,
        createdAt: new Date().toISOString(),
      };
      setBarcodeMappings((prev) => [...prev, primaryMapping]);

      let openingLot = null;
      if (newProduct.quantity > 0 && newProduct.preferredSupplierId) {
        const sup = suppliers.find((s) => s.id === newProduct.preferredSupplierId);
        if (sup) {
          openingLot = {
            id: `lot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            productId: newProduct.id,
            productName: newProduct.name,
            supplierId: sup.id,
            supplierName: sup.companyName,
            purchaseId: 'opening',
            invoiceNumber: 'OPENING-STK',
            purchaseDate: getTodayISO(),
            purchasedQty: newProduct.quantity,
            soldQty: 0,
            remainingQty: newProduct.quantity,
            purchaseRate: newProduct.purchasePrice,
            mrp: newProduct.mrp,
            gst: newProduct.gst,
          };
          setPurchaseLots((prev) => [...prev, openingLot]);
        }
      }

      if (isFirebaseConfigured) {
        fsSetDoc('products', newProduct.id, newProduct).catch(() => {});
        fsSetDoc('product_barcodes', primaryMapping.id, primaryMapping).catch(() => {});
        if (openingLot) {
          fsSetDoc('purchase_lots', openingLot.id, openingLot).catch(() => {});
        }
      }

      showToast(
        sameBarcodeMatches.length > 0
          ? `${newProduct.name} added (shared barcode ${newProduct.barcode} • MRP ₹${newProduct.mrp}).`
          : `${newProduct.name} added (Barcode: ${newProduct.barcode}).`
      );
      return newProduct;
    },
    [generateInternalBarcode, products, barcodeMappings, settings.lowStockThreshold, suppliers, showToast]
  );

  const updateProduct = useCallback(
    (id, updates) => {
      const normalized = {
        ...updates,
        quantity: updates.quantity !== undefined ? Math.max(0, Number(updates.quantity)) : undefined,
        purchasePrice: updates.purchasePrice !== undefined ? Number(updates.purchasePrice) : undefined,
        sellingPrice: updates.sellingPrice !== undefined ? Number(updates.sellingPrice) : undefined,
        mrp: updates.mrp !== undefined ? Number(updates.mrp) : undefined,
        gst: updates.gst !== undefined ? Number(updates.gst) : undefined,
        minStock: updates.minStock !== undefined ? Number(updates.minStock) : undefined,
      };
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...Object.fromEntries(Object.entries(normalized).filter(([, v]) => v !== undefined)) } : p))
      );
      if (isFirebaseConfigured) {
        fsSetDoc('products', id, Object.fromEntries(Object.entries(normalized).filter(([, v]) => v !== undefined))).catch(() => {});
      }
      showToast('Product updated successfully.');
    },
    [showToast]
  );

  const deleteProduct = useCallback(
    (id) => {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      if (isFirebaseConfigured) {
        fsDeleteDoc('products', id).catch(() => {});
      }
      showToast('Product removed from inventory.', 'info');
    },
    [showToast]
  );

  // Stock Return / Manual Adjustment
  const adjustStock = useCallback(
    ({ productId, type = 'Adjustment', quantityDelta, reason = '' }) => {
      const delta = Number(quantityDelta) || 0;
      if (delta === 0) return;

      const prod = products.find((p) => p.id === productId);
      if (!prod) return;

      const nextQty = Math.max(0, prod.quantity + delta);
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, quantity: nextQty } : p))
      );

      const txnEntry = {
        id: `txn-${Date.now()}`,
        productId,
        productName: prod.name,
        type,
        quantityDelta: delta,
        newQuantity: nextQty,
        reason: reason || type,
        date: new Date().toISOString(),
        by: `${activeStaff.name} (${activeStaff.role})`,
      };
      setStockTxns((prev) => [txnEntry, ...prev]);

      if (isFirebaseConfigured) {
        fsUpdateDoc('products', productId, { quantity: nextQty }).catch(() => {});
        fsSetDoc('stock_transactions', txnEntry.id, txnEntry).catch(() => {});
      }

      showToast(`Stock ${delta > 0 ? 'increased' : 'reduced'} for ${prod.name}.`);
    },
    [products, activeStaff, showToast]
  );

  // Record Purchase (from Manual Purchase or AI Bill Scanner) + Create Supplier-Wise Purchase Lots
  const recordPurchase = useCallback(
    ({
      supplierName,
      supplierId,
      invoiceNumber,
      invoiceDate,
      items,
      billImagePath = '',
      subtotalOverride,
      gstAmountOverride,
      discountAmount = 0,
      roundOff = 0,
      totalAmountOverride,
      source = 'Manual Entry',
    }) => {
      const trimmedInv = (invoiceNumber || '').trim();
      if (!trimmedInv) {
        showToast('Invoice number is required.', 'error');
        return null;
      }
      const duplicate = purchases.some(
        (p) => p.invoiceNumber.toLowerCase() === trimmedInv.toLowerCase()
      );
      if (duplicate) {
        showToast(`Duplicate purchase invoice "${trimmedInv}" already exists!`, 'error');
        return null;
      }

      const validItems = items.filter(
        (it) => it.name && (Number(it.quantity) > 0 || Number(it.freeQty) > 0)
      );
      if (validItems.length === 0) {
        showToast('Please include at least one valid product with quantity > 0.', 'error');
        return null;
      }

      const calcSubtotal = validItems.reduce((sum, it) => {
        if (it.isFreeItem) return sum;
        const gross = Number(it.purchasePrice || 0) * Number(it.quantity || 0);
        return sum + Math.max(0, gross - Number(it.discountAmount || 0));
      }, 0);
      const calcGst = validItems.reduce((sum, it) => {
        if (it.isFreeItem) return sum;
        const gross = Number(it.purchasePrice || 0) * Number(it.quantity || 0);
        const taxable = Math.max(0, gross - Number(it.discountAmount || 0));
        return sum + (taxable * Number(it.gst || 0)) / 100;
      }, 0);
      const subtotal =
        subtotalOverride !== undefined && subtotalOverride !== null
          ? Number(subtotalOverride)
          : calcSubtotal;
      const gstAmount =
        gstAmountOverride !== undefined && gstAmountOverride !== null
          ? Number(gstAmountOverride)
          : calcGst;
      const totalAmount =
        totalAmountOverride !== undefined && totalAmountOverride !== null
          ? Number(totalAmountOverride)
          : Math.max(0, subtotal + gstAmount - Number(discountAmount || 0) + Number(roundOff || 0));

      let resolvedSupplier =
        suppliers.find((s) => s.id === supplierId) ||
        suppliers.find(
          (s) => s.companyName.toLowerCase() === (supplierName || '').trim().toLowerCase()
        );

      const purchaseId = `pur-${Date.now()}`;
      const pDate = invoiceDate || getTodayISO();
      const trimmedSupName = (supplierName || '').trim() || 'Direct Supplier';

      // Auto-create supplier record if bill has a new supplier name (e.g. GANESH MARKETING)
      let newlyCreatedSupplier = null;
      if (!resolvedSupplier && trimmedSupName !== 'Direct Supplier') {
        newlyCreatedSupplier = {
          id: `sup-${Date.now()}`,
          name: trimmedSupName,
          companyName: trimmedSupName,
          contact: '',
          email: '',
          address: '',
          gstin: '',
          openingBalance: 0,
          outstandingBalance: 0,
        };
        resolvedSupplier = newlyCreatedSupplier;
        setSuppliers((prev) => [newlyCreatedSupplier, ...prev]);
        if (isFirebaseConfigured) {
          fsSetDoc('suppliers', newlyCreatedSupplier.id, newlyCreatedSupplier).catch(() => {});
        }
      }

      const resolvedSupId = resolvedSupplier?.id || 'sup-custom';
      const resolvedSupName = resolvedSupplier?.companyName || trimmedSupName;

      // Match or create products and create FIFO purchase lots
      const newLots = [];
      const resolvedItems = [];
      const touchedProducts = [];
      const newMappings = [];

      const updatedProducts = [...products];
      validItems.forEach((item) => {
        const billedQty = Number(item.quantity) || 0;
        const freeQty = Number(item.freeQty) || 0;
        const qtyToAdd = billedQty + freeQty;
        const matchIdx = updatedProducts.findIndex(
          (p) =>
            (item.barcode && p.barcode === item.barcode) ||
            p.name.toLowerCase() === item.name.trim().toLowerCase()
        );

        let productId;
        if (matchIdx >= 0) {
          productId = updatedProducts[matchIdx].id;
          updatedProducts[matchIdx] = {
            ...updatedProducts[matchIdx],
            quantity: updatedProducts[matchIdx].quantity + qtyToAdd,
            purchasePrice: Number(item.purchasePrice) || updatedProducts[matchIdx].purchasePrice,
            mrp: Number(item.mrp) || updatedProducts[matchIdx].mrp,
            preferredSupplierId: updatedProducts[matchIdx].preferredSupplierId || resolvedSupId,
            batchNumber: item.batchNumber || updatedProducts[matchIdx].batchNumber,
            expiryDate: item.expiryDate || updatedProducts[matchIdx].expiryDate,
          };
          touchedProducts.push(updatedProducts[matchIdx]);
        } else {
          productId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const mrpNum = Number(item.mrp) || Number(item.purchasePrice) * 1.25;
          const barcodeVal =
            (item.barcode || '').trim() ||
            `PE${Math.floor(200000 + Math.random() * 799999)}`;
          const defaultMinStock =
            item.minStock !== undefined && item.minStock !== ''
              ? Number(item.minStock)
              : Math.min(settings.lowStockThreshold || 15, Math.max(0, Math.floor(qtyToAdd * 0.2)));
          const createdProd = {
            id: productId,
            name: item.name.trim(),
            image: '📦',
            brand: item.brand || item.manufacturer || 'General Brand',
            category: item.category || 'Groceries',
            sku: `PE-${Math.floor(1000 + Math.random() * 9000)}`,
            barcode: barcodeVal,
            isInternalBarcode: barcodeVal.startsWith('PE'),
            hsnCode: item.hsnCode || '',
            unit: item.unit || 'pcs',
            purchasePrice: Number(item.purchasePrice) || 0,
            sellingPrice: Number(item.sellingPrice) || Number((mrpNum * 0.92).toFixed(2)),
            mrp: mrpNum,
            gst: Number(item.gst) || 5,
            quantity: qtyToAdd,
            minStock: defaultMinStock,
            preferredSupplierId: resolvedSupId,
            batchNumber: item.batchNumber || '',
            expiryDate: item.expiryDate || '',
            createdAt: getTodayISO(),
          };
          updatedProducts.unshift(createdProd);
          touchedProducts.push(createdProd);
          newMappings.push({
            id: `bmap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId,
            barcode: barcodeVal,
            barcodeType: detectBarcodeType(barcodeVal),
            isPrimary: true,
            createdAt: new Date().toISOString(),
          });
        }

        newLots.push({
          id: `lot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId,
          productName: item.name.trim(),
          supplierId: resolvedSupId,
          supplierName: resolvedSupName,
          purchaseId,
          invoiceNumber: trimmedInv,
          purchaseDate: pDate,
          purchasedQty: qtyToAdd,
          soldQty: 0,
          remainingQty: qtyToAdd,
          purchaseRate: Number(item.purchasePrice) || 0,
          mrp: Number(item.mrp) || 0,
          gst: Number(item.gst) || 5,
        });

        const savedProd = touchedProducts[touchedProducts.length - 1];
        resolvedItems.push({
          ...item,
          productId,
          barcode: savedProd?.barcode || item.barcode || '',
          sku: savedProd?.sku || item.sku || '',
          billedQuantity: billedQty,
          freeQty,
          isFreeItem: Boolean(item.isFreeItem),
          quantity: qtyToAdd,
          purchasePrice: item.isFreeItem ? 0 : Number(item.purchasePrice),
          mrp: Number(item.mrp),
          gst: Number(item.gst || 5),
        });
      });

      setProducts(updatedProducts);
      if (newMappings.length > 0) {
        setBarcodeMappings((prev) => [...prev, ...newMappings]);
      }

      const newPurchase = {
        id: purchaseId,
        invoiceNumber: trimmedInv,
        date: pDate,
        supplierId: resolvedSupId,
        supplierName: resolvedSupName,
        source,
        billImagePath: billImagePath || '',
        items: resolvedItems,
        subtotal,
        gstAmount,
        discountAmount: Number(discountAmount || 0),
        roundOff: Number(roundOff || 0),
        totalAmount,
      };

      setPurchaseLots((prev) => [...prev, ...newLots]);

      let supplierUpdate = null;
      if (resolvedSupplier) {
        const nextBal = Number(resolvedSupplier.outstandingBalance || 0) + totalAmount;
        supplierUpdate = { id: resolvedSupplier.id, outstandingBalance: nextBal };
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === resolvedSupplier.id ? { ...s, outstandingBalance: nextBal } : s
          )
        );
      }

      setPurchases((prev) => [newPurchase, ...prev]);

      if (isFirebaseConfigured) {
        firestoreConfirmPurchase({
          purchase: newPurchase,
          productsToSave: touchedProducts,
          newLots,
          newMappings,
          supplierUpdate,
        }).catch(() => {});
      }
      setActivityNotifs((prev) => [
        {
          id: `act-${Date.now()}`,
          type: 'purchase',
          title: 'Purchase Added to Inventory',
          message: `Invoice ${trimmedInv} (${validItems.length} items) from ${resolvedSupName} recorded.`,
          timestamp: new Date().toISOString(),
        },
        ...prev.slice(0, 29),
      ]);
      showToast(`Purchase ${trimmedInv} confirmed & supplier-wise stock updated!`);
      return { ...newPurchase, savedProducts: touchedProducts };
    },
    [purchases, suppliers, settings.lowStockThreshold, showToast]
  );

  // Record Sale (POS Billing) with FIFO Supplier-Lot Allocation
  const recordSale = useCallback(
    ({
      customerId,
      customerName,
      customerMobile,
      cartItems,
      discountAmount = 0,
      paymentMethod = 'Cash',
      billingMode = 'GST',
      allowNegativeStock = false,
    }) => {
      if (!cartItems || cartItems.length === 0) {
        showToast('Cart is empty. Add products to generate a bill.', 'error');
        return null;
      }

      const canOverrideNegative = allowNegativeStock && activeStaff?.role === 'Admin';

      // Stock validation
      for (const item of cartItems) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) {
          showToast(`Product "${item.name}" not found in inventory.`, 'error');
          return null;
        }
        if (!canOverrideNegative && item.quantity > prod.quantity) {
          showToast(
            `Insufficient stock for ${prod.name}. Available: ${prod.quantity}`,
            'error'
          );
          return null;
        }
      }

      const nextNumber = 1043 + sales.length;
      const invoiceNumber = `${settings.invoicePrefix || 'PE-INV-'}${nextNumber}`;

      const subtotal = cartItems.reduce(
        (sum, it) => sum + Number(it.unitPrice) * Number(it.quantity),
        0
      );
      const disc = Math.min(Number(discountAmount) || 0, subtotal);
      const taxableRatio = subtotal > 0 ? (subtotal - disc) / subtotal : 1;
      const gstAmount =
        billingMode === 'Normal'
          ? 0
          : cartItems.reduce((sum, it) => {
              const lineTotal = Number(it.unitPrice) * Number(it.quantity) * taxableRatio;
              const gstRate = Number(it.gst || 0);
              return sum + (lineTotal * gstRate) / (100 + gstRate);
            }, 0);
      const grandTotal = Math.max(0, subtotal - disc);

      // FIFO Lot Allocation
      const updatedLots = [...purchaseLots].sort((a, b) =>
        (a.purchaseDate || '').localeCompare(b.purchaseDate || '')
      );
      const itemAllocationsMap = {};

      cartItems.forEach((soldItem) => {
        let remainingToAllocate = Number(soldItem.quantity);
        const allocations = [];
        for (let i = 0; i < updatedLots.length && remainingToAllocate > 0; i++) {
          const lot = updatedLots[i];
          if (lot.productId === soldItem.productId && lot.remainingQty > 0) {
            const take = Math.min(lot.remainingQty, remainingToAllocate);
            updatedLots[i] = {
              ...lot,
              soldQty: Number(lot.soldQty || 0) + take,
              remainingQty: Number(lot.remainingQty) - take,
            };
            allocations.push({
              lotId: lot.id,
              supplierId: lot.supplierId,
              supplierName: lot.supplierName,
              qty: take,
            });
            remainingToAllocate -= take;
          }
        }
        itemAllocationsMap[soldItem.productId] = allocations;
      });

      setPurchaseLots(updatedLots);

      const newSale = {
        id: `sale-${Date.now()}`,
        invoiceNumber,
        date: new Date().toISOString(),
        customerId: customerId || 'cust-1',
        customerName: (customerName || '').trim() || 'Walk-in Customer',
        customerMobile: (customerMobile || '').trim(),
        billingMode,
        items: cartItems.map((it) => ({
          productId: it.productId,
          name: it.name,
          barcode: it.barcode,
          hsnCode: it.hsnCode || '',
          unit: it.unit || 'pcs',
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          purchasePrice: Number(it.purchasePrice || 0),
          mrp: Number(it.mrp),
          gst: billingMode === 'Normal' ? 0 : Number(it.gst || 0),
          total: Number(it.unitPrice) * Number(it.quantity),
          lotAllocations: itemAllocationsMap[it.productId] || [],
        })),
        subtotal,
        discountAmount: disc,
        gstAmount: Number(gstAmount.toFixed(2)),
        grandTotal: Number(grandTotal.toFixed(2)),
        paymentMethod,
        paymentStatus: 'Paid',
        billedBy: `${activeStaff.name} (${activeStaff.role})`,
      };

      // Decrease inventory automatically
      setProducts((prev) =>
        prev.map((prod) => {
          const sold = cartItems.find((c) => c.productId === prod.id);
          if (!sold) return prod;
          const nextQ = prod.quantity - Number(sold.quantity);
          return {
            ...prod,
            quantity: canOverrideNegative ? nextQ : Math.max(0, nextQ),
          };
        })
      );

      if (customerId) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === customerId
              ? { ...c, totalPurchases: Number(c.totalPurchases || 0) + grandTotal }
              : c
          )
        );
      }

      setSales((prev) => [newSale, ...prev]);

      if (isFirebaseConfigured) {
        const changedLots = updatedLots.filter((lot) => {
          const orig = purchaseLots.find((o) => o.id === lot.id);
          return orig && orig.remainingQty !== lot.remainingQty;
        });
        firestoreCreateSaleWithFifo({
          sale: newSale,
          lotUpdates: changedLots,
          allowNegativeStock: canOverrideNegative,
        }).catch((err) => {
          showToast(err?.message || 'Cloud sync warning on sale.', 'error');
        });
      }
      setActivityNotifs((prev) => [
        {
          id: `act-${Date.now()}`,
          type: 'sale',
          title: `New Sale: ${invoiceNumber}`,
          message: `Billed ₹${grandTotal.toFixed(2)} to ${newSale.customerName} via ${paymentMethod}.`,
          timestamp: new Date().toISOString(),
        },
        ...prev.slice(0, 29),
      ]);
      showToast(`Invoice ${invoiceNumber} generated! Stock & FIFO lots updated.`);
      return newSale;
    },
    [products, sales.length, purchaseLots, settings.invoicePrefix, activeStaff, showToast]
  );

  // Supplier CRUD
  const addSupplier = useCallback(
    (data) => {
      const sup = {
        ...data,
        id: `sup-${Date.now()}`,
        openingBalance: Number(data.openingBalance) || 0,
        outstandingBalance: Number(data.outstandingBalance ?? data.openingBalance) || 0,
      };
      setSuppliers((prev) => [sup, ...prev]);
      if (isFirebaseConfigured) fsSetDoc('suppliers', sup.id, sup).catch(() => {});
      showToast(`Supplier "${sup.companyName}" added.`);
      return sup;
    },
    [showToast]
  );

  const updateSupplier = useCallback(
    (id, updates) => {
      setSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
      if (isFirebaseConfigured) fsSetDoc('suppliers', id, updates).catch(() => {});
      showToast('Supplier details updated.');
    },
    [showToast]
  );

  const deleteSupplier = useCallback(
    (id) => {
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      if (isFirebaseConfigured) fsDeleteDoc('suppliers', id).catch(() => {});
      showToast('Supplier deleted.', 'info');
    },
    [showToast]
  );

  // Customer CRUD
  const addCustomer = useCallback(
    (data) => {
      const cust = {
        ...data,
        id: `cust-${Date.now()}`,
        totalPurchases: Number(data.totalPurchases) || 0,
        outstandingBalance: Number(data.outstandingBalance) || 0,
      };
      setCustomers((prev) => [cust, ...prev]);
      if (isFirebaseConfigured) fsSetDoc('customers', cust.id, cust).catch(() => {});
      showToast(`Customer "${cust.name}" added.`);
      return cust;
    },
    [showToast]
  );

  const updateCustomer = useCallback(
    (id, updates) => {
      setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      if (isFirebaseConfigured) fsSetDoc('customers', id, updates).catch(() => {});
      showToast('Customer updated.');
    },
    [showToast]
  );

  const deleteCustomer = useCallback(
    (id) => {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (isFirebaseConfigured) fsDeleteDoc('customers', id).catch(() => {});
      showToast('Customer removed.', 'info');
    },
    [showToast]
  );

  // Staff CRUD
  const addStaff = useCallback(
    (data) => {
      const member = {
        ...data,
        id: `staff-${Date.now()}`,
        status: data.status || 'Active',
        lastActivity: 'Just added',
      };
      setStaff((prev) => [...prev, member]);
      if (isFirebaseConfigured) fsSetDoc('staff_profiles', member.id, member).catch(() => {});
      showToast(`Staff member "${member.name}" added.`);
    },
    [showToast]
  );

  const updateStaff = useCallback(
    (id, updates) => {
      setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
      if (isFirebaseConfigured) fsSetDoc('staff_profiles', id, updates).catch(() => {});
      showToast('Staff member updated.');
    },
    [showToast]
  );

  const deleteStaff = useCallback(
    (id) => {
      if (id === activeStaffId) {
        showToast('Cannot delete currently active user.', 'error');
        return;
      }
      setStaff((prev) => prev.filter((s) => s.id !== id));
      if (isFirebaseConfigured) fsDeleteDoc('staff_profiles', id).catch(() => {});
      showToast('Staff member removed.', 'info');
    },
    [activeStaffId, showToast]
  );

  // Computed notifications
  const notifications = useMemo(() => {
    const list = [];
    products.forEach((p) => {
      if (p.expiryDate) {
        const days = getDaysUntilExpiry(p.expiryDate);
        if (days < 0) {
          list.push({
            id: `exp-${p.id}`,
            type: 'expired',
            severity: 'high',
            title: `Expired Batch: ${p.name}`,
            message: `Batch ${p.batchNumber || 'N/A'} expired ${Math.abs(days)} day(s) ago (${p.quantity} ${p.unit} in stock).`,
            timestamp: p.expiryDate,
          });
        } else if (days <= 30) {
          list.push({
            id: `near-${p.id}`,
            type: 'expiry',
            severity: 'medium',
            title: `Expiring Soon: ${p.name}`,
            message: `Batch ${p.batchNumber || 'N/A'} expires in ${days} day(s). Qty: ${p.quantity} ${p.unit}.`,
            timestamp: p.expiryDate,
          });
        }
      }
      const minLevel = p.minStock ?? settings.lowStockThreshold ?? 15;
      const prodLots = purchaseLots.filter((l) => l.productId === p.id);
      const totalPurchased = prodLots.reduce((s, l) => s + Number(l.purchasedQty || 0), 0);
      const totalSold = prodLots.reduce((s, l) => s + Number(l.soldQty || 0), 0);
      const hasStockMoved = totalPurchased === 0 || totalSold > 0 || p.quantity < totalPurchased;
      const isOutOfStock = p.quantity <= 0;
      const isLowStock = isOutOfStock || (minLevel > 0 && p.quantity <= minLevel && hasStockMoved);

      if (isLowStock) {
        list.push({
          id: `low-${p.id}`,
          type: 'low_stock',
          severity: isOutOfStock ? 'high' : 'medium',
          title: isOutOfStock ? `Out of Stock: ${p.name}` : `Low Stock: ${p.name}`,
          message: isOutOfStock
            ? `0 ${p.unit} left in stock.`
            : `Only ${p.quantity} ${p.unit} left (Min level: ${minLevel}).`,
          timestamp: getTodayISO(),
        });
      }
    });

    activityNotifs.forEach((act) => list.push(act));

    return list.map((n) => ({
      ...n,
      read: readNotifIds.includes(n.id),
    }));
  }, [products, purchaseLots, activityNotifs, readNotifIds, settings.lowStockThreshold]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markNotificationRead = useCallback((id) => {
    setReadNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setReadNotifIds(notifications.map((n) => n.id));
    showToast('All notifications marked as read.', 'info');
  }, [notifications, showToast]);

  // POS Drafts
  const savePosDraft = useCallback(
    (draft) => {
      setPosDrafts((prev) => [
        { ...draft, id: `draft-${Date.now()}`, savedAt: new Date().toISOString() },
        ...prev,
      ]);
      showToast('Bill saved as draft.');
    },
    [showToast]
  );

  const deletePosDraft = useCallback((id) => {
    setPosDrafts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  // Backup / Restore / Reset Demo Data
  const exportBackup = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '2.0-parag-enterprises',
      products,
      suppliers,
      customers,
      sales,
      purchases,
      purchaseLots,
      stockTxns,
      staff,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parag-enterprises-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Store data backup (JSON) downloaded.');
  }, [products, suppliers, customers, sales, purchases, purchaseLots, stockTxns, staff, settings, showToast]);

  const exportExcelBackup = useCallback(() => {
    try {
      const wb = XLSX.utils.book_new();

      const prodRows = products.map((p) => ({
        'Product Name': p.name || '',
        Brand: p.brand || '',
        Category: p.category || '',
        SKU: p.sku || '',
        Barcode: String(p.barcode || ''),
        'HSN Code': p.hsnCode || '',
        Unit: p.unit || 'pcs',
        'Purchase Price': Number(p.purchasePrice || 0),
        'Selling Price': Number(p.sellingPrice || 0),
        MRP: Number(p.mrp || 0),
        'GST %': Number(p.gst || 0),
        'Available Stock': Number(p.quantity || 0),
        'Min Stock': Number(p.minStock || 0),
        'Batch No': p.batchNumber || '',
        'Expiry Date': p.expiryDate || '',
      }));
      const wsProd = XLSX.utils.json_to_sheet(prodRows.length ? prodRows : [{ Info: 'No products yet' }]);
      XLSX.utils.book_append_sheet(wb, wsProd, 'Products');

      const saleRows = sales.map((s) => ({
        'Invoice No': s.invoiceNumber || '',
        Date: s.date || '',
        Customer: s.customerName || 'Walk-in Customer',
        Mobile: s.customerMobile || '',
        'Billing Mode': s.billingMode || 'GST',
        'Payment Method': s.paymentMethod || 'Cash',
        'Items Count': Array.isArray(s.items) ? s.items.length : 0,
        Subtotal: Number(s.subtotal || 0),
        Discount: Number(s.discountAmount || 0),
        GST: Number(s.gstAmount || 0),
        'Grand Total': Number(s.grandTotal || 0),
      }));
      const wsSales = XLSX.utils.json_to_sheet(saleRows.length ? saleRows : [{ Info: 'No sales yet' }]);
      XLSX.utils.book_append_sheet(wb, wsSales, 'Sales');

      const purRows = purchases.map((p) => ({
        'Invoice No': p.invoiceNumber || '',
        Date: p.date || '',
        Supplier: p.supplierName || '',
        Source: p.source || '',
        'Items Count': Array.isArray(p.items) ? p.items.length : 0,
        Subtotal: Number(p.subtotal || 0),
        GST: Number(p.gstAmount || 0),
        Discount: Number(p.discountAmount || 0),
        'Round Off': Number(p.roundOff || 0),
        'Total Amount': Number(p.totalAmount || 0),
      }));
      const wsPur = XLSX.utils.json_to_sheet(purRows.length ? purRows : [{ Info: 'No purchases yet' }]);
      XLSX.utils.book_append_sheet(wb, wsPur, 'Purchases');

      const supRows = suppliers.map((s) => ({
        'Company Name': s.companyName || '',
        'Contact Person': s.name || '',
        Mobile: s.contact || '',
        Email: s.email || '',
        GSTIN: s.gstin || '',
        Address: s.address || '',
        'Outstanding Balance': Number(s.outstandingBalance || 0),
      }));
      const wsSup = XLSX.utils.json_to_sheet(supRows.length ? supRows : [{ Info: 'No suppliers yet' }]);
      XLSX.utils.book_append_sheet(wb, wsSup, 'Suppliers');

      const custRows = customers.map((c) => ({
        Name: c.name || '',
        Mobile: c.mobile || '',
        Email: c.email || '',
        Address: c.address || '',
        'Total Purchases': Number(c.totalPurchases || 0),
        'Outstanding Balance': Number(c.outstandingBalance || 0),
      }));
      const wsCust = XLSX.utils.json_to_sheet(custRows.length ? custRows : [{ Info: 'No customers yet' }]);
      XLSX.utils.book_append_sheet(wb, wsCust, 'Customers');

      XLSX.writeFile(wb, `parag-enterprises-backup-${getTodayISO()}.xlsx`);
      showToast('Excel backup (.xlsx) downloaded!');
    } catch {
      showToast('Could not generate Excel backup.', 'error');
    }
  }, [products, sales, purchases, suppliers, customers, showToast]);

  const restoreBackup = useCallback(
    (jsonData) => {
      try {
        if (jsonData.products) setProducts(jsonData.products);
        if (jsonData.suppliers) setSuppliers(jsonData.suppliers);
        if (jsonData.customers) setCustomers(jsonData.customers);
        if (jsonData.sales) setSales(jsonData.sales);
        if (jsonData.purchases) setPurchases(jsonData.purchases);
        if (jsonData.purchaseLots) setPurchaseLots(jsonData.purchaseLots);
        if (jsonData.stockTxns) setStockTxns(jsonData.stockTxns);
        if (jsonData.staff) setStaff(jsonData.staff);
        if (jsonData.settings) setSettings(jsonData.settings);
        showToast('Demo data restored successfully!');
      } catch {
        showToast('Invalid backup file.', 'error');
      }
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    setProducts(initialProducts);
    setSuppliers(initialSuppliers);
    setCustomers(initialCustomers);
    setSales(initialSales);
    setPurchases(initialPurchases);
    setPurchaseLots(initialPurchaseLots);
    setStockTxns([]);
    setStaff(initialStaff);
    setActiveStaffId(initialStaff[0].id);
    setSettings(initialSettings);
    setActivityNotifs([]);
    setReadNotifIds([]);
    setPosDrafts([]);
    showToast('All demo data reset to PARAG ENTERPRISES defaults.', 'info');
  }, [showToast]);

  // Batch Import Products (Excel/CSV) with pre-import backup, duplicate guard, and import history
  const importProductsBatch = useCallback(
    ({ rows, filename, overwriteExisting = false }) => {
      const validRows = rows.filter((r) => r.errors.length === 0);
      if (validRows.length === 0) {
        showToast('No valid rows to import.', 'error');
        return null;
      }

      // 1. Automatic pre-import backup snapshot in localStorage
      try {
        localStorage.setItem(
          'pe_v2_pre_import_backup',
          JSON.stringify({
            backedUpAt: new Date().toISOString(),
            products,
            barcodeMappings,
            suppliers,
            purchaseLots,
          })
        );
      } catch {
        // Ignore storage quota warnings
      }

      let insertedCount = 0;
      let updatedCount = 0;
      let skippedCount = rows.length - validRows.length;

      const nextProducts = [...products];
      const nextMappings = [...barcodeMappings];
      const nextSuppliers = [...suppliers];
      const nextLots = [...purchaseLots];
      const fsProductsToSave = [];
      const fsNewMappings = [];
      const fsNewSuppliers = [];
      const fsNewLots = [];

      validRows.forEach((row) => {
        const exactBarcode = normalizeBarcodeText(row.barcode);
        const supName = String(row.supplier || '').trim();
        let sup = supName
          ? nextSuppliers.find((s) => s.companyName.toLowerCase() === supName.toLowerCase())
          : null;
        if (supName && !sup) {
          sup = {
            id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: supName,
            companyName: supName,
            contact: '',
            email: '',
            address: '',
            gstin: '',
            openingBalance: 0,
            outstandingBalance: 0,
          };
          nextSuppliers.unshift(sup);
          fsNewSuppliers.push(sup);
        }

        if (row.existingMatch) {
          if (!overwriteExisting) {
            skippedCount++;
            return;
          }
          const idx = nextProducts.findIndex((p) => p.id === row.existingMatch.id);
          if (idx >= 0) {
            nextProducts[idx] = {
              ...nextProducts[idx],
              name: row.name,
              category: row.category || nextProducts[idx].category,
              mrp: Number(row.mrp) || nextProducts[idx].mrp,
              sellingPrice: Number(row.sellingPrice) || nextProducts[idx].sellingPrice,
              purchasePrice: Number(row.purchasePrice) || nextProducts[idx].purchasePrice,
              gst: Number(row.gst ?? nextProducts[idx].gst),
              quantity: Number(row.quantity ?? nextProducts[idx].quantity),
              unit: row.unit || nextProducts[idx].unit,
              preferredSupplierId: sup?.id || nextProducts[idx].preferredSupplierId,
            };
            fsProductsToSave.push(nextProducts[idx]);
            updatedCount++;
          }
        } else {
          const newId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const newProd = {
            id: newId,
            name: row.name,
            image: '📦',
            brand: supName || 'General Brand',
            category: row.category || 'Groceries',
            sku: row.productId || `PE-${Math.floor(1000 + Math.random() * 9000)}`,
            barcode: exactBarcode,
            isInternalBarcode: detectBarcodeType(exactBarcode) === 'internal',
            hsnCode: '',
            unit: row.unit || 'pcs',
            purchasePrice: Number(row.purchasePrice) || 0,
            sellingPrice: Number(row.sellingPrice) || 0,
            mrp: Number(row.mrp) || Number(row.sellingPrice) || 0,
            gst: Number(row.gst) || 5,
            quantity: Number(row.quantity) || 0,
            minStock: Math.min(
              settings.lowStockThreshold || 15,
              Math.max(0, Math.floor((Number(row.quantity) || 0) * 0.2))
            ),
            preferredSupplierId: sup?.id || '',
            createdAt: getTodayISO(),
          };
          nextProducts.unshift(newProd);
          fsProductsToSave.push(newProd);

          const mappingObj = {
            id: `bmap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: newId,
            barcode: exactBarcode,
            barcodeType: detectBarcodeType(exactBarcode),
            isPrimary: true,
            createdAt: new Date().toISOString(),
          };
          nextMappings.push(mappingObj);
          fsNewMappings.push(mappingObj);

          if (newProd.quantity > 0 && sup) {
            const lotObj = {
              id: `lot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              productId: newId,
              productName: newProd.name,
              supplierId: sup.id,
              supplierName: sup.companyName,
              purchaseId: 'import',
              invoiceNumber: `IMP-${getTodayISO()}`,
              purchaseDate: getTodayISO(),
              purchasedQty: newProd.quantity,
              soldQty: 0,
              remainingQty: newProd.quantity,
              purchaseRate: newProd.purchasePrice,
              mrp: newProd.mrp,
              gst: newProd.gst,
            };
            nextLots.push(lotObj);
            fsNewLots.push(lotObj);
          }
          insertedCount++;
        }
      });

      setProducts(nextProducts);
      setBarcodeMappings(nextMappings);
      setSuppliers(nextSuppliers);
      setPurchaseLots(nextLots);

      const historyEntry = {
        id: `imp-${Date.now()}`,
        filename,
        totalRows: rows.length,
        insertedCount,
        updatedCount,
        skippedCount,
        overwriteMode: overwriteExisting,
        performedBy: `${activeStaff?.name || 'Admin'} (${activeStaff?.role || 'Admin'})`,
        createdAt: new Date().toISOString(),
      };
      setImportHistory((prev) => [historyEntry, ...prev]);

      if (isFirebaseConfigured) {
        firestoreBatchImportProducts({
          productsToSave: fsProductsToSave,
          newMappings: fsNewMappings,
          newSuppliers: fsNewSuppliers,
          newLots: fsNewLots,
          historyEntry,
        }).catch(() => {});
      }

      logAudit('PRODUCTS_IMPORTED', 'products', historyEntry.id, historyEntry);

      showToast(
        `Import complete! ${insertedCount} added, ${updatedCount} updated, ${skippedCount} skipped.`
      );
      return historyEntry;
    },
    [
      products,
      barcodeMappings,
      suppliers,
      purchaseLots,
      settings.lowStockThreshold,
      activeStaff,
      logAudit,
      showToast,
    ]
  );

  const updateSettings = useCallback(
    (nextSettings) => {
      setSettings(nextSettings);
      if (isFirebaseConfigured) {
        fsSetDoc('shop_settings', nextSettings.id || 'default', nextSettings).catch(() => {});
      }
    },
    []
  );

  const value = {
    isLiveMode: isFirebaseConfigured || isSupabaseConfigured,
    isFirestoreActive: isFirebaseConfigured,
    isS3Active: false,
    session,
    authLoading,
    signIn,
    signUpAdmin,
    signOut,
    products,
    barcodeMappings,
    importHistory,
    auditLogs,
    scannerConfig,
    setScannerConfig,
    findProductByBarcode,
    findProductsByBarcode,
    addBarcodeMapping,
    removeBarcodeMapping,
    importProductsBatch,
    suppliers,
    customers,
    sales,
    purchases,
    purchaseLots,
    stockTxns,
    staff,
    activeStaff,
    setActiveStaffId,
    settings,
    setSettings: updateSettings,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    showToast,
    dismissToast,
    posDrafts,
    savePosDraft,
    deletePosDraft,
    generateInternalBarcode,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    recordPurchase,
    recordSale,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addStaff,
    updateStaff,
    deleteStaff,
    exportBackup,
    exportExcelBackup,
    restoreBackup,
    resetDemoData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
