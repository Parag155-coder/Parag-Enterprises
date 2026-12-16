import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  IndianRupee,
  TrendingUp,
  ShoppingBag,
  Users,
  Truck,
  AlertTriangle,
  AlertOctagon,
  Sparkles,
  ScanBarcode,
  FileScan,
  PlusCircle,
  ClipboardList,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { StatCard } from '../components/StatCard';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';

export function Dashboard() {
  const navigate = useNavigate();
  const { products, sales, purchases, customers, suppliers, settings } = useStore();
  const today = getTodayISO();

  const metrics = useMemo(() => {
    const totalProducts = products.length;
    const totalStockValue = products.reduce(
      (sum, p) => sum + Number(p.purchasePrice || 0) * Number(p.quantity || 0),
      0
    );

    const todaySalesList = sales.filter((s) => (s.date || '').startsWith(today));
    const todaysSales = todaySalesList.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
    const monthlySales = sales.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
    const totalPurchases = purchases.reduce((sum, p) => sum + Number(p.totalAmount || 0), 0);

    const estimatedProfit = sales.reduce((sum, s) => {
      const cost = (s.items || []).reduce(
        (cSum, it) =>
          cSum + Number(it.purchasePrice || it.unitPrice * 0.78) * Number(it.quantity || 0),
        0
      );
      return sum + (Number(s.grandTotal || 0) - cost);
    }, 0);

    const lowStockCount = products.filter(
      (p) => p.quantity > 0 && p.quantity <= (p.minStock || settings.lowStockThreshold || 15)
    ).length;

    const outOfStockCount = products.filter((p) => p.quantity <= 0).length;

    return {
      totalProducts,
      totalStockValue,
      todaysSales,
      monthlySales,
      totalPurchases,
      totalCustomers: customers.length,
      totalSuppliers: suppliers.length,
      lowStockCount,
      outOfStockCount,
      estimatedProfit: Math.max(0, estimatedProfit),
    };
  }, [products, sales, purchases, customers, suppliers, today, settings.lowStockThreshold]);

  const weeklySalesData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
      const liveTotal = sales
        .filter((s) => (s.date || '').startsWith(iso))
        .reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
      days.push({
        day: label,
        sales: Math.round(liveTotal),
      });
    }
    return days;
  }, [sales]);

  const purchaseVsSalesData = useMemo(() => {
    return [
      {
        period: 'Total',
        purchases: Math.round(metrics.totalPurchases),
        sales: Math.round(metrics.monthlySales),
      },
    ];
  }, [metrics.totalPurchases, metrics.monthlySales]);

  const topProductsData = useMemo(() => {
    const map = {};
    sales.forEach((s) => {
      (s.items || []).forEach((it) => {
        map[it.name] = (map[it.name] || 0) + Number(it.quantity || 0);
      });
    });
    return Object.entries(map)
      .map(([name, qty]) => ({ name: name.length > 20 ? name.slice(0, 20) + '…' : name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [sales]);

  const barColors = ['#0d9488', '#0284c7', '#2563eb', '#0891b2', '#10b981'];

  return (
    <div className="space-y-6">
      {/* Quick Actions Banner */}
      <div className="rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-700 via-teal-600 to-blue-700 p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-50">
              <Sparkles className="h-3.5 w-3.5" />
              PARAG ENTERPRISES — General Store Control Center
            </span>
            <h2 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight">
              Manage retail billing, barcodes, and supplier-wise stock in one place.
            </h2>
            <p className="mt-1 text-sm text-teal-100">
              Code 128 barcode generation, FIFO supplier tracking, AI purchase bill scanning, and automated reorder lists.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => navigate('/pos')}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 shadow-sm hover:bg-teal-50 transition-colors cursor-pointer"
            >
              <ScanBarcode className="h-4 w-4" />
              New Sale (POS)
            </button>
            <button
              onClick={() => navigate('/bill-scanner')}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-900/40 border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-900/60 transition-colors cursor-pointer"
            >
              <FileScan className="h-4 w-4" />
              Scan Purchase Bill
            </button>
            <button
              onClick={() => navigate('/inventory', { state: { openAdd: true } })}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-white/25 transition-colors cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              Add Product
            </button>
            <button
              onClick={() => navigate('/reorder')}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-white/25 transition-colors cursor-pointer"
            >
              <ClipboardList className="h-4 w-4" />
              Reorder List
            </button>
          </div>
        </div>
      </div>

      {/* 10 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="Today's Sales"
          value={formatCurrency(metrics.todaysSales)}
          subtitle="POS & counter bills"
          icon={TrendingUp}
          color="emerald"
          onClick={() => navigate('/sales')}
        />
        <StatCard
          title="Monthly Sales"
          value={formatCurrency(metrics.monthlySales)}
          subtitle="Total recorded sales"
          icon={IndianRupee}
          color="teal"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Total Purchases"
          value={formatCurrency(metrics.totalPurchases)}
          subtitle="Supplier invoices"
          icon={ShoppingBag}
          color="indigo"
          onClick={() => navigate('/purchases')}
        />
        <StatCard
          title="Total Products"
          value={metrics.totalProducts}
          subtitle="Active retail SKUs"
          icon={Package}
          color="blue"
          onClick={() => navigate('/inventory')}
        />
        <StatCard
          title="Total Stock Value"
          value={formatCurrency(metrics.totalStockValue)}
          subtitle="At purchase cost"
          icon={IndianRupee}
          color="teal"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Estimated Profit"
          value={formatCurrency(metrics.estimatedProfit)}
          subtitle="Demo margin calculation"
          icon={Sparkles}
          color="emerald"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Low Stock Products"
          value={metrics.lowStockCount}
          subtitle="Below min stock level"
          icon={AlertTriangle}
          color="amber"
          onClick={() => navigate('/low-stock')}
        />
        <StatCard
          title="Out of Stock"
          value={metrics.outOfStockCount}
          subtitle="Needs urgent reorder"
          icon={AlertOctagon}
          color="red"
          onClick={() => navigate('/reorder')}
        />
        <StatCard
          title="Total Suppliers"
          value={metrics.totalSuppliers}
          subtitle="Wholesale partners"
          icon={Truck}
          color="blue"
          onClick={() => navigate('/suppliers')}
        />
        <StatCard
          title="Total Customers"
          value={metrics.totalCustomers}
          subtitle="Registered & walk-in"
          icon={Users}
          color="violet"
          onClick={() => navigate('/customers')}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Sales Trend</h3>
              <p className="text-xs text-slate-500">Last 7 days retail sales (₹)</p>
            </div>
            <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
              7 Days
            </span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklySalesData}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Purchase vs Sales Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Purchase vs Sales</h3>
              <p className="text-xs text-slate-500">Procurement vs retail revenue</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={purchaseVsSalesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="purchases" name="Purchases" fill="#6366f1" radius={[5, 5, 0, 0]} />
                <Bar dataKey="sales" name="Sales" fill="#0d9488" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Top Selling Products</h3>
              <p className="text-xs text-slate-500">By units sold across bills</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProductsData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={125}
                  tick={{ fontSize: 10, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="qty" name="Units Sold" radius={[0, 6, 6, 0]}>
                  {topProductsData.map((_, idx) => (
                    <Cell key={idx} fill={barColors[idx % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Sales</h3>
            <button
              onClick={() => navigate('/sales')}
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {sales.slice(0, 4).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {s.customerName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {s.invoiceNumber} • {s.paymentMethod}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="text-sm font-bold text-emerald-700">
                    {formatCurrency(s.grandTotal)}
                  </div>
                  <div className="text-[11px] text-slate-400">{formatDate(s.date)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Purchases</h3>
            <button
              onClick={() => navigate('/purchases')}
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {purchases.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {p.supplierName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {p.invoiceNumber} • {p.items?.length || 0} items
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="text-sm font-bold text-blue-700">
                    {formatCurrency(p.totalAmount)}
                  </div>
                  <div className="text-[11px] text-slate-400">{formatDate(p.date)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recently Added Products</h3>
            <button
              onClick={() => navigate('/inventory')}
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Inventory <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {products.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {p.image || '📦'} {p.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {p.category} • {p.barcode}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="text-sm font-bold text-slate-800">
                    {p.quantity} {p.unit}
                  </div>
                  <div className="text-[11px] text-slate-400">MRP {formatCurrency(p.mrp)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
