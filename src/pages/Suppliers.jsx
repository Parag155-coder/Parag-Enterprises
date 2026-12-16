import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  ArrowUpRight,
  Phone,
  Building2,
  FileText,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Modal } from '../components/Modal';

const EMPTY_SUPPLIER = {
  name: '',
  companyName: '',
  contact: '',
  email: '',
  address: '',
  gstin: '',
  openingBalance: 0,
  outstandingBalance: 0,
};

export function Suppliers() {
  const navigate = useNavigate();
  const { suppliers, purchases, addSupplier, updateSupplier, deleteSupplier } = useStore();
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_SUPPLIER);

  const enrichedSuppliers = useMemo(() => {
    return suppliers.map((s) => {
      const supPurchases = purchases.filter(
        (p) =>
          p.supplierId === s.id ||
          p.supplierName.toLowerCase() === s.companyName.toLowerCase()
      );
      const totalPurchaseAmount = supPurchases.reduce(
        (sum, p) => sum + Number(p.totalAmount || 0),
        0
      );
      const sortedDates = supPurchases
        .map((p) => p.date)
        .filter(Boolean)
        .sort()
        .reverse();
      return {
        ...s,
        totalInvoices: supPurchases.length,
        totalPurchaseAmount,
        lastPurchaseDate: sortedDates[0] || '',
      };
    });
  }, [suppliers, purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedSuppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.companyName.toLowerCase().includes(q) ||
        s.contact.includes(q) ||
        (s.gstin || '').toLowerCase().includes(q)
    );
  }, [enrichedSuppliers, search]);

  const handleSave = (e) => {
    e.preventDefault();
    if (editingId) {
      updateSupplier(editingId, {
        ...formData,
        openingBalance: Number(formData.openingBalance) || 0,
        outstandingBalance: Number(formData.outstandingBalance) || 0,
      });
    } else {
      addSupplier(formData);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplier, company, phone, GSTIN..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData(EMPTY_SUPPLIER);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((s) => (
          <div
            key={s.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between space-y-4 hover:border-teal-300 transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div
                  onClick={() => navigate(`/suppliers/${s.id}`)}
                  className="flex items-center gap-2.5 cursor-pointer group"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-teal-50 group-hover:text-teal-700 transition-colors">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-teal-800 group-hover:underline flex items-center gap-1">
                      {s.companyName}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </h3>
                    <p className="text-xs text-slate-500">Contact: {s.name}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditingId(s.id);
                      setFormData({ ...s });
                      setFormOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteSupplier(s.id)}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>{s.contact}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  GSTIN: <span className="font-mono font-semibold text-slate-700">{s.gstin || '—'}</span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">{s.address}</div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center">
                <div>
                  <div className="text-[10px] text-slate-500">Purchases</div>
                  <div className="text-xs font-bold text-slate-900">
                    {formatCurrency(s.totalPurchaseAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Invoices</div>
                  <div className="text-xs font-bold text-slate-900">{s.totalInvoices}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Last Bill</div>
                  <div className="text-[11px] font-semibold text-slate-700">
                    {s.lastPurchaseDate ? formatDate(s.lastPurchaseDate) : '—'}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-500">Outstanding Balance</div>
                <div
                  className={`text-sm font-extrabold ${
                    s.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(s.outstandingBalance)}
                </div>
              </div>
              <button
                onClick={() => navigate(`/suppliers/${s.id}`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                View Profile &amp; Stock
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Supplier Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Supplier' : 'Add Supplier'}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Supplier / Company Name *
            </label>
            <input
              required
              type="text"
              value={formData.companyName}
              onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Contact Person Name *
            </label>
            <input
              required
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Mobile Number *
            </label>
            <input
              required
              type="text"
              value={formData.contact}
              onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">GSTIN</label>
            <input
              type="text"
              value={formData.gstin}
              onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {editingId ? 'Outstanding Balance (₹)' : 'Opening Balance (₹)'}
            </label>
            <input
              type="number"
              value={editingId ? formData.outstandingBalance : formData.openingBalance}
              onChange={(e) =>
                setFormData(
                  editingId
                    ? { ...formData, outstandingBalance: e.target.value }
                    : { ...formData, openingBalance: e.target.value }
                )
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Address</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
