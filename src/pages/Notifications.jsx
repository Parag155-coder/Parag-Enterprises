import React, { useState, useMemo } from 'react';
import {
  Bell,
  AlertTriangle,
  CalendarClock,
  Receipt,
  ShoppingBag,
  CheckCheck,
  AlertOctagon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateTime } from '../utils/formatters';

export function Notifications() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useStore();
  const [filter, setFilter] = useState('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.type === filter);
  }, [notifications, filter]);

  const iconForType = (type) => {
    switch (type) {
      case 'expired':
        return <AlertOctagon className="h-5 w-5 text-red-600" />;
      case 'expiry':
        return <CalendarClock className="h-5 w-5 text-orange-600" />;
      case 'low_stock':
        return <AlertTriangle className="h-5 w-5 text-amber-600" />;
      case 'sale':
        return <Receipt className="h-5 w-5 text-emerald-600" />;
      case 'purchase':
        return <ShoppingBag className="h-5 w-5 text-blue-600" />;
      default:
        return <Bell className="h-5 w-5 text-teal-600" />;
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'expired', label: 'Expired' },
            { id: 'expiry', label: 'Near Expiry' },
            { id: 'low_stock', label: 'Low Stock' },
            { id: 'sale', label: 'Sales' },
            { id: 'purchase', label: 'Purchases' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <CheckCheck className="h-4 w-4 text-teal-600" />
          Mark All Read
        </button>
      </div>

      <div className="space-y-3">
        {filtered.map((n) => (
          <div
            key={n.id}
            onClick={() => markNotificationRead(n.id)}
            className={`rounded-2xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-4 ${
              n.read
                ? 'border-slate-200 bg-white opacity-80'
                : 'border-teal-200 bg-teal-50/30 shadow-xs'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div className="rounded-xl bg-slate-100 p-2.5 shrink-0">{iconForType(n.type)}</div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">{n.title}</h4>
                  {!n.read && <span className="h-2 w-2 rounded-full bg-teal-600" />}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.timestamp)}</p>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            No notifications in this category.
          </div>
        )}
      </div>
    </div>
  );
}
