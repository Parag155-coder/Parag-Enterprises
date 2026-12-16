import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Phone,
  Mail,
  MapPin,
  Package,
  IndianRupee,
  TrendingUp,
  Archive,
  Eye,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { StatCard } from '../components/StatCard';
import { Modal } from '../components/Modal';

export function SupplierProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { suppliers, purchases, purchaseLots } = useStore();
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const supplier = suppliers.find((s) => s.id === id);

  const supplierLots = useMemo(() => {
    if (!supplier) return [];
    return purchaseLots.filter(
      (l) =>
        l.supplierId === supplier.id ||
        l.supplierName.toLowerCase() === supplier.companyName.toLowerCase()
    );
  }, [purchaseLots, supplier]);

  const supplierInvoices = useMemo(() => {
    if (!supplier) return [];
    return purchases.filter(
      (p) =>
        p.supplierId === supplier.id ||
        p.supplierName.toLowerCase() === supplier.companyName.toLowerCase()
    );
  }, [purchases, supplier]);

  const stats = useMemo(() => {
    const totalPurchasedQty = supplierLots.reduce((s, l) => s + Number(l.purchasedQty || 0), 0);
    const totalSoldQty = supplierLots.reduce((s, l) => s + Number(l.soldQty || 0), 0);
    const totalRemainingQty = supplierLots.reduce((s, l) => s + Number(l.remainingQty || 0), 0);
    const totalPurchaseAmount = supplierInvoices.reduce(
      (s, p) => s + Number(p.totalAmount || 0),
      0
    );
    return {
      totalPurchasedQty,
      totalSoldQty,
      totalRemainingQty,
      totalPurchaseAmount,
    };
  }, [supplierLots, supplierInvoices]);

  if (!supplier) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-700">Supplier not found.</p>
        <button
          onClick={() => navigate('/suppliers')}
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Back to Suppliers
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          onClick={() => navigate('/suppliers')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-teal-700 cursor-pointer self-start"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Suppliers
        </button>
      </div>

      {/* Supplier Info Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-blue-700 text-white shadow-md">
              <Building2 className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">{supplier.companyName}</h2>
              <p className="text-sm text-slate-600">Contact Person: {supplier.name}</p>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-teal-600" />
                  {supplier.contact}
                </span>
                {supplier.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-teal-600" />
                    {supplier.email}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-teal-600" />
                  {supplier.address}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-right shrink-0">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              GSTIN: <span className="font-mono text-slate-800">{supplier.gstin || '—'}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">Outstanding Balance</div>
            <div className="text-lg font-extrabold text-amber-700">
              {formatCurrency(supplier.outstandingBalance)}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Products Purchased"
          value={`${stats.totalPurchasedQty} units`}
          subtitle={`Across ${supplierInvoices.length} invoices`}
          icon={Package}
          color="blue"
        />
        <StatCard
          title="Total Purchase Amount"
          value={formatCurrency(stats.totalPurchaseAmount)}
          subtitle="Cumulative billing"
          icon={IndianRupee}
          color="teal"
        />
        <StatCard
          title="Total Sold Quantity"
          value={`${stats.totalSoldQty} units`}
          subtitle="Allocated via FIFO sales"
          icon={TrendingUp}
          color="emerald"
        />
        <StatCard
          title="Total Remaining Stock"
          value={`${stats.totalRemainingQty} units`}
          subtitle="Currently in store from supplier"
          icon={Archive}
          color="indigo"
        />
      </div>

      {/* Supplier Purchase History (Lot-wise & Product-wise) */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Supplier Purchase History &amp; FIFO Stock Tracking
            </h3>
            <p className="text-xs text-slate-500">
              Tracks purchased, sold, and remaining stock separately for this supplier
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Product Name</th>
                <th className="px-3 py-3.5">Purchase Date</th>
                <th className="px-3 py-3.5">Invoice Number</th>
                <th className="px-3 py-3.5 text-center">Purchased Qty</th>
                <th className="px-3 py-3.5 text-right">Purchase Rate</th>
                <th className="px-3 py-3.5 text-right">Total Amount</th>
                <th className="px-3 py-3.5 text-center">Sold Qty</th>
                <th className="px-4 py-3.5 text-center">Remaining Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {supplierLots.map((lot) => (
                <tr key={lot.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{lot.productName}</td>
                  <td className="px-3 py-3 text-slate-600">{formatDate(lot.purchaseDate)}</td>
                  <td className="px-3 py-3 font-mono font-semibold text-blue-700">
                    {lot.invoiceNumber}
                  </td>
                  <td className="px-3 py-3 text-center font-semibold">{lot.purchasedQty}</td>
                  <td className="px-3 py-3 text-right">{formatCurrency(lot.purchaseRate)}</td>
                  <td className="px-3 py-3 text-right font-semibold">
                    {formatCurrency(lot.purchasedQty * lot.purchaseRate)}
                  </td>
                  <td className="px-3 py-3 text-center text-emerald-700 font-bold">
                    {lot.soldQty}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                        lot.remainingQty === 0
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-teal-100 text-teal-800'
                      }`}
                    >
                      {lot.remainingQty}
                    </span>
                  </td>
                </tr>
              ))}
              {supplierLots.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No product purchase lots recorded for this supplier yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Previous Purchase Invoices */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Previous Purchase Invoices</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Invoice Number</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Source</th>
                <th className="px-3 py-3 text-center">Items</th>
                <th className="px-3 py-3 text-right">Total Amount</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {supplierInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{formatDate(inv.date)}</td>
                  <td className="px-3 py-3">{inv.source}</td>
                  <td className="px-3 py-3 text-center">{inv.items?.length || 0}</td>
                  <td className="px-3 py-3 text-right font-bold">
                    {formatCurrency(inv.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setSelectedInvoice(inv)}
                      className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Details Modal */}
      <Modal
        isOpen={!!selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        title={`Invoice ${selectedInvoice?.invoiceNumber || ''}`}
        subtitle={`${supplier.companyName} • ${formatDate(selectedInvoice?.date)}`}
      >
        {selectedInvoice && (
          <div className="space-y-3 text-xs">
            <table className="w-full text-left border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Product</th>
                  <th className="p-2.5 text-center">Qty</th>
                  <th className="p-2.5 text-right">Rate</th>
                  <th className="p-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedInvoice.items.map((it, i) => (
                  <tr key={i}>
                    <td className="p-2.5 font-semibold">{it.name}</td>
                    <td className="p-2.5 text-center">{it.quantity}</td>
                    <td className="p-2.5 text-right">{formatCurrency(it.purchasePrice)}</td>
                    <td className="p-2.5 text-right font-bold">
                      {formatCurrency(it.quantity * it.purchasePrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-right font-extrabold text-sm text-teal-700">
              Grand Total: {formatCurrency(selectedInvoice.totalAmount)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
