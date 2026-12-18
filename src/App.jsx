import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { ToastContainer } from './components/Toast';
import { MainLayout } from './layouts/MainLayout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { POSBilling } from './pages/POSBilling';
import { PurchaseBillScanner } from './pages/PurchaseBillScanner';
import { Inventory } from './pages/Inventory';
import { Sales } from './pages/Sales';
import { Purchases } from './pages/Purchases';
import { Suppliers } from './pages/Suppliers';
import { SupplierProfile } from './pages/SupplierProfile';
import { Customers } from './pages/Customers';
import { ExpiryManagement } from './pages/ExpiryManagement';
import { LowStock } from './pages/LowStock';
import { ReorderManagement } from './pages/ReorderManagement';
import { Reports } from './pages/Reports';
import { StaffManagement } from './pages/StaffManagement';
import { Notifications } from './pages/Notifications';
import { Settings } from './pages/Settings';
import { ImportProducts } from './pages/ImportProducts';

function AppRoutes() {
  const { session, authLoading } = useStore();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-semibold text-slate-600">
        Connecting to PARAG ENTERPRISES Store...
      </div>
    );
  }

  // Strictly require authenticated session for ALL routes & URLs
  if (!session) {
    return <Login />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="pos" element={<POSBilling />} />
          <Route path="bill-scanner" element={<PurchaseBillScanner />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="import-products" element={<ImportProducts />} />
          <Route path="sales" element={<Sales />} />
          <Route path="purchases" element={<Purchases />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="suppliers/:id" element={<SupplierProfile />} />
          <Route path="customers" element={<Customers />} />
          <Route path="expiry" element={<ExpiryManagement />} />
          <Route path="low-stock" element={<LowStock />} />
          <Route path="reorder" element={<ReorderManagement />} />
          <Route path="reports" element={<Reports />} />
          <Route path="staff" element={<StaffManagement />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default function App() {
  // Global Enter / Shift+Enter keyboard navigation between fields (like Tally / billing software)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) {
        return;
      }

      const target = e.target;
      if (!target || !(target instanceof HTMLElement)) return;

      const tag = target.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT') return;

      if (tag === 'INPUT') {
        const type = (target.getAttribute('type') || 'text').toLowerCase();
        if (['submit', 'button', 'reset', 'file', 'image', 'hidden', 'search'].includes(type)) {
          return;
        }
        const ph = (target.getAttribute('placeholder') || '').toLowerCase();
        if (ph.includes('search') || target.dataset.enterSkip === 'true') {
          return;
        }
      }

      const container =
        target.closest('form') || target.closest('[role="dialog"]') || target.closest('main') || document.body;
      if (!container) return;

      const fields = Array.from(
        container.querySelectorAll(
          'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([disabled]), select:not([disabled])'
        )
      ).filter((el) => el.offsetParent !== null && !el.readOnly);

      const idx = fields.indexOf(target);
      if (idx === -1) return;

      const nextIdx = e.shiftKey ? idx - 1 : idx + 1;
      if (nextIdx >= 0 && nextIdx < fields.length) {
        e.preventDefault();
        const nextEl = fields[nextIdx];
        nextEl.focus();
        if (nextEl.tagName === 'INPUT' && typeof nextEl.select === 'function') {
          const nextType = (nextEl.getAttribute('type') || 'text').toLowerCase();
          if (['text', 'number', 'tel', 'email', 'password'].includes(nextType)) {
            nextEl.select();
          }
        }
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  return (
    <StoreProvider>
      <AppRoutes />
    </StoreProvider>
  );
}
