import React, { useState, useMemo } from 'react';
import { Search, Eye, Printer, FileDown, Calendar } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { ThermalReceipt } from '../components/ThermalReceipt';

export function Sales() {
  const { sales, settings } = useStore();
  const [search, setSearch] = useState('');
  const [billTypeFilter, setBillTypeFilter] = useState('All'); // All | GST | Retail
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedSale, setSelectedSale] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      const isRetail = s.billingMode === 'Normal';
      if (billTypeFilter === 'GST' && isRetail) return false;
      if (billTypeFilter === 'Retail' && !isRetail) return false;
      if (
        q &&
        !s.invoiceNumber.toLowerCase().includes(q) &&
        !s.customerName.toLowerCase().includes(q) &&
        !s.paymentMethod.toLowerCase().includes(q)
      ) {
        return false;
      }
      const d = (s.date || '').split('T')[0];
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [sales, search, billTypeFilter, dateFrom, dateTo]);

  const totalRevenue = filtered.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);

  const handlePrintSale = (sale) => {
    setSelectedSale(sale);
    setTimeout(() => window.print(), 250);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice number, customer, payment method..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {['All', 'GST', 'Retail'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setBillTypeFilter(t)}
                className={`rounded-lg px-2.5 py-1 font-bold transition-colors cursor-pointer ${
                  billTypeFilter === t
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'All' ? 'All Bills' : `${t} Bill`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-transparent focus:outline-none"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-transparent focus:outline-none"
            />
          </div>
          {(dateFrom || dateTo) && (
            <button
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="text-teal-700 font-semibold hover:underline cursor-pointer"
            >
              Reset Dates
            </button>
          )}
          <div className="rounded-xl bg-teal-50 border border-teal-100 px-3.5 py-2 font-bold text-teal-800">
            Total: {formatCurrency(totalRevenue)} ({filtered.length} bills)
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Invoice Number</th>
                <th className="px-3 py-3.5">Date &amp; Time</th>
                <th className="px-3 py-3.5">Customer</th>
                <th className="px-3 py-3.5">Bill Type</th>
                <th className="px-3 py-3.5 text-center">Items</th>
                <th className="px-3 py-3.5 text-right">Total Amount</th>
                <th className="px-3 py-3.5">Payment Method</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-teal-700">
                    {s.invoiceNumber}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{formatDateTime(s.date)}</td>
                  <td className="px-3 py-3 font-semibold text-slate-900">{s.customerName}</td>
                  <td className="px-3 py-3">
                    {s.billingMode === 'Normal' ? (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                        Retail
                      </span>
                    ) : (
                      <span className="rounded-md bg-teal-100 px-2 py-0.5 font-bold text-teal-800">
                        GST
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                      {s.items?.length || 0}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-slate-900">
                    {formatCurrency(s.grandTotal)}
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                      {s.paymentMethod}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-700">
                      {s.paymentStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => setSelectedSale(s)}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="View Invoice"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handlePrintSale(s)}
                        className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50 cursor-pointer"
                        title="Print / Save PDF"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    No sales invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View / Print Invoice Modal */}
      <Modal
        isOpen={!!selectedSale}
        onClose={() => setSelectedSale(null)}
        title={`Invoice ${selectedSale?.invoiceNumber || ''}`}
        subtitle="Use Print / Save PDF via browser print dialog"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <ThermalReceipt sale={selectedSale} settings={settings} />
          <div className="flex gap-2.5 no-print">
            <button
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              Save PDF
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
