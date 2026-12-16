import React, { useState, useMemo } from 'react';
import { Download, Calendar, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import {
  formatCurrency,
  exportToCSV,
  getTodayISO,
  getDaysUntilExpiry,
} from '../utils/formatters';

const REPORT_TYPES = [
  'Daily Sales Report',
  'Weekly Sales Report',
  'Monthly Sales Report',
  'Purchase Report',
  'Profit Report',
  'Stock Valuation Report',
  'Expiry Report',
  'GST Summary Report',
  'Top Selling Products',
  'Payment Method Report',
];

const PIE_COLORS = ['#0d9488', '#2563eb', '#6366f1', '#f59e0b'];

export function Reports() {
  const { products, sales, purchases, showToast } = useStore();
  const [selectedReport, setSelectedReport] = useState(REPORT_TYPES[0]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      const d = (s.date || '').split('T')[0];
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [sales, dateFrom, dateTo]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      const d = (p.date || '').split('T')[0];
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [purchases, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const totalSales = filteredSales.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
    const totalPurchases = filteredPurchases.reduce(
      (sum, p) => sum + Number(p.totalAmount || 0),
      0
    );
    const totalGst = filteredSales.reduce((sum, s) => sum + Number(s.gstAmount || 0), 0);
    const totalCostOfGoods = filteredSales.reduce((sum, s) => {
      return (
        sum +
        (s.items || []).reduce(
          (c, it) => c + Number(it.purchasePrice || it.unitPrice * 0.72) * Number(it.quantity || 0),
          0
        )
      );
    }, 0);
    const estProfit = Math.max(0, totalSales - totalCostOfGoods);
    const stockValuationCost = products.reduce(
      (sum, p) => sum + Number(p.purchasePrice || 0) * Number(p.quantity || 0),
      0
    );
    const stockValuationMRP = products.reduce(
      (sum, p) => sum + Number(p.mrp || 0) * Number(p.quantity || 0),
      0
    );
    const nearExpiryCount = products.filter((p) => getDaysUntilExpiry(p.expiryDate) <= 60).length;

    return {
      totalSales,
      totalPurchases,
      totalGst,
      estProfit,
      stockValuationCost,
      stockValuationMRP,
      nearExpiryCount,
    };
  }, [filteredSales, filteredPurchases, products]);

  const paymentMethodData = useMemo(() => {
    const map = {};
    filteredSales.forEach((s) => {
      map[s.paymentMethod] = (map[s.paymentMethod] || 0) + Number(s.grandTotal || 0);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [filteredSales]);

  const topProductsData = useMemo(() => {
    const map = {};
    filteredSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        if (!map[it.name]) map[it.name] = { name: it.name, qty: 0, revenue: 0 };
        map[it.name].qty += Number(it.quantity || 0);
        map[it.name].revenue += Number(it.total || 0);
      });
    });
    return Object.values(map)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [filteredSales]);

  const handleExportReport = () => {
    if (selectedReport.includes('Purchase')) {
      exportToCSV(
        `parag-medical-purchase-report-${getTodayISO()}.csv`,
        ['Invoice', 'Date', 'Supplier', 'Subtotal', 'GST', 'Total'],
        filteredPurchases.map((p) => [
          p.invoiceNumber,
          p.date,
          p.supplierName,
          p.subtotal,
          p.gstAmount,
          p.totalAmount,
        ])
      );
    } else if (selectedReport.includes('Stock') || selectedReport.includes('Expiry')) {
      exportToCSV(
        `parag-medical-stock-report-${getTodayISO()}.csv`,
        ['Medicine', 'Batch', 'Expiry', 'Qty', 'Purchase Price', 'Stock Value'],
        products.map((p) => [
          p.name,
          p.batchNumber,
          p.expiryDate,
          p.quantity,
          p.purchasePrice,
          (p.quantity * p.purchasePrice).toFixed(2),
        ])
      );
    } else {
      exportToCSV(
        `parag-medical-sales-report-${getTodayISO()}.csv`,
        ['Invoice', 'Date', 'Customer', 'Payment', 'GST (Demo)', 'Grand Total'],
        filteredSales.map((s) => [
          s.invoiceNumber,
          s.date,
          s.customerName,
          s.paymentMethod,
          s.gstAmount,
          s.grandTotal,
        ])
      );
    }
    showToast(`${selectedReport} exported as CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-600" />
            <select
              value={selectedReport}
              onChange={(e) => setSelectedReport(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
            >
              {REPORT_TYPES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-transparent"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-transparent"
            />
          </div>
        </div>

        <button
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Export Report CSV
        </button>
      </div>

      {/* Demo Disclaimer */}
      <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-800">
        <strong>Note:</strong> All GST summaries, profit margins, and financial totals shown here use <strong>demo calculations only</strong> and are not official GST filings.
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Sales Volume</p>
          <p className="mt-1.5 text-xl font-extrabold text-teal-700">
            {formatCurrency(summary.totalSales)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{filteredSales.length} invoices</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Purchase Spend</p>
          <p className="mt-1.5 text-xl font-extrabold text-blue-700">
            {formatCurrency(summary.totalPurchases)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {filteredPurchases.length} supplier bills
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Est. Profit (Demo)</p>
          <p className="mt-1.5 text-xl font-extrabold text-emerald-700">
            {formatCurrency(summary.estProfit)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Demo GST: {formatCurrency(summary.totalGst)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Stock Valuation</p>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">
            {formatCurrency(summary.stockValuationCost)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            MRP Value: {formatCurrency(summary.stockValuationMRP)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-4">
            Payment Method Breakdown
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentMethodData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label={({ name, value }) => `${name}: ₹${value}`}
                >
                  {paymentMethodData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatCurrency(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-4">
            Top Selling Medicines (Revenue ₹)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProductsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  tickFormatter={(v) => (v.length > 12 ? v.slice(0, 12) + '…' : v)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
