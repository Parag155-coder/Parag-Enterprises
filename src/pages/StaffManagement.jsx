import React, { useState } from 'react';
import { Plus, Shield, Trash2, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Modal } from '../components/Modal';

const ROLE_PERMISSIONS = {
  Admin: [
    'Full System Access',
    'POS Billing & Negative Stock Override',
    'Barcode Generator & Label Print',
    'Supplier FIFO & Reorder Management',
    'Reports & Store Settings',
  ],
  'Store Manager': [
    'POS Billing Counter',
    'Purchase Bill Scanner & Entry',
    'Inventory, Barcodes & Low Stock',
    'Supplier Profiles & Reorder Lists',
  ],
  'Billing Staff': ['POS Billing Counter', 'Print Customer Receipts', 'View Product Prices'],
};

export function StaffManagement() {
  const { staff, activeStaff, setActiveStaffId, addStaff, deleteStaff } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    role: 'Store Manager',
    status: 'Active',
  });

  const handleAddStaff = (e) => {
    e.preventDefault();
    addStaff(formData);
    setFormData({ name: '', username: '', role: 'Store Manager', status: 'Active' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Staff, Profile &amp; Role-Based Access (Demo)
          </h2>
          <p className="text-xs text-slate-500">
            Signed in as <strong>{activeStaff?.name}</strong> ({activeStaff?.role}). Switch users to test role permissions (e.g. Admin negative stock override in POS).
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Staff Member
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Staff Name</th>
                <th className="px-3 py-3.5">Username</th>
                <th className="px-3 py-3.5">Role</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5">Last Activity</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((s) => {
                const isActive = s.id === activeStaff?.id;
                return (
                  <tr key={s.id} className={isActive ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {s.name}
                      {isActive && (
                        <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                          Current
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-600">{s.username}</td>
                    <td className="px-3 py-3">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                        {s.role}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-700">
                        {s.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-500">{s.lastActivity}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!isActive && (
                          <button
                            onClick={() => setActiveStaffId(s.id)}
                            className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                          >
                            Switch User
                          </button>
                        )}
                        <button
                          onClick={() => deleteStaff(s.id)}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Object.entries(ROLE_PERMISSIONS).map(([role, perms]) => (
          <div
            key={role}
            className={`rounded-2xl border p-5 bg-white shadow-sm ${
              activeStaff?.role === role ? 'border-teal-400 ring-2 ring-teal-100' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2 mb-3">
              <Shield className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold text-slate-900">{role} Permissions</h3>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {perms.map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Staff Member" maxWidth="max-w-md">
        <form onSubmit={handleAddStaff} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Staff Name *</label>
            <input
              required
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Username *</label>
            <input
              required
              type="text"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="Admin">Admin</option>
              <option value="Store Manager">Store Manager</option>
              <option value="Billing Staff">Billing Staff</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Add Staff
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
