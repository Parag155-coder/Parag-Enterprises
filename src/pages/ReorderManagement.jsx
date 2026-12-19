import React, { useMemo, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Copy,
  Printer,
  Check,
  Building2,
  MessageSquareText,
  Info,
  ArrowLeft,
  ChevronRight,
  ReceiptText,
  Image as ImageIcon,
  X,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, getTodayISO } from '../utils/formatters';

export function ReorderManagement() {
  const location = useLocation();
  const navigate = useNavigate();
  const { products, suppliers, purchaseLots, purchases, settings, showToast } = useStore();

  // Build supplier groups from ALL suppliers + purchases/lots + low-stock products
  const supplierGroups = useMemo(() => {
    const groups = {};

    const ensureGroup = ({ supId, sup, supName }) => {
      if (!groups[supId]) {
        groups[supId] = {
          supplierId: supId,
          isRealSupplier: Boolean(sup),
          supplierName: sup?.companyName || supName || 'Unassigned Supplier',
          contactPerson: sup?.name || '—',
          mobile: sup?.contact || '—',
          items: [], // low-stock items needing reorder
          allProductsCount: 0,
          purchaseCount: 0,
        };
      }
      return groups[supId];
    };

    // 1. Include all registered suppliers (including those auto-created by Bill Scanner)
    (suppliers || []).forEach((sup) => {
      ensureGroup({ supId: sup.id, sup, supName: sup.companyName });
    });

    // 2. Include any suppliers referenced in purchases or purchaseLots
    (purchases || []).forEach((pur) => {
      const supName = (pur.supplierName || '').trim();
      if (!supName || supName === 'Direct Supplier') return;
      const sup =
        suppliers.find((s) => s.id === pur.supplierId) ||
        suppliers.find((s) => s.companyName.trim().toLowerCase() === supName.toLowerCase());
      const supId =
        sup?.id || `lot-sup-${supName.toLowerCase().replace(/\s+/g, '-')}`;
      const grp = ensureGroup({ supId, sup, supName });
      grp.purchaseCount += 1;
    });

    // 3. Attach low-stock products needing reorder
    products.forEach((p) => {
      const sup = suppliers.find((s) => s.id === p.preferredSupplierId);
      const latestLot = purchaseLots
        .filter((l) => l.productId === p.id)
        .sort((a, b) => (b.purchaseDate || '').localeCompare(a.purchaseDate || ''))[0];

      const supName =
        sup?.companyName || latestLot?.supplierName || 'Unassigned Supplier';
      const supId =
        sup?.id ||
        (latestLot?.supplierName
          ? `lot-sup-${latestLot.supplierName.toLowerCase().replace(/\s+/g, '-')}`
          : p.preferredSupplierId || 'unassigned');

      const min = p.minStock ?? settings.lowStockThreshold ?? 15;
      const prodLots = purchaseLots.filter((l) => l.productId === p.id);
      const totalPurchased = prodLots.reduce((s, l) => s + Number(l.purchasedQty || 0), 0);
      const totalSold = prodLots.reduce((s, l) => s + Number(l.soldQty || 0), 0);
      const hasStockMoved = totalPurchased === 0 || totalSold > 0 || p.quantity < totalPurchased;
      const needsReorder =
        p.quantity <= 0 || (min > 0 && p.quantity <= min && hasStockMoved);

      if (supId !== 'unassigned' || needsReorder) {
        const grp = ensureGroup({ supId, sup, supName });
        grp.allProductsCount += 1;
        if (needsReorder) {
          const suggestedQty = Math.max(20, min * 2 - p.quantity);
          grp.items.push({
            ...p,
            suggestedQty,
          });
        }
      }
    });

    return Object.values(groups).sort((a, b) => {
      if (a.supplierId === 'unassigned') return 1;
      if (b.supplierId === 'unassigned') return -1;
      return b.items.length - a.items.length || b.purchaseCount - a.purchaseCount;
    });
  }, [products, suppliers, purchaseLots, purchases, settings.lowStockThreshold]);

  // List-first master/detail: start with no supplier selected unless navigated with state
  const [selectedSupplierId, setSelectedSupplierId] = useState(
    location.state?.supplierId || null
  );
  const [orderQuantities, setOrderQuantities] = useState({});
  const [manualItemsBySupplier, setManualItemsBySupplier] = useState({});
  const [pickProductId, setPickProductId] = useState('');
  const [copied, setCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    if (location.state?.supplierId) {
      setSelectedSupplierId(location.state.supplierId);
    }
  }, [location.state]);

  const activeGroup = useMemo(
    () =>
      selectedSupplierId
        ? supplierGroups.find((g) => g.supplierId === selectedSupplierId) || null
        : null,
    [supplierGroups, selectedSupplierId]
  );

  // All purchase invoices/records for the currently opened supplier
  const supplierPurchases = useMemo(() => {
    if (!activeGroup) return [];
    const targetName = activeGroup.supplierName.trim().toLowerCase();
    return (purchases || [])
      .filter(
        (pur) =>
          (activeGroup.isRealSupplier && pur.supplierId === activeGroup.supplierId) ||
          (pur.supplierName || '').trim().toLowerCase() === targetName
      )
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [activeGroup, purchases]);

  const manualItems = useMemo(
    () => (activeGroup ? manualItemsBySupplier[activeGroup.supplierId] || [] : []),
    [activeGroup, manualItemsBySupplier]
  );

  const combinedOrderItems = useMemo(
    () => [...(activeGroup?.items || []), ...manualItems],
    [activeGroup, manualItems]
  );

  const getQty = (item) => {
    const val = orderQuantities[item.id];
    return val !== undefined ? Number(val) : item.suggestedQty;
  };

  const handleAddExistingProduct = (prodId) => {
    if (!activeGroup || !prodId) return;
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;
    if (combinedOrderItems.some((it) => it.id === prod.id || it.productId === prod.id)) {
      showToast(`${prod.name} is already in the reorder list.`, 'info');
      setPickProductId('');
      return;
    }
    const min = prod.minStock ?? settings.lowStockThreshold ?? 15;
    const suggestedQty = Math.max(10, min > 0 ? min : 10);
    setManualItemsBySupplier((prev) => ({
      ...prev,
      [activeGroup.supplierId]: [
        ...(prev[activeGroup.supplierId] || []),
        {
          ...prod,
          id: `manual-${prod.id}`,
          productId: prod.id,
          isManual: true,
          suggestedQty,
        },
      ],
    }));
    setPickProductId('');
  };

  const handleAddCustomRow = () => {
    if (!activeGroup) return;
    const rowId = `custom-${Date.now()}`;
    setManualItemsBySupplier((prev) => ({
      ...prev,
      [activeGroup.supplierId]: [
        ...(prev[activeGroup.supplierId] || []),
        {
          id: rowId,
          name: '',
          unit: 'pcs',
          quantity: 0,
          minStock: 0,
          purchasePrice: 0,
          suggestedQty: 10,
          isManual: true,
          isCustom: true,
        },
      ],
    }));
  };

  const handleManualFieldChange = (rowId, field, value) => {
    if (!activeGroup) return;
    setManualItemsBySupplier((prev) => ({
      ...prev,
      [activeGroup.supplierId]: (prev[activeGroup.supplierId] || []).map((it) =>
        it.id === rowId ? { ...it, [field]: value } : it
      ),
    }));
  };

  const handleRemoveManualRow = (rowId) => {
    if (!activeGroup) return;
    setManualItemsBySupplier((prev) => ({
      ...prev,
      [activeGroup.supplierId]: (prev[activeGroup.supplierId] || []).filter(
        (it) => it.id !== rowId
      ),
    }));
  };

  const whatsappMessage = useMemo(() => {
    if (!activeGroup) return '';
    const lines = combinedOrderItems
      .filter((it) => (it.name || '').trim() && getQty(it) > 0)
      .map(
        (it, idx) =>
          `${idx + 1}. ${it.name.trim()} — Qty: ${getQty(it)} ${it.unit || 'pcs'}`
      );
    return [
      `Hello ${activeGroup.contactPerson !== '—' ? activeGroup.contactPerson : activeGroup.supplierName},`,
      `Please find the purchase reorder list from *${settings.shopName}* (${getTodayISO()}):`,
      '',
      ...lines,
      '',
      `Kindly confirm availability and expected delivery time.`,
      `Regards,`,
      `${settings.shopName} (${settings.contact})`,
    ].join('\n');
  }, [activeGroup, combinedOrderItems, orderQuantities, settings]);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      showToast('WhatsApp-ready reorder message copied to clipboard!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('Unable to copy automatically. Please copy from the box.', 'error');
    }
  };

  const estOrderTotal = useMemo(() => {
    return combinedOrderItems.reduce(
      (sum, it) => sum + getQty(it) * Number(it.purchasePrice || 0),
      0
    );
  }, [combinedOrderItems, orderQuantities]);

  const isPdfUrl = (url = '') =>
    url.toLowerCase().includes('.pdf') || url.toLowerCase().startsWith('data:application/pdf');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-50 via-blue-50 to-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-blue-700 text-white shadow-sm">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Automatic Supplier-Wise Reorder Management
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Click any supplier below to view its low-stock products, purchase records, uploaded bill photos, printable reorder sheet, and WhatsApp-ready message.
            </p>
          </div>
        </div>
      </div>

      {supplierGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No products currently require reordering. All stock levels are healthy!
        </div>
      ) : !activeGroup ? (
        /* LIST VIEW: Clean compact supplier cards only */
        <div className="space-y-3 max-w-2xl no-print">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
            Suppliers Needing Reorder ({supplierGroups.length})
          </h3>
          {supplierGroups.map((grp) => {
            const grpPurchaseCount = (purchases || []).filter(
              (pur) =>
                (grp.isRealSupplier && pur.supplierId === grp.supplierId) ||
                (pur.supplierName || '').trim().toLowerCase() ===
                  grp.supplierName.trim().toLowerCase()
            ).length;

            return (
              <button
                key={grp.supplierId}
                type="button"
                onClick={() => setSelectedSupplierId(grp.supplierId)}
                className="w-full text-left rounded-2xl border border-teal-300/80 bg-white p-4 shadow-sm hover:border-teal-500 hover:bg-teal-50/40 hover:shadow transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {grp.supplierName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {grp.mobile}
                        {grpPurchaseCount > 0 && ` • ${grpPurchaseCount} bill${grpPurchaseCount > 1 ? 's' : ''}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {grp.items.length > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        {grp.items.length} low stock
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Stock OK
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* DETAIL VIEW: Shown after clicking a supplier card */
        <div className="space-y-5">
          <div className="no-print">
            <button
              type="button"
              onClick={() => setSelectedSupplierId(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Suppliers List
            </button>
          </div>

          {/* Printable Reorder List */}
          <div
            id="print-section"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 print:border-0 print:shadow-none"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-bold uppercase text-teal-700">
                  {settings.shopName} — Purchase Reorder List
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {activeGroup.supplierName}
                </h3>
                <p className="text-xs text-slate-500">
                  Contact: {activeGroup.contactPerson} • {activeGroup.mobile} • Date:{' '}
                  {getTodayISO()}
                </p>
              </div>
              <div className="flex gap-2 no-print">
                {activeGroup.isRealSupplier && (
                  <button
                    onClick={() => navigate(`/suppliers/${activeGroup.supplierId}`)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Supplier Profile
                  </button>
                )}
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Reorder List
                </button>
              </div>
            </div>

            {/* Quick Manual Product / Custom Item Add Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 no-print">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <select
                  value={pickProductId}
                  onChange={(e) => {
                    setPickProductId(e.target.value);
                    if (e.target.value) handleAddExistingProduct(e.target.value);
                  }}
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none"
                >
                  <option value="">+ Add existing product to this order...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stock: {p.quantity} {p.unit})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCustomRow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add New / Custom Item
                </button>
              </div>
              <span className="text-[11px] text-slate-500">
                Low-stock items are added automatically; you can also add extra products here.
              </span>
            </div>

            {combinedOrderItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-6 text-center text-xs font-medium text-emerald-800">
                All products from {activeGroup.supplierName} currently have healthy stock. Use the options above to add products manually, or view their purchase bills below.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-3">Product</th>
                        <th className="px-3 py-3 text-center">Unit</th>
                        <th className="px-3 py-3 text-center">Current Stock</th>
                        <th className="px-3 py-3 text-center">Min Level</th>
                        <th className="px-3 py-3 text-center w-28">Order Qty</th>
                        <th className="px-3 py-3 text-right">Est. Rate</th>
                        <th className="px-3 py-3 text-right">Est. Amount</th>
                        <th className="px-2 py-3 w-10 text-center no-print">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {combinedOrderItems.map((item) => {
                        const q = getQty(item);
                        return (
                          <tr key={item.id}>
                            <td className="px-3 py-2.5 font-bold text-slate-900">
                              {item.isCustom ? (
                                <input
                                  type="text"
                                  value={item.name}
                                  placeholder="Type product name..."
                                  onChange={(e) =>
                                    handleManualFieldChange(item.id, 'name', e.target.value)
                                  }
                                  className="w-full min-w-[160px] rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold focus:border-teal-500 focus:outline-none print:border-0"
                                />
                              ) : (
                                <>
                                  {item.name}
                                  {!item.isManual && (
                                    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 no-print">
                                      Low
                                    </span>
                                  )}
                                </>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center text-slate-600">
                              {item.isCustom ? (
                                <input
                                  type="text"
                                  value={item.unit}
                                  onChange={(e) =>
                                    handleManualFieldChange(item.id, 'unit', e.target.value)
                                  }
                                  className="w-16 rounded-lg border border-slate-300 px-1.5 py-1 text-center text-xs focus:border-teal-500 focus:outline-none print:border-0"
                                />
                              ) : (
                                item.unit || 'pcs'
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold text-red-600">
                              {item.isCustom ? '—' : item.quantity}
                            </td>
                            <td className="px-3 py-2.5 text-center text-slate-500">
                              {item.isCustom ? '—' : item.minStock}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="number"
                                min="0"
                                value={q}
                                onChange={(e) =>
                                  setOrderQuantities((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-center font-bold focus:border-teal-500 focus:outline-none print:border-0"
                              />
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {item.isCustom ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.purchasePrice}
                                  onChange={(e) =>
                                    handleManualFieldChange(
                                      item.id,
                                      'purchasePrice',
                                      e.target.value
                                    )
                                  }
                                  className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs font-semibold focus:border-teal-500 focus:outline-none print:border-0"
                                />
                              ) : (
                                formatCurrency(item.purchasePrice)
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-bold">
                              {formatCurrency(q * Number(item.purchasePrice || 0))}
                            </td>
                            <td className="px-2 py-2.5 text-center no-print">
                              {item.isManual ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveManualRow(item.id)}
                                  className="rounded-lg p-1 text-red-500 hover:bg-red-50 cursor-pointer"
                                  title="Remove item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">Auto</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end text-sm font-extrabold text-teal-700">
                  Estimated Order Value: {formatCurrency(estOrderTotal)}
                </div>
              </>
            )}
          </div>

          {/* WhatsApp-Ready Message Box */}
          {combinedOrderItems.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-sm font-bold text-slate-900">
                    WhatsApp-Ready Reorder Message
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const digits = String(activeGroup.mobile || '').replace(/\D/g, '');
                      if (digits.length < 10) {
                        showToast(
                          'Supplier mobile number missing. Add it in Suppliers to open WhatsApp directly.',
                          'error'
                        );
                        return;
                      }
                      const waNum = digits.length === 10 ? `91${digits}` : digits;
                      window.open(
                        `https://wa.me/${waNum}?text=${encodeURIComponent(whatsappMessage)}`,
                        '_blank',
                        'noopener,noreferrer'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy Message'}
                  </button>
                </div>
              </div>

              <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs text-slate-800 leading-relaxed">
                {whatsappMessage}
              </pre>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  Message is prepared for you to copy and paste into WhatsApp manually (no automatic WhatsApp API integration in demo mode).
                </span>
              </div>
            </div>
          )}

          {/* Supplier Purchase Records & Uploaded Bill Image(s) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 no-print">
            <div className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-blue-600" />
              <h4 className="text-sm font-bold text-slate-900">
                Purchase Records &amp; Uploaded Bill Images ({supplierPurchases.length})
              </h4>
            </div>

            {supplierPurchases.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                No purchase invoices recorded yet for {activeGroup.supplierName}.
              </div>
            ) : (
              <div className="space-y-3">
                {supplierPurchases.map((pur) => (
                  <div
                    key={pur.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-blue-200 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Invoice #{pur.invoiceNumber}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          {pur.source || 'Purchase'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Date: {pur.date} • {pur.items?.length || 0} product
                        {(pur.items?.length || 0) !== 1 ? 's' : ''} • Total:{' '}
                        <span className="font-bold text-slate-800">
                          {formatCurrency(pur.totalAmount || 0)}
                        </span>
                      </div>
                      {pur.items?.length > 0 && (
                        <div className="text-[11px] text-slate-600 pt-1">
                          {pur.items
                            .map((it) => `${it.name} (×${it.quantity})`)
                            .join(', ')}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {pur.billImagePath ? (
                        isPdfUrl(pur.billImagePath) ? (
                          <a
                            href={pur.billImagePath}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View Bill PDF
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                url: pur.billImagePath,
                                title: `Bill #${pur.invoiceNumber} — ${pur.supplierName}`,
                              })
                            }
                            className="group relative overflow-hidden rounded-xl border border-slate-200 hover:border-teal-500 cursor-pointer"
                            title="Click to view full bill image"
                          >
                            <img
                              src={pur.billImagePath}
                              alt={`Bill ${pur.invoiceNumber}`}
                              className="h-20 w-28 object-cover group-hover:scale-105 transition-transform"
                            />
                            <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-0.5 text-[10px] font-semibold text-white text-center">
                              View Bill
                            </span>
                          </button>
                        )
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-400">
                          <ImageIcon className="h-3.5 w-3.5" />
                          No bill image attached
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-size Bill Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 no-print"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] rounded-2xl bg-white p-3 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 px-1 border-b border-slate-100">
              <div className="text-sm font-bold text-slate-900 truncate">
                {previewImage.title}
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto flex-1 flex items-center justify-center pt-3">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
