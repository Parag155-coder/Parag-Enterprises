import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FileScan, Search, Eye, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';
import { Modal } from '../components/Modal';

export function Purchases() {
  const navigate = useNavigate();
  const { purchases, suppliers, recordPurchase } = useStore();

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('All');
  const [viewPurchase, setViewPurchase] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Manual purchase state
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getTodayISO());
  const [items, setItems] = useState([
    {
      id: 'mp-1',
      name: '',
      manufacturer: '',
      batchNumber: '',
      expiryDate: getTodayISO(),
      quantity: 20,
      purchasePrice: 0,
      mrp: 0,
      gst: 12,
      barcode: '',
    },
  ]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (supplierFilter !== 'All' && p.supplierId !== supplierFilter) return false;
      if (
        q &&
        !p.invoiceNumber.toLowerCase().includes(q) &&
        !p.supplierName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [purchases, search, supplierFilter]);

  const handleAddRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `mp-${Date.now()}`,
        name: '',
        manufacturer: '',
        batchNumber: '',
        expiryDate: getTodayISO(),
        quantity: 10,
        purchasePrice: 0,
        mrp: 0,
        gst: 12,
        barcode: '',
      },
    ]);
  };

  const handleItemChange = (id, field, val) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: val } : it)));
  };

  const handleSaveManualPurchase = (e) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === supplierId);
    const created = recordPurchase({
      supplierId,
      supplierName: sup?.companyName || 'Direct Supplier',
      invoiceNumber,
      invoiceDate,
      items,
      source: 'Manual Entry',
    });
    if (created) {
      setAddModalOpen(false);
      setInvoiceNumber('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search purchase invoice or supplier..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="All">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.companyName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/bill-scanner')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
          >
            <FileScan className="h-4 w-4" />
            Upload Purchase Bill (AI)
          </button>
          <button
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Manual Purchase
          </button>
        </div>
      </div>

      {/* Purchase History Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Invoice No</th>
                <th className="px-3 py-3.5">Date</th>
                <th className="px-3 py-3.5">Supplier</th>
                <th className="px-3 py-3.5">Source</th>
                <th className="px-3 py-3.5 text-center">Items</th>
                <th className="px-3 py-3.5 text-right">Subtotal</th>
                <th className="px-3 py-3.5 text-right">GST</th>
                <th className="px-3 py-3.5 text-right">Total Amount</th>
                <th className="px-4 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">
                    {p.invoiceNumber}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{formatDate(p.date)}</td>
                  <td className="px-3 py-3 font-semibold text-slate-900">{p.supplierName}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        p.source === 'AI Bill Scanner'
                          ? 'bg-teal-50 text-teal-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {p.source}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center font-semibold">{p.items?.length || 0}</td>
                  <td className="px-3 py-3 text-right text-slate-600">
                    {formatCurrency(p.subtotal)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600">
                    {formatCurrency(p.gstAmount)}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-slate-900">
                    {formatCurrency(p.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setViewPurchase(p)}
                      className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    No purchase records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Manual Purchase Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Manual Purchase"
        subtitle="Record supplier invoice and automatically add stock to inventory"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSaveManualPurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.companyName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Invoice Number *
              </label>
              <input
                required
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. MLD-2026-9901"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Medicine Name</th>
                  <th className="p-2.5">Batch</th>
                  <th className="p-2.5">Expiry</th>
                  <th className="p-2.5 w-20">Qty</th>
                  <th className="p-2.5 w-24">Pur. Price</th>
                  <th className="p-2.5 w-24">MRP</th>
                  <th className="p-2.5 w-16">GST%</th>
                  <th className="p-2.5 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="p-1.5">
                      <input
                        required
                        type="text"
                        value={it.name}
                        onChange={(e) => handleItemChange(it.id, 'name', e.target.value)}
                        placeholder="Medicine"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={it.batchNumber}
                        onChange={(e) => handleItemChange(it.id, 'batchNumber', e.target.value)}
                        placeholder="Batch"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-mono"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="date"
                        value={it.expiryDate}
                        onChange={(e) => handleItemChange(it.id, 'expiryDate', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        min="1"
                        value={it.quantity}
                        onChange={(e) => handleItemChange(it.id, 'quantity', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="0.01"
                        value={it.purchasePrice}
                        onChange={(e) => handleItemChange(it.id, 'purchasePrice', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="0.01"
                        value={it.mrp}
                        onChange={(e) => handleItemChange(it.id, 'mrp', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={it.gst}
                        onChange={(e) => handleItemChange(it.id, 'gst', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      />
                    </td>
                    <td className="p-1.5 text-center">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                          className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
            >
              + Add Another Medicine Row
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Save Purchase &amp; Update Stock
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* View Purchase Details Modal */}
      <Modal
        isOpen={!!viewPurchase}
        onClose={() => setViewPurchase(null)}
        title={`Purchase ${viewPurchase?.invoiceNumber || ''}`}
        subtitle={`${viewPurchase?.supplierName || ''} • ${formatDate(viewPurchase?.date)}`}
      >
        {viewPurchase && (
          <div className="space-y-4 text-xs">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left">
                <thead className="bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Medicine</th>
                    <th className="p-2.5">Batch</th>
                    <th className="p-2.5">Expiry</th>
                    <th className="p-2.5 text-center">Qty</th>
                    <th className="p-2.5 text-right">Pur. Price</th>
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewPurchase.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-semibold text-slate-900">{it.name}</td>
                      <td className="p-2.5 font-mono">{it.batchNumber}</td>
                      <td className="p-2.5">{formatDate(it.expiryDate)}</td>
                      <td className="p-2.5 text-center font-bold">{it.quantity}</td>
                      <td className="p-2.5 text-right">{formatCurrency(it.purchasePrice)}</td>
                      <td className="p-2.5 text-right font-bold">
                        {formatCurrency(it.purchasePrice * it.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-6 text-sm font-bold text-slate-900 pt-2">
              <span>GST: {formatCurrency(viewPurchase.gstAmount)}</span>
              <span className="text-teal-700">
                Total: {formatCurrency(viewPurchase.totalAmount)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
