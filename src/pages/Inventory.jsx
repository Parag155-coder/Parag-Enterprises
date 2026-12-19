import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  Eye,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  Barcode,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STORE_CATEGORIES, PRODUCT_UNITS } from '../data/demoData';
import {
  formatCurrency,
  formatDate,
  getStockStatus,
  exportToCSV,
  getTodayISO,
} from '../utils/formatters';
import { Modal } from '../components/Modal';
import { BarcodeLabelModal, BarcodeSVG } from '../components/BarcodeLabelModal';
import { BulkBarcodeModal } from '../components/BulkBarcodeModal';

const EMPTY_FORM = {
  name: '',
  image: '📦',
  brand: '',
  category: 'Baby Care',
  sku: '',
  barcode: '',
  isInternalBarcode: true,
  purchasePrice: '',
  sellingPrice: '',
  mrp: '',
  gst: 5,
  unit: 'pcs',
  quantity: '',
  minStock: 15,
  preferredSupplierId: '',
  batchNumber: '',
  expiryDate: '',
};

export function Inventory() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    products,
    suppliers,
    purchaseLots,
    stockTxns,
    barcodeMappings,
    settings,
    generateInternalBarcode,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    addBarcodeMapping,
    removeBarcodeMapping,
    showToast,
  } = useStore();
  const [newMapBarcode, setNewMapBarcode] = useState('');
  const [newMapType, setNewMapType] = useState('manufacturer');
  const csvInputRef = useRef(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [brandFilter, setBrandFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [viewProduct, setViewProduct] = useState(null);
  const [barcodeProduct, setBarcodeProduct] = useState(null);
  const [bulkBarcodeOpen, setBulkBarcodeOpen] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustReason, setAdjustReason] = useState('Customer Return');

  useEffect(() => {
    if (location.state?.openAdd) {
      setEditingId(null);
      setFormData({
        ...EMPTY_FORM,
        barcode: generateInternalBarcode(),
        preferredSupplierId: suppliers[0]?.id || '',
      });
      setFormOpen(true);
    }
  }, [location.state, generateInternalBarcode, suppliers]);

  const brands = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.brand).filter(Boolean)))],
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.barcode || '').toLowerCase().includes(q) &&
        !(p.sku || '').toLowerCase().includes(q) &&
        !(p.brand || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (brandFilter !== 'All' && p.brand !== brandFilter) return false;
      if (lowStockOnly && p.quantity > (p.minStock || 15)) return false;
      return true;
    });
  }, [products, search, categoryFilter, brandFilter, lowStockOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openAddModal = () => {
    setEditingId(null);
    setFormData({
      ...EMPTY_FORM,
      barcode: '',
      isInternalBarcode: false,
      preferredSupplierId: suppliers[0]?.id || '',
    });
    setFormOpen(true);
  };

  const openEditModal = (prod) => {
    setEditingId(prod.id);
    setFormData({ ...EMPTY_FORM, ...prod });
    setFormOpen(true);
  };

  const handleSaveForm = (e, openBarcodePrint = false) => {
    if (e) e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Product name is required.', 'error');
      return;
    }
    let savedProd = null;
    if (editingId) {
      updateProduct(editingId, formData);
      savedProd = { ...formData, id: editingId };
    } else {
      savedProd = addProduct(formData);
      if (!savedProd) return;
    }
    setFormOpen(false);
    if (openBarcodePrint && savedProd) {
      setBarcodeProduct(savedProd);
    }
  };

  const handleExportCSV = () => {
    exportToCSV(
      `parag-enterprises-inventory-${getTodayISO()}.csv`,
      [
        'Product Name',
        'Brand',
        'Category',
        'SKU',
        'Barcode',
        'Unit',
        'Purchase Price',
        'Selling Price',
        'MRP',
        'GST %',
        'Available Quantity',
        'Min Stock',
      ],
      filtered.map((p) => [
        p.name,
        p.brand,
        p.category,
        p.sku,
        p.barcode,
        p.unit,
        p.purchasePrice,
        p.sellingPrice,
        p.mrp,
        p.gst,
        p.quantity,
        p.minStock,
      ])
    );
    showToast('Inventory exported as CSV.');
  };

  const handleImportCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) {
        showToast('CSV file appears empty.', 'error');
        return;
      }
      let added = 0;
      lines.slice(1).forEach((line) => {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols[0]) {
          addProduct({
            name: cols[0],
            brand: cols[1] || 'General',
            category: STORE_CATEGORIES.includes(cols[2]) ? cols[2] : 'Groceries',
            sku: cols[3] || '',
            barcode: cols[4] || '',
            unit: cols[5] || 'pcs',
            purchasePrice: Number(cols[6]) || 10,
            sellingPrice: Number(cols[7]) || 15,
            mrp: Number(cols[8]) || 18,
            gst: Number(cols[9]) || 5,
            quantity: Number(cols[10]) || 20,
            minStock: Number(cols[11]) || 15,
          });
          added++;
        }
      });
      showToast(`Imported ${added} product(s) from CSV.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const productLots = useMemo(() => {
    if (!viewProduct) return [];
    return purchaseLots.filter((l) => l.productId === viewProduct.id);
  }, [purchaseLots, viewProduct]);

  const productTxns = useMemo(() => {
    if (!viewProduct) return [];
    return stockTxns.filter((t) => t.productId === viewProduct.id);
  }, [stockTxns, viewProduct]);

  const handleQuickAdjust = (e) => {
    e.preventDefault();
    if (!viewProduct || !adjustDelta) return;
    adjustStock({
      productId: viewProduct.id,
      type: Number(adjustDelta) > 0 ? 'Return / Stock In' : 'Damage / Adjustment',
      quantityDelta: Number(adjustDelta),
      reason: adjustReason,
    });
    setViewProduct((prev) =>
      prev ? { ...prev, quantity: Math.max(0, prev.quantity + Number(adjustDelta)) } : null
    );
    setAdjustDelta('');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search product, SKU, barcode, brand..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/bill-scanner')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Bill (Image/PDF)
            </button>
            <button
              type="button"
              onClick={() => navigate('/import-products')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Excel / CSV
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleImportCSV}
            />
            <button
              type="button"
              onClick={() => setBulkBarcodeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
            >
              <Barcode className="h-3.5 w-3.5" />
              Bulk Print Barcodes
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Product
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="All">All Categories</option>
            {STORE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={brandFilter}
            onChange={(e) => {
              setBrandFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {brands.map((b) => (
              <option key={b} value={b}>
                {b === 'All' ? 'All Brands' : b}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => {
                setLowStockOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded text-teal-600"
            />
            Low / Out of Stock Only
          </label>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Product</th>
                <th className="px-3 py-3.5">Category</th>
                <th className="px-3 py-3.5">SKU / Barcode</th>
                <th className="px-3 py-3.5">Supplier</th>
                <th className="px-3 py-3.5 text-right">Pur. Price</th>
                <th className="px-3 py-3.5 text-right">Selling</th>
                <th className="px-3 py-3.5 text-right">MRP</th>
                <th className="px-3 py-3.5 text-center">GST</th>
                <th className="px-3 py-3.5 text-center">Stock</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.map((p) => {
                const stock = getStockStatus(p.quantity, p.minStock);
                const prefSup = suppliers.find((s) => s.id === p.preferredSupplierId);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base">
                          {p.image || '📦'}
                        </span>
                        <div>
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.brand} • {p.unit}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        {p.category}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-mono font-semibold text-slate-800">{p.barcode}</div>
                      <div className="font-mono text-[10px] text-slate-400">{p.sku}</div>
                    </td>
                    <td className="px-3 py-3">
                      {prefSup ? (
                        <button
                          onClick={() => navigate(`/suppliers/${prefSup.id}`)}
                          className="text-left font-semibold text-teal-700 hover:underline cursor-pointer"
                        >
                          {prefSup.companyName}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatCurrency(p.purchasePrice)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(p.sellingPrice)}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-500">
                      {formatCurrency(p.mrp)}
                    </td>
                    <td className="px-3 py-3 text-center text-slate-600">{p.gst}%</td>
                    <td className="px-3 py-3 text-center font-bold text-slate-900">
                      {p.quantity} {p.unit}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          stock.color === 'red'
                            ? 'bg-red-100 text-red-700'
                            : stock.color === 'amber'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {stock.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setBarcodeProduct(p)}
                          className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50 cursor-pointer"
                          title="Generate / Print Barcode Labels"
                        >
                          <Barcode className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setViewProduct(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                          title="View Details & Supplier Lots"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(p)}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteProduct(p.id)}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {paginated.length === 0 && (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500">
                    No products found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span>
            Showing {paginated.length} of {filtered.length} products
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-semibold">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal with Code 128 Barcode Generator */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Product' : 'Add New General Store Product'}
        subtitle="Enter product details, pricing, preferred supplier, and Code 128 or manufacturer barcode"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveForm} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Product Name *
            </label>
            <input
              required
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Cooking Oil 1L (Fortune)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Icon / Emoji
            </label>
            <input
              type="text"
              value={formData.image}
              onChange={(e) => setFormData({ ...formData, image: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Brand / Company
            </label>
            <input
              type="text"
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">Unit</label>
            <select
              value={formData.unit}
              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">SKU</label>
            <input
              type="text"
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
              placeholder="Auto if blank"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Barcode (Scan Company Barcode OR Auto-Generate)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formData.barcode}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    barcode: e.target.value,
                    isInternalBarcode: e.target.value.toUpperCase().startsWith('PE'),
                  })
                }
                placeholder="Scan company barcode here or leave blank for auto"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    barcode: generateInternalBarcode(),
                    isInternalBarcode: true,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto-Generate
              </button>
            </div>
          </div>

          {/* Live Barcode Preview */}
          {formData.barcode && (
            <div className="sm:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                <div className="font-bold text-slate-800">Live Code 128 Barcode Preview</div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Uniquely identifies this product inside PARAG ENTERPRISES (not a GS1 global ID).
                </p>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
                <BarcodeSVG value={formData.barcode} height={36} width={1.4} fontSize={11} />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Purchase Price (₹)
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.purchasePrice}
              onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Selling Price (₹)
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.sellingPrice}
              onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">MRP (₹)</label>
            <input
              type="number"
              step="0.01"
              value={formData.mrp}
              onChange={(e) => setFormData({ ...formData, mrp: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">GST (%)</label>
            <input
              type="number"
              value={formData.gst}
              onChange={(e) => setFormData({ ...formData, gst: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Available Quantity
            </label>
            <input
              type="number"
              min="0"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Min Stock Level
            </label>
            <input
              type="number"
              min="0"
              value={formData.minStock}
              onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Preferred Supplier
            </label>
            <select
              value={formData.preferredSupplierId}
              onChange={(e) => setFormData({ ...formData, preferredSupplierId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="">Select Supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.companyName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Batch No (Optional)
            </label>
            <input
              type="text"
              value={formData.batchNumber}
              onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Expiry Date (Optional)
            </label>
            <input
              type="date"
              value={formData.expiryDate}
              onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="sm:col-span-3 flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl border border-teal-600 bg-teal-50 px-4 py-2 text-sm font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Save Product'}
            </button>
            <button
              type="button"
              onClick={() => handleSaveForm(null, true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              <Barcode className="h-4 w-4" />
              Save &amp; Print Barcodes
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Details + Supplier-Wise FIFO Lots + Stock Adjustment Modal */}
      <Modal
        isOpen={!!viewProduct}
        onClose={() => setViewProduct(null)}
        title={viewProduct?.name || 'Product Details'}
        subtitle={`${viewProduct?.brand || ''} • ${viewProduct?.category || ''}`}
        maxWidth="max-w-2xl"
      >
        {viewProduct && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{viewProduct.image || '📦'}</span>
                <div>
                  <div className="text-sm font-bold text-slate-900">{viewProduct.name}</div>
                  <div className="text-slate-500">
                    SKU: {viewProduct.sku} • Stock: <strong>{viewProduct.quantity} {viewProduct.unit}</strong>
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setBarcodeProduct(viewProduct);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                <Barcode className="h-4 w-4" />
                Print Barcode Labels
              </button>
            </div>

            {/* Multi-Barcode Mappings */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="font-bold text-slate-900">
                  Mapped Barcodes (Manufacturer / Internal)
                </div>
                <span className="text-[11px] text-slate-500">
                  Primary: <code className="font-mono font-bold text-slate-800">{viewProduct.barcode}</code>
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {barcodeMappings
                  .filter((m) => m.productId === viewProduct.id)
                  .map((m) => (
                    <div
                      key={m.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px]"
                    >
                      <span className="font-mono font-bold text-slate-900">{m.barcode}</span>
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                        {m.barcodeType}
                      </span>
                      {m.barcodeType !== 'midvision' && (
                        <button
                          type="button"
                          onClick={() => removeBarcodeMapping(m.id)}
                          className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
                          title="Remove mapping"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="text"
                  value={newMapBarcode}
                  onChange={(e) => setNewMapBarcode(e.target.value)}
                  placeholder="Add manufacturer or internal barcode..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
                <select
                  value={newMapType}
                  onChange={(e) => setNewMapType(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                >
                  <option value="manufacturer">Manufacturer</option>
                  <option value="internal">Internal</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!newMapBarcode.trim()) return;
                    const created = addBarcodeMapping({
                      productId: viewProduct.id,
                      barcode: newMapBarcode,
                      barcodeType: newMapType,
                    });
                    if (created) setNewMapBarcode('');
                  }}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Map Barcode
                </button>
              </div>
            </div>

            {/* Supplier-Wise Purchase Lots (FIFO) */}
            <div>
              <h4 className="font-bold text-slate-900 mb-2">
                Supplier-Wise Stock &amp; Purchase Lots (FIFO)
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Supplier</th>
                      <th className="p-2.5">Invoice</th>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5 text-center">Purchased</th>
                      <th className="p-2.5 text-center">Sold</th>
                      <th className="p-2.5 text-center">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productLots.map((lot) => (
                      <tr key={lot.id}>
                        <td className="p-2.5 font-semibold text-teal-700">
                          <button
                            onClick={() => {
                              setViewProduct(null);
                              navigate(`/suppliers/${lot.supplierId}`);
                            }}
                            className="hover:underline cursor-pointer"
                          >
                            {lot.supplierName}
                          </button>
                        </td>
                        <td className="p-2.5 font-mono">{lot.invoiceNumber}</td>
                        <td className="p-2.5">{formatDate(lot.purchaseDate)}</td>
                        <td className="p-2.5 text-center">{lot.purchasedQty}</td>
                        <td className="p-2.5 text-center text-slate-500">{lot.soldQty}</td>
                        <td className="p-2.5 text-center font-bold text-slate-900">
                          {lot.remainingQty}
                        </td>
                      </tr>
                    ))}
                    {productLots.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-4 text-center text-slate-400">
                          No supplier purchase lots recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stock Return / Adjustment */}
            <form
              onSubmit={handleQuickAdjust}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
            >
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 text-teal-600" />
                Return / Manual Stock Adjustment
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  placeholder="+5 or -2"
                  className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Reason (e.g. Customer Return, Damaged)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {productTxns.length > 0 && (
                <div className="pt-2 space-y-1">
                  {productTxns.slice(0, 3).map((t) => (
                    <div key={t.id} className="text-[11px] text-slate-500 flex justify-between">
                      <span>
                        {t.type}: <strong>{t.quantityDelta > 0 ? `+${t.quantityDelta}` : t.quantityDelta}</strong> ({t.reason})
                      </span>
                      <span>{formatDate(t.date)}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}
      </Modal>

      {/* Barcode Label Printer Modal */}
      <BarcodeLabelModal
        isOpen={!!barcodeProduct}
        onClose={() => setBarcodeProduct(null)}
        product={barcodeProduct}
        settings={settings}
      />

      {/* Bulk Barcode Label Printer Modal */}
      <BulkBarcodeModal
        isOpen={bulkBarcodeOpen}
        onClose={() => setBulkBarcodeOpen(false)}
        products={products}
        settings={settings}
      />
    </div>
  );
}
