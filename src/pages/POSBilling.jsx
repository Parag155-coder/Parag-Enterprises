import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ScanBarcode,
  Search,
  Plus,
  Minus,
  Trash2,
  User,
  Phone,
  CreditCard,
  Banknote,
  Smartphone,
  Printer,
  Save,
  RotateCcw,
  Receipt,
  CheckCircle2,
  FolderOpen,
  AlertCircle,
  ShieldAlert,
  Store,
  PlusCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STORE_CATEGORIES, PRODUCT_UNITS } from '../data/demoData';
import { formatCurrency } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { ThermalReceipt } from '../components/ThermalReceipt';

export function POSBilling() {
  const {
    products,
    settings,
    activeStaff,
    scannerConfig,
    setScannerConfig,
    findProductByBarcode,
    findProductsByBarcode,
    addProduct,
    recordSale,
    savePosDraft,
    posDrafts,
    deletePosDraft,
    showToast,
  } = useStore();

  const location = useLocation();
  const barcodeRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });

  const [barcodeInput, setBarcodeInput] = useState('');
  const [unknownBarcode, setUnknownBarcode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Optional Customer Info
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');

  const [cart, setCart] = useState([]);
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [billingMode, setBillingMode] = useState(settings.defaultBillingMode || 'GST');
  const [receiptFormat, setReceiptFormat] = useState(settings.receiptWidth || '80mm');
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);

  const [lastSale, setLastSale] = useState(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  // Multi-MRP / Shared-Barcode Variant Picker state
  const [variantChoices, setVariantChoices] = useState([]);
  const [variantBarcode, setVariantBarcode] = useState('');
  const [variantCustomPrice, setVariantCustomPrice] = useState('');

  // Quick Product Registration Modal state
  const [quickRegOpen, setQuickRegOpen] = useState(false);
  const [quickProd, setQuickProd] = useState({
    name: '',
    brand: '',
    category: 'Baby Care',
    barcode: '',
    unit: 'pcs',
    purchasePrice: '',
    sellingPrice: '',
    mrp: '',
    gst: 5,
    hsnCode: '',
    quantity: 50,
  });

  const focusBarcode = useCallback(() => {
    setTimeout(() => {
      barcodeRef.current?.focus();
    }, 10);
  }, []);

  useEffect(() => {
    if (location.state?.newSaleAt) {
      setReceiptModalOpen(false);
      setCart([]);
      setCustomerName('');
      setCustomerMobile('');
      setDiscountValue('');
      setUnknownBarcode('');
      focusBarcode();
    }
  }, [location.state?.newSaleAt, focusBarcode]);

  useEffect(() => {
    focusBarcode();
  }, [focusBarcode]);

  const isAdmin = activeStaff?.role === 'Admin';
  const canNeg = isAdmin && allowNegativeStock;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [products, searchQuery, selectedCategory]);

  const addToCart = useCallback(
    (product, customPriceOverride = null) => {
      setUnknownBarcode('');
      if (!product) return;
      if (!canNeg && product.quantity <= 0) {
        showToast(`${product.name} is out of stock!`, 'error');
        focusBarcode();
        return;
      }

      const effectivePrice =
        customPriceOverride !== null &&
        customPriceOverride !== '' &&
        !Number.isNaN(Number(customPriceOverride))
          ? Number(customPriceOverride)
          : Number(product.sellingPrice);

      setCart((prev) => {
        const existing = prev.find(
          (c) => c.productId === product.id && Number(c.unitPrice) === effectivePrice
        );
        if (existing) {
          if (!canNeg && existing.quantity + 1 > product.quantity) {
            showToast(
              `Cannot exceed available stock (${product.quantity}) for ${product.name}.`,
              'error'
            );
            return prev;
          }
          return prev.map((c) =>
            c.productId === product.id && Number(c.unitPrice) === effectivePrice
              ? { ...c, quantity: c.quantity + 1 }
              : c
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            brand: product.brand || '',
            barcode: product.barcode,
            hsnCode: product.hsnCode || '',
            unit: product.unit || 'pcs',
            unitPrice: effectivePrice,
            purchasePrice: Number(product.purchasePrice),
            mrp: Number(product.mrp),
            gst: Number(product.gst || 0),
            maxStock: product.quantity,
            quantity: 1,
          },
        ];
      });
      focusBarcode();
    },
    [canNeg, showToast, focusBarcode]
  );

  // Automatic barcode processing on configured suffix (Enter / Tab)
  const processBarcode = (rawCode) => {
    const code = rawCode.trim();
    if (!code) return;

    // Guard against duplicate rapid scanner events for the same barcode
    const now = Date.now();
    const debounce = Number(scannerConfig?.debounceMs) || 150;
    if (lastScanRef.current.code === code && now - lastScanRef.current.time < debounce) {
      setBarcodeInput('');
      focusBarcode();
      return;
    }
    lastScanRef.current = { code, time: now };

    const matches = findProductsByBarcode ? findProductsByBarcode(code) : [];

    if (matches.length > 1) {
      setVariantBarcode(code);
      setVariantChoices(matches.map((m) => m.product));
      setVariantCustomPrice('');
      setBarcodeInput('');
      setUnknownBarcode('');
      return;
    }

    const found = matches[0] || findProductByBarcode(code);

    if (found?.product) {
      addToCart(found.product);
      showToast(`Added: ${found.product.name}`, 'info');
      setBarcodeInput('');
      setUnknownBarcode('');
    } else {
      setUnknownBarcode(code);
      showToast(`Product Not Found: "${code}"`, 'error');
      setBarcodeInput('');
    }
    focusBarcode();
  };

  const handleBarcodeKeyDown = (e) => {
    const expectedKey = scannerConfig?.suffix || 'Enter';
    if (e.key === expectedKey || e.key === 'Enter') {
      e.preventDefault();
      processBarcode(barcodeInput);
    }
  };

  const handleOpenQuickRegister = () => {
    setQuickProd({
      name: '',
      brand: '',
      category: 'Baby Care',
      barcode: unknownBarcode,
      unit: 'pcs',
      purchasePrice: '',
      sellingPrice: '',
      mrp: '',
      gst: 5,
      hsnCode: '',
      quantity: 50,
    });
    setQuickRegOpen(true);
  };

  const handleSaveQuickProduct = (e) => {
    e.preventDefault();
    if (!quickProd.name.trim()) return;
    const created = addProduct({
      ...quickProd,
      isInternalBarcode: (quickProd.barcode || '').toUpperCase().startsWith('PE'),
    });
    setQuickRegOpen(false);
    setUnknownBarcode('');
    if (created) {
      addToCart(created);
    }
    focusBarcode();
  };

  const updateCartQty = (productId, delta) => {
    const liveProd = products.find((p) => p.id === productId);
    const available = liveProd ? liveProd.quantity : 0;

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (!canNeg && nextQty > available) {
            showToast(`Only ${available} units available in stock.`, 'error');
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
    focusBarcode();
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
    focusBarcode();
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const val = Number(discountValue) || 0;
    if (val <= 0) return 0;
    if (discountType === 'percent') {
      return Math.min(subtotal, (subtotal * Math.min(val, 100)) / 100);
    }
    return Math.min(subtotal, val);
  }, [discountValue, discountType, subtotal]);

  const gstAmount = useMemo(() => {
    if (billingMode === 'Normal') return 0;
    const ratio = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 1;
    return cart.reduce((sum, it) => {
      const line = it.unitPrice * it.quantity * ratio;
      return sum + (line * it.gst) / (100 + it.gst);
    }, 0);
  }, [cart, subtotal, discountAmount, billingMode]);

  const grandTotal = Math.max(0, subtotal - discountAmount);

  const handleGenerateAndPrint = (autoPrint = true) => {
    const sale = recordSale({
      customerId: 'cust-1',
      customerName: customerName.trim() || 'Walk-in Customer',
      customerMobile: customerMobile.trim(),
      cartItems: cart,
      discountAmount,
      paymentMethod,
      billingMode,
      allowNegativeStock: canNeg,
    });

    if (sale) {
      setLastSale(sale);
      setCart([]);
      setCustomerName('');
      setCustomerMobile('');
      setDiscountValue('');
      setUnknownBarcode('');
      setReceiptModalOpen(true);
      if (autoPrint) {
        setTimeout(() => window.print(), 250);
      }
    }
  };

  const handleSaveDraft = () => {
    if (cart.length === 0) {
      showToast('Cart is empty.', 'error');
      return;
    }
    savePosDraft({
      customerName: customerName.trim() || 'Walk-in Customer',
      customerMobile: customerMobile.trim(),
      cart,
      discountType,
      discountValue,
      paymentMethod,
      billingMode,
    });
    setCart([]);
    setCustomerName('');
    setCustomerMobile('');
    setDiscountValue('');
    focusBarcode();
  };

  const handleLoadDraft = (draft) => {
    setCustomerName(draft.customerName === 'Walk-in Customer' ? '' : draft.customerName || '');
    setCustomerMobile(draft.customerMobile || '');
    setCart(draft.cart);
    setDiscountType(draft.discountType || 'flat');
    setDiscountValue(draft.discountValue || '');
    setPaymentMethod(draft.paymentMethod || 'Cash');
    setBillingMode(draft.billingMode || 'GST');
    deletePosDraft(draft.id);
    showToast('Draft loaded into billing counter.', 'info');
    focusBarcode();
  };

  return (
    <div className="space-y-4">
      {/* Automatic Shop Header + Large Always-Ready Barcode Scanner Input */}
      <div className="rounded-2xl border border-teal-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">{settings.shopName}</h2>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  GSTIN: {settings.gstin}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {settings.address} • Ph: {settings.contact}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={scannerConfig?.suffix || 'Enter'}
              onChange={(e) => {
                setScannerConfig((prev) => ({ ...prev, suffix: e.target.value }));
                focusBarcode();
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700"
              title="USB Scanner Suffix Key"
            >
              <option value="Enter">Suffix: Enter</option>
              <option value="Tab">Suffix: Tab</option>
            </select>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 font-bold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Scanner Ready (Auto-Focus)
            </span>
          </div>
        </div>

        {/* Large Barcode Scanner Input (NO SCAN BUTTON) */}
        <div className="relative">
          <ScanBarcode className="absolute left-4 top-1/2 -translate-y-1/2 h-6 w-6 text-teal-600" />
          <input
            ref={barcodeRef}
            type="text"
            autoFocus
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={handleBarcodeKeyDown}
            placeholder="Scan USB / Bluetooth barcode or type Barcode / SKU and press Enter..."
            className="w-full rounded-2xl border-2 border-teal-500 bg-teal-50/30 pl-13 pr-4 py-3.5 text-base font-mono font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/15"
          />
        </div>

        {/* Unknown Barcode Alert + Quick Product Registration */}
        {unknownBarcode && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span>
                Product Not Found for barcode <code className="font-mono font-bold">{unknownBarcode}</code>
              </span>
            </div>
            <button
              type="button"
              onClick={handleOpenQuickRegister}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer self-start sm:self-auto"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Quick Product Registration
            </button>
          </div>
        )}
      </div>

      {/* Main Counter Split: Left Product Browser / Right Active Bill */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Quick Search & Product Cards */}
        <div className="xl:col-span-6 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Manual product search by name, brand, SKU, barcode..."
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['All', ...STORE_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    focusBarcode();
                  }}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[580px] overflow-y-auto pr-1">
            {filteredProducts.slice(0, 60).map((p) => {
              const outOfStock = !canNeg && p.quantity <= 0;
              return (
                <div
                  key={p.id}
                  onClick={() => !outOfStock && addToCart(p)}
                  className={`rounded-2xl border p-3.5 transition-all flex flex-col justify-between ${
                    outOfStock
                      ? 'border-red-100 bg-red-50/40 opacity-65 cursor-not-allowed'
                      : 'border-slate-200 bg-white hover:border-teal-400 hover:shadow-md cursor-pointer'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        <span>{p.image || '📦'}</span>
                        {p.category}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          p.quantity <= 0
                            ? 'bg-red-100 text-red-700'
                            : p.quantity <= (p.minStock || 15)
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.quantity} {p.unit}
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-slate-900 leading-snug">{p.name}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate font-mono">
                      {p.brand} • {p.barcode}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold text-teal-700">
                        {formatCurrency(p.sellingPrice)}
                      </div>
                      <div className="text-[10px] text-slate-400 line-through">
                        MRP {formatCurrency(p.mrp)}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-1 rounded-lg">
                      + Add
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Active Bill, Optional Customer Fields & Checkout */}
        <div className="xl:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 sticky top-20">
          {/* Optional Customer Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-100">
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer Name (Optional — Walk-in)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="tel"
                value={customerMobile}
                onChange={(e) => setCustomerMobile(e.target.value)}
                placeholder="Mobile Number (Optional)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Billing Mode, Receipt Format, Admin Override, Drafts */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {[
                  { id: 'GST', label: 'GST Bill' },
                  { id: 'Normal', label: 'Retail Bill' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setBillingMode(mode.id);
                      focusBarcode();
                    }}
                    className={`rounded-lg px-2.5 py-1 font-bold transition-colors cursor-pointer ${
                      billingMode === mode.id
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <select
                value={receiptFormat}
                onChange={(e) => {
                  setReceiptFormat(e.target.value);
                  focusBarcode();
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700"
                title="Print Format"
              >
                <option value="80mm">80mm Thermal</option>
                <option value="58mm">58mm Thermal</option>
                <option value="A4">A4 Invoice</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              {posDrafts.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleLoadDraft(posDrafts[0])}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Draft ({posDrafts.length})
                </button>
              )}
              {isAdmin && (
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNegativeStock}
                    onChange={(e) => {
                      setAllowNegativeStock(e.target.checked);
                      focusBarcode();
                    }}
                    className="rounded text-amber-600"
                  />
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Neg. Stock
                </label>
              )}
            </div>
          </div>

          {/* Scanned Bill Items Table */}
          <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
            {cart.length === 0 ? (
              <div className="py-12 text-center bg-slate-50/60">
                <Receipt className="h-9 w-9 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-600">
                  Ready for scanning
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Scan any product barcode to add it automatically to the bill.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="p-2.5">Product Details</th>
                    <th className="p-2.5 text-right">MRP / Rate</th>
                    <th className="p-2.5 text-center">Qty</th>
                    <th className="p-2.5 text-right">Total</th>
                    <th className="p-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.map((item, idx) => (
                    <tr key={`${item.productId}-${idx}`} className="hover:bg-slate-50/60">
                      <td className="p-2.5">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {item.brand} • {item.barcode}
                          {item.hsnCode ? ` • HSN ${item.hsnCode}` : ''}
                        </div>
                        <div className="text-[10px] text-teal-700 font-semibold">
                          Stock: {item.maxStock} {item.unit}
                          {billingMode === 'GST' ? ` • GST ${item.gst}%` : ''}
                        </div>
                      </td>
                      <td className="p-2.5 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.unitPrice}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setCart((prev) =>
                              prev.map((c, cIdx) =>
                                cIdx === idx ? { ...c, unitPrice: val } : c
                              )
                            );
                          }}
                          title="Edit selling rate manually"
                          className="w-20 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-right font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                        />
                        <div className="text-[10px] text-slate-400 line-through mt-0.5">
                          {formatCurrency(item.mrp)}
                        </div>
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, -1)}
                            className="h-6 w-6 rounded-md border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, 1)}
                            className="h-6 w-6 rounded-md border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                      <td className="p-2.5 text-right font-extrabold text-slate-900">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Totals */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Subtotal ({cart.length} items)</span>
              <span className="font-semibold text-slate-900">{formatCurrency(subtotal)}</span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">Discount</span>
              <div className="flex items-center gap-1.5">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                >
                  <option value="flat">₹</option>
                  <option value="percent">%</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-right text-xs font-semibold focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>

            {billingMode === 'GST' && (
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Included GST</span>
                <span>{formatCurrency(gstAmount)}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-base font-bold text-slate-900">Grand Total</span>
              <span className="text-2xl font-extrabold text-teal-700">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'Cash', icon: Banknote },
              { id: 'UPI', icon: Smartphone },
              { id: 'Card', icon: CreditCard },
            ].map((pm) => {
              const Icon = pm.icon;
              const active = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(pm.id);
                    focusBarcode();
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {pm.id}
                </button>
              );
            })}
          </div>

          {/* Primary Generate & Print CTA + Secondary Actions */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => handleGenerateAndPrint(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-5 py-3.5 text-sm font-extrabold text-white shadow-md hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Generate &amp; Print Bill ({receiptFormat})
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => handleGenerateAndPrint(false)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-45 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save Only
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleSaveDraft}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Draft
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => {
                  setCart([]);
                  setDiscountValue('');
                  setUnknownBarcode('');
                  focusBarcode();
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50/50 px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Shared-Barcode / Multiple-MRP Variant Picker Modal */}
      <Modal
        isOpen={variantChoices.length > 1}
        onClose={() => {
          setVariantChoices([]);
          focusBarcode();
        }}
        title="Multiple Prices Found for Barcode"
        subtitle={`Barcode: ${variantBarcode} — Select which MRP/product to add, or enter a manual selling rate`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 flex items-center justify-between gap-3">
            <label className="font-bold text-teal-900">
              Manual Price Override (Optional ₹):
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={variantCustomPrice}
              onChange={(e) => setVariantCustomPrice(e.target.value)}
              placeholder="Leave blank for saved price"
              className="w-44 rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-right font-bold text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {variantChoices.map((prod) => {
              const outOfStock = !canNeg && prod.quantity <= 0;
              return (
                <button
                  key={prod.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    addToCart(prod, variantCustomPrice !== '' ? variantCustomPrice : null);
                    showToast(
                      `Added: ${prod.name} (${formatCurrency(
                        variantCustomPrice !== '' ? variantCustomPrice : prod.sellingPrice
                      )})`,
                      'info'
                    );
                    setVariantChoices([]);
                    setVariantCustomPrice('');
                    focusBarcode();
                  }}
                  className={`w-full text-left rounded-xl border p-3.5 transition-all flex items-center justify-between gap-3 ${
                    outOfStock
                      ? 'border-red-100 bg-red-50/50 opacity-60 cursor-not-allowed'
                      : 'border-slate-200 bg-white hover:border-teal-500 hover:bg-teal-50/40 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{prod.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {prod.brand} • Stock: {prod.quantity} {prod.unit}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-teal-700">
                      {formatCurrency(
                        variantCustomPrice !== '' ? variantCustomPrice : prod.sellingPrice
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      MRP {formatCurrency(prod.mrp)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Printable Invoice Modal */}
      <Modal
        isOpen={receiptModalOpen}
        onClose={() => {
          setReceiptModalOpen(false);
          focusBarcode();
        }}
        title="Invoice Saved & Ready"
        subtitle={`Format: ${receiptFormat} • ${lastSale?.billingMode || 'GST'} Billing`}
        maxWidth={receiptFormat === 'A4' ? 'max-w-4xl' : 'max-w-md'}
      >
        <div className="space-y-4">
          <ThermalReceipt sale={lastSale} settings={settings} format={receiptFormat} />
          <div className="flex gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={() => {
                setReceiptModalOpen(false);
                focusBarcode();
              }}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Next Customer
            </button>
          </div>
        </div>
      </Modal>

      {/* Quick Product Registration Modal (for Unknown Barcodes) */}
      <Modal
        isOpen={quickRegOpen}
        onClose={() => {
          setQuickRegOpen(false);
          focusBarcode();
        }}
        title="Quick Product Registration"
        subtitle="Register unknown barcode and add it directly to the current bill"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveQuickProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Barcode</label>
            <input
              type="text"
              value={quickProd.barcode}
              onChange={(e) => setQuickProd({ ...quickProd, barcode: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Product Name *
            </label>
            <input
              required
              autoFocus
              type="text"
              value={quickProd.name}
              onChange={(e) => setQuickProd({ ...quickProd, name: e.target.value })}
              placeholder="e.g. Britannia Marie Gold 250g"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Brand</label>
            <input
              type="text"
              value={quickProd.brand}
              onChange={(e) => setQuickProd({ ...quickProd, brand: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={quickProd.category}
              onChange={(e) => setQuickProd({ ...quickProd, category: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              {STORE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Selling Price (₹) *
            </label>
            <input
              required
              type="number"
              step="0.01"
              value={quickProd.sellingPrice}
              onChange={(e) => setQuickProd({ ...quickProd, sellingPrice: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">MRP (₹) *</label>
            <input
              required
              type="number"
              step="0.01"
              value={quickProd.mrp}
              onChange={(e) => setQuickProd({ ...quickProd, mrp: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">GST (%)</label>
            <input
              type="number"
              value={quickProd.gst}
              onChange={(e) => setQuickProd({ ...quickProd, gst: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Unit</label>
            <select
              value={quickProd.unit}
              onChange={(e) => setQuickProd({ ...quickProd, unit: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              {PRODUCT_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Opening Stock
            </label>
            <input
              type="number"
              min="1"
              value={quickProd.quantity}
              onChange={(e) => setQuickProd({ ...quickProd, quantity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              HSN Code (Optional)
            </label>
            <input
              type="text"
              value={quickProd.hsnCode}
              onChange={(e) => setQuickProd({ ...quickProd, hsnCode: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setQuickRegOpen(false);
                focusBarcode();
              }}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Save &amp; Add to Bill
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
