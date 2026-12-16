import React, { useState, useRef, useMemo } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  History,
  ShieldCheck,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useStore } from '../context/StoreContext';
import {
  parseSpreadsheetFile,
  validateImportRows,
} from '../utils/barcodeHelpers';
import { formatDateTime } from '../utils/formatters';

export function ImportProducts() {
  const {
    products,
    barcodeMappings,
    importHistory,
    importProductsBatch,
    exportBackup,
    showToast,
  } = useStore();

  const fileInputRef = useRef(null);
  const [filename, setFilename] = useState('');
  const [rawRows, setRawRows] = useState([]);
  const [overwriteExisting, setOverwriteExisting] = useState(false);

  const validatedRows = useMemo(
    () => validateImportRows(rawRows, products, barcodeMappings),
    [rawRows, products, barcodeMappings]
  );

  const stats = useMemo(() => {
    let validNew = 0;
    let existing = 0;
    let invalid = 0;
    validatedRows.forEach((r) => {
      if (r.status === 'invalid') invalid++;
      else if (r.status === 'existing') existing++;
      else validNew++;
    });
    return { total: validatedRows.length, validNew, existing, invalid };
  }, [validatedRows]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.length === 0) {
        showToast('No product rows found in the uploaded file.', 'error');
        return;
      }
      setFilename(file.name);
      setRawRows(parsed);
      showToast(`Loaded ${parsed.length} rows from "${file.name}". Review preview below.`);
    } catch {
      showToast('Failed to read Excel/CSV file. Please check the file format.', 'error');
    }
    e.target.value = '';
  };

  const handleRowEdit = (rowIndex, field, value) => {
    setRawRows((prev) =>
      prev.map((r, idx) => (idx === rowIndex ? { ...r, [field]: value } : r))
    );
  };

  const handleRemoveRow = (rowIndex) => {
    setRawRows((prev) => prev.filter((_, idx) => idx !== rowIndex));
  };

  const handleDownloadTemplate = () => {
    const headers = [
      'Product ID',
      'Barcode Number',
      'Product Name',
      'Category',
      'MRP',
      'Selling Price',
      'Purchase Price',
      'GST Rate',
      'Opening Stock',
      'Unit',
      'Supplier',
    ];
    const sampleRows = [
      [
        'PE-101',
        'PE100001',
        'Example Store Barcode Item',
        'Groceries',
        '155',
        '142',
        '120',
        '5',
        '25',
        'pcs',
        'ABC Wholesale',
      ],
      [
        'MFG-202',
        '8901317500011',
        'Example Manufacturer Barcode Item',
        'Beverages',
        '99',
        '92',
        '72',
        '18',
        '15',
        'bottle',
        'XYZ Traders',
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
    // Force Barcode Number column (col B) as text format '@'
    ['B2', 'B3'].forEach((cell) => {
      if (ws[cell]) ws[cell].z = '@';
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Products');
    XLSX.writeFile(wb, 'parag-enterprises-import-template.xlsx');
    showToast('Excel template downloaded (Barcode column formatted as Text).');
  };

  const handleConfirmImport = () => {
    const res = importProductsBatch({
      rows: validatedRows,
      filename: filename || 'manual-import.xlsx',
      overwriteExisting,
    });
    if (res) {
      setRawRows([]);
      setFilename('');
      setOverwriteExisting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-50 via-blue-50 to-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-blue-700 text-white shadow-md">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Import Products (Excel / CSV)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Preserves manufacturer &amp; store barcodes (including leading zeros) as exact text, detects duplicates, validates fields, creates an automatic backup, and logs import history.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-blue-600" />
            Backup DB First
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-teal-600" />
            Download Excel Template
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Upload Excel / CSV
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Preview Section */}
      {validatedRows.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Import Preview â€” {filename}
              </h3>
              <p className="text-xs text-slate-500">
                Edit any invalid or duplicate cells directly below before confirming import.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                New: {stats.validNew}
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                Existing: {stats.existing}
              </span>
              <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">
                Invalid / Duplicate: {stats.invalid}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[420px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="p-2.5">Row</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 min-w-[140px]">Barcode (Text)</th>
                  <th className="p-2.5 min-w-[180px]">Product Name</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5 w-20">MRP</th>
                  <th className="p-2.5 w-20">Selling</th>
                  <th className="p-2.5 w-20">Pur.</th>
                  <th className="p-2.5 w-16">GST%</th>
                  <th className="p-2.5 w-20">Stock</th>
                  <th className="p-2.5">Supplier</th>
                  <th className="p-2.5 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validatedRows.map((row, idx) => (
                  <tr
                    key={idx}
                    className={
                      row.status === 'invalid'
                        ? 'bg-red-50/60'
                        : row.status === 'existing'
                        ? 'bg-amber-50/50'
                        : 'hover:bg-slate-50/60'
                    }
                  >
                    <td className="p-2 text-slate-500 font-mono">{row.rowNumber}</td>
                    <td className="p-2">
                      {row.status === 'invalid' ? (
                        <div className="inline-flex items-center gap-1 text-red-700 font-bold" title={row.errors.join(', ')}>
                          <XCircle className="h-4 w-4 shrink-0" />
                          <span className="truncate max-w-[130px]">{row.errors[0]}</span>
                        </div>
                      ) : row.status === 'existing' ? (
                        <div className="inline-flex items-center gap-1 text-amber-700 font-bold">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>Existing</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{row.barcodeType}</span>
                        </div>
                      )}
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.barcode}
                        onChange={(e) => handleRowEdit(idx, 'barcode', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono font-bold"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => handleRowEdit(idx, 'name', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.category}
                        onChange={(e) => handleRowEdit(idx, 'category', e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={row.mrp}
                        onChange={(e) => handleRowEdit(idx, 'mrp', e.target.value)}
                        className="w-16 rounded-lg border border-slate-200 bg-white px-1.5 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={row.sellingPrice}
                        onChange={(e) => handleRowEdit(idx, 'sellingPrice', e.target.value)}
                        className="w-16 rounded-lg border border-slate-200 bg-white px-1.5 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={row.purchasePrice}
                        onChange={(e) => handleRowEdit(idx, 'purchasePrice', e.target.value)}
                        className="w-16 rounded-lg border border-slate-200 bg-white px-1.5 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={row.gst}
                        onChange={(e) => handleRowEdit(idx, 'gst', e.target.value)}
                        className="w-14 rounded-lg border border-slate-200 bg-white px-1.5 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={row.quantity}
                        onChange={(e) => handleRowEdit(idx, 'quantity', e.target.value)}
                        className="w-16 rounded-lg border border-slate-200 bg-white px-1.5 py-1"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.supplier}
                        onChange={(e) => handleRowEdit(idx, 'supplier', e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1"
                      />
                    </td>
                    <td className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        className="text-red-500 hover:bg-red-100 p-1 rounded cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                className="rounded text-amber-600"
              />
              <ShieldCheck className="h-4 w-4" />
              Confirm overwrite of existing products on matching Barcode / ID (if unchecked, existing rows are skipped safely)
            </label>

            <button
              type="button"
              disabled={stats.validNew + (overwriteExisting ? stats.existing : 0) === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-45 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm &amp; Import Valid Rows
            </button>
          </div>
        </div>
      )}

      {/* Import History */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <History className="h-4 w-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">Import History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">File Name</th>
                <th className="px-3 py-3">Date &amp; Time</th>
                <th className="px-3 py-3 text-center">Total</th>
                <th className="px-3 py-3 text-center">Added</th>
                <th className="px-3 py-3 text-center">Updated</th>
                <th className="px-3 py-3 text-center">Skipped</th>
                <th className="px-4 py-3">Imported By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {importHistory.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{h.filename}</td>
                  <td className="px-3 py-3 text-slate-600">{formatDateTime(h.createdAt)}</td>
                  <td className="px-3 py-3 text-center">{h.totalRows}</td>
                  <td className="px-3 py-3 text-center font-bold text-emerald-700">
                    {h.insertedCount}
                  </td>
                  <td className="px-3 py-3 text-center font-bold text-blue-700">
                    {h.updatedCount}
                  </td>
                  <td className="px-3 py-3 text-center text-slate-500">{h.skippedCount}</td>
                  <td className="px-4 py-3 text-slate-600">{h.performedBy}</td>
                </tr>
              ))}
              {importHistory.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No product imports recorded yet.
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
