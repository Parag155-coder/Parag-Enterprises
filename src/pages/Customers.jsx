import React, { useState, useMemo } from 'react';
import { Search, Plus, Edit3, Receipt } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { Modal } from '../components/Modal';

const EMPTY_CUSTOMER = {
  name: '',
  mobile: '',
  email: '',
  address: '',
  totalPurchases: 0,
  outstandingBalance: 0,
};

export function Customers() {
  const { customers, sales, addCustomer, updateCustomer } = useStore();
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_CUSTOMER);
  const [historyCustomer, setHistoryCustomer] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const customerInvoices = useMemo(() => {
    if (!historyCustomer) return [];
    return sales.filter(
      (s) =>
        s.customerId === historyCustomer.id ||
        s.customerName.toLowerCase() === historyCustomer.name.toLowerCase()
    );
  }, [sales, historyCustomer]);

  const handleSave = (e) => {
    e.preventDefault();
    if (editingId) {
      updateCustomer(editingId, {
        ...formData,
        outstandingBalance: Number(formData.outstandingBalance) || 0,
      });
    } else {
      addCustomer(formData);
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
            placeholder="Search customer name, mobile, email..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData(EMPTY_CUSTOMER);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Customer Name</th>
                <th className="px-3 py-3.5">Mobile Number</th>
                <th className="px-3 py-3.5">Email</th>
                <th className="px-3 py-3.5">Address</th>
                <th className="px-3 py-3.5 text-right">Total Purchases</th>
                <th className="px-3 py-3.5 text-right">Outstanding</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{c.name}</td>
                  <td className="px-3 py-3 font-mono text-slate-700">{c.mobile}</td>
                  <td className="px-3 py-3 text-slate-600">{c.email || '—'}</td>
                  <td className="px-3 py-3 text-slate-600 max-w-xs truncate">{c.address || '—'}</td>
                  <td className="px-3 py-3 text-right font-bold text-teal-700">
                    {formatCurrency(c.totalPurchases)}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-amber-700">
                    {formatCurrency(c.outstandingBalance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => setHistoryCustomer(c)}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="Invoice History"
                      >
                        <Receipt className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(c.id);
                          setFormData({ ...c });
                          setFormOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="Edit Customer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Customer Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Customer' : 'Add Customer'}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Customer Name *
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
              value={formData.mobile}
              onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Outstanding Balance (₹)
            </label>
            <input
              type="number"
              value={formData.outstandingBalance}
              onChange={(e) => setFormData({ ...formData, outstandingBalance: e.target.value })}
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
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Invoice History Modal */}
      <Modal
        isOpen={!!historyCustomer}
        onClose={() => setHistoryCustomer(null)}
        title={`Invoice History — ${historyCustomer?.name || ''}`}
      >
        <div className="space-y-3 text-xs">
          {customerInvoices.length === 0 ? (
            <p className="text-slate-500 py-6 text-center">No invoices found for this customer.</p>
          ) : (
            customerInvoices.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <div className="font-mono font-bold text-teal-700">{s.invoiceNumber}</div>
                  <div className="text-slate-500">
                    {formatDateTime(s.date)} â€¢ {s.paymentMethod}
                  </div>
                </div>
                <div className="font-bold text-slate-900">{formatCurrency(s.grandTotal)}</div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
