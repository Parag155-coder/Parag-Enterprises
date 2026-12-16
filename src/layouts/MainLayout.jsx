import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanBarcode,
  FileScan,
  Package,
  FileSpreadsheet,
  Receipt,
  ShoppingBag,
  Truck,
  Users,
  CalendarClock,
  AlertTriangle,
  ClipboardList,
  BarChart3,
  UserCog,
  Bell,
  Settings as SettingsIcon,
  Menu,
  X,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pos', label: 'POS / New Billing', icon: ScanBarcode, badge: 'FAST' },
  { to: '/bill-scanner', label: 'Purchase Bill Scanner', icon: FileScan, badge: 'AI' },
  { to: '/inventory', label: 'Products & Inventory', icon: Package },
  { to: '/import-products', label: 'Import Excel / CSV', icon: FileSpreadsheet },
  { to: '/sales', label: 'Sales', icon: Receipt },
  { to: '/purchases', label: 'Purchases', icon: ShoppingBag },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/low-stock', label: 'Low Stock', icon: AlertTriangle },
  { to: '/reorder', label: 'Reorder Management', icon: ClipboardList, badge: 'NEW' },
  { to: '/expiry', label: 'Batch & Expiry', icon: CalendarClock },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/staff', label: 'Staff & Profile', icon: UserCog },
  { to: '/notifications', label: 'Notifications', icon: Bell, showUnread: true },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { unreadCount, activeStaff, staff, setActiveStaffId, settings, isLiveMode, signOut } =
    useStore();
  const navigate = useNavigate();
  const location = useLocation();

  const currentNav =
    navItems.find((n) => n.to === location.pathname) ||
    (location.pathname.startsWith('/suppliers/')
      ? { label: 'Supplier Profile & History' }
      : null);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <BrandLogo />
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Demo Mode Pill */}
        <div className="px-4 pt-3 pb-1">
          <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-teal-50 to-blue-50 border border-teal-100 px-3 py-2">
            <span className="text-[11px] font-semibold text-teal-800 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {isLiveMode ? 'Live Cloud Sync' : 'General Store Demo'}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-white px-2 py-0.5 rounded-md border border-blue-100">
              {activeStaff?.role}
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-teal-600 to-blue-700 text-white shadow-sm shadow-teal-600/20'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-teal-50 text-teal-700 border border-teal-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {item.showUnread && unreadCount > 0 && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white text-teal-700'
                            : 'bg-red-500 text-white'
                        }`}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer Info */}
        <div className="border-t border-slate-100 p-4 text-xs text-slate-500 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-semibold text-slate-700 truncate">{settings.shopName}</div>
            <div className="truncate text-[11px] mt-0.5">{settings.tradeLicense}</div>
          </div>
          {isLiveMode && (
            <button
              onClick={signOut}
              className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            >
              Sign Out
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 backdrop-blur-md px-4 sm:px-6 py-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {currentNav?.label || 'PARAG ENTERPRISES'}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {settings.shopName} — {settings.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Active Staff / Role Switcher */}
            <div className="hidden md:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              <select
                value={activeStaff?.id}
                onChange={(e) => setActiveStaffId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
                title="Switch active staff role (Demo)"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => navigate('/notifications')}
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-teal-700 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/pos', { state: { newSaleAt: Date.now() } })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Sale</span>
              <span className="sm:hidden">POS</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
