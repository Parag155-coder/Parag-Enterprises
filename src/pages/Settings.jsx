import React, { useState, useRef, useEffect } from 'react';
import { Save, Download, Upload, RotateCcw, Store, Printer, Shield, FileSpreadsheet } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Settings() {
  const { settings, setSettings, exportBackup, exportExcelBackup, restoreBackup, resetDemoData, showToast } =
    useStore();
  const [form, setForm] = useState({ ...settings });
  const fileInputRef = useRef(null);

  useEffect(() => {
    setForm({ ...settings });
  }, [settings]);

  const handleSave = (e) => {
    e.preventDefault();
    setSettings({
      ...form,
      defaultGstPercent: Number(form.defaultGstPercent) || 5,
      lowStockThreshold: Number(form.lowStockThreshold) || 15,
    });
    showToast('Store settings saved successfully!');
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        restoreBackup(parsed);
      } catch {
        showToast('Invalid JSON backup file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <Store className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-900">
                General Store Profile &amp; Configurable Details
              </h2>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              Save Settings
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Shop Name</label>
              <input
                type="text"
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Contact Number
              </label>
              <input
                type="text"
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Shop GSTIN (Configurable)
              </label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Trade / Shop Act License (Demo)
              </label>
              <input
                type="text"
                value={form.tradeLicense || ''}
                onChange={(e) => setForm({ ...form, tradeLicense: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Invoice Prefix
              </label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Shop Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Invoice Footer Note
              </label>
              <input
                type="text"
                value={form.invoiceFooter}
                onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <Printer className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Billing Mode, Stock Alerts &amp; Printer Settings
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Default Billing Mode
              </label>
              <select
                value={form.defaultBillingMode || 'GST'}
                onChange={(e) => setForm({ ...form, defaultBillingMode: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="GST">GST Tax Invoice</option>
                <option value="Normal">Normal Retail Bill</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Default GST (%)
              </label>
              <input
                type="number"
                value={form.defaultGstPercent}
                onChange={(e) => setForm({ ...form, defaultGstPercent: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Low Stock Threshold
              </label>
              <input
                type="number"
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Thermal Receipt Width
              </label>
              <select
                value={form.receiptWidth}
                onChange={(e) => setForm({ ...form, receiptWidth: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="80mm">80mm Standard</option>
                <option value="58mm">58mm Compact</option>
                <option value="A4">A4 Laser</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Gemini AI Vision API Key (Optional — for 99% Accurate Bill Photo/PDF Scanning)
              </label>
              <input
                type="password"
                value={form.geminiApiKey || ''}
                onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
                placeholder="Paste free API key from aistudio.google.com/apikey"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Get a free key at{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 underline"
                >
                  https://aistudio.google.com/apikey
                </a>{' '}
                — enables instant reading of tilted/WhatsApp bill photos &amp; PDFs.
              </p>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <Shield className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-slate-900">Store Data Backup &amp; Restore</h2>
        </div>
        <p className="text-xs text-slate-600">
          Download your complete store data in <strong>Excel (.xlsx)</strong> to view/print, or <strong>JSON</strong> for 1-click full restore.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportExcelBackup}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Download Excel Backup (.xlsx)
          </button>
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-teal-600" />
            Backup Data (JSON)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-blue-600" />
            Restore Data (JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleRestoreFile}
          />
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
