import React, { useState, useMemo } from 'react';
import { CalendarClock, AlertOctagon, Clock, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate, getExpiryStatus } from '../utils/formatters';

const STATUS_TABS = [
  { key: 'all', label: 'All Stock' },
  { key: 'expired', label: 'Expired' },
  { key: '30', label: 'Expiring â‰¤ 30 Days' },
  { key: '60', label: 'Expiring â‰¤ 60 Days' },
  { key: '90', label: 'Expiring â‰¤ 90 Days' },
  { key: 'safe', label: 'Safe Stock' },
];

export function ExpiryManagement() {
  const { products, suppliers } = useStore();
  const [activeTab, setActiveTab] = useState('all');

  const enriched = useMemo(() => {
    return products
      .map((p) => {
        const exp = getExpiryStatus(p.expiryDate);
        const sup = suppliers.find((s) => s.id === p.supplierId);
        return {
          ...p,
          exp,
          supplierName: sup?.companyName || 'Direct / Unassigned',
        };
      })
      .sort((a, b) => a.exp.days - b.exp.days);
  }, [products, suppliers]);

  const counts = useMemo(() => {
    const map = { all: enriched.length, expired: 0, 30: 0, 60: 0, 90: 0, safe: 0 };
    enriched.forEach((p) => {
      map[p.exp.key] = (map[p.exp.key] || 0) + 1;
    });
    return map;
  }, [enriched]);

  const filtered = useMemo(() => {
    if (activeTab === 'all') return enriched;
    return enriched.filter((p) => p.exp.key === activeTab);
  }, [enriched, activeTab]);

  return (
    <div className="space-y-5">
      {/* Alert Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2 text-red-700 text-xs font-bold uppercase">
            <AlertOctagon className="h-4 w-4" />
            Expired
          </div>
          <div className="mt-2 text-2xl font-extrabold text-red-800">{counts.expired}</div>
          <p className="text-xs text-red-600 mt-0.5">Immediate quarantine required</p>
        </div>
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
          <div className="flex items-center gap-2 text-orange-700 text-xs font-bold uppercase">
            <Clock className="h-4 w-4" />
            Within 30 Days
          </div>
          <div className="mt-2 text-2xl font-extrabold text-orange-800">{counts['30']}</div>
          <p className="text-xs text-orange-600 mt-0.5">Return or priority clearance</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase">
            <CalendarClock className="h-4 w-4" />
            Within 60â€“90 Days
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-800">
            {counts['60'] + counts['90']}
          </div>
          <p className="text-xs text-amber-600 mt-0.5">Monitor closely</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold uppercase">
            <ShieldCheck className="h-4 w-4" />
            Safe Stock
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-800">{counts.safe}</div>
          <p className="text-xs text-emerald-600 mt-0.5">&gt; 90 days shelf life</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeTab === t.key
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label} ({counts[t.key] || 0})
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Medicine Name</th>
                <th className="px-3 py-3.5">Batch Number</th>
                <th className="px-3 py-3.5">Expiry Date</th>
                <th className="px-3 py-3.5 text-center">Available Qty</th>
                <th className="px-3 py-3.5">Supplier</th>
                <th className="px-4 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{p.name}</td>
                  <td className="px-3 py-3 font-mono text-slate-700">{p.batchNumber}</td>
                  <td className="px-3 py-3 font-semibold text-slate-800">
                    {formatDate(p.expiryDate)}
                    <span className="ml-1.5 text-[11px] text-slate-400">
                      ({p.exp.days < 0 ? `${Math.abs(p.exp.days)}d ago` : `${p.exp.days}d left`})
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center font-bold">{p.quantity}</td>
                  <td className="px-3 py-3 text-slate-600">{p.supplierName}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        p.exp.color === 'red'
                          ? 'bg-red-100 text-red-700'
                          : p.exp.color === 'orange'
                          ? 'bg-orange-100 text-orange-700'
                          : p.exp.color === 'amber'
                          ? 'bg-amber-100 text-amber-800'
                          : p.exp.color === 'yellow'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {p.exp.label}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No medicines in this expiry category.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
