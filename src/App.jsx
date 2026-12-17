import React from 'react';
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
  return (
    <StoreProvider>
      <AppRoutes />
    </StoreProvider>
  );
}
