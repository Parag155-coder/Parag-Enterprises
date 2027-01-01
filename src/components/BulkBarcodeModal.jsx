import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Search, CheckSquare, Square } from 'lucide-react';
import { Modal } from './Modal';
import { BarcodeSVG, ThermalQrSticker } from './BarcodeLabelModal';
import { formatCurrency } from '../utils/formatters';

export function BulkBarcodeModal({
  isOpen,
  onClose,
  products,
  settings,
  initialSelectedIds = null,
  initialQtyMap = null,
  title = 'Bulk Barcode & Label Printer',
  subtitle = 'Select multiple products, set label quantity for each product, and print all barcodes together',
}) {
  const [search, setSearch] = useState('');
  const [qtyMap, setQtyMap] = useState({});
  const [selectedIds, setSelectedIds] = useState({});
  const [showPrice, setShowPrice] = useState(true);
  const [priceField, setPriceField] = useState('mrp');
  const [uniquePerUnit, setUniquePerUnit] = useState(false);
  const [labelFormat, setLabelFormat] = useState('tsc-qr-1.5x0.98');

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    if (initialSelectedIds) setSelectedIds(initialSelectedIds);
    if (initialQtyMap) setQtyMap(initialQtyMap);
  }, [isOpen, initialSelectedIds, initialQtyMap]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products || []).filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const getProductQty = (p) => {
    if (qtyMap[p.id] !== undefined) return Math.max(0, Number(qtyMap[p.id]) || 0);
    return Math.max(1, Number(p.quantity) || 1);
  };

  const isSelected = (p) => Boolean(selectedIds[p.id]);

  const toggleSelect = (p) => {
    setSelectedIds((prev) => ({ ...prev, [p.id]: !prev[p.id] }));
  };

  const handleSelectAllFiltered = () => {
    const allChecked =
      filteredProducts.length > 0 && filteredProducts.every((p) => Boolean(selectedIds[p.id]));
    const next = { ...selectedIds };
    filteredProducts.forEach((p) => {
      next[p.id] = !allChecked;
    });
    setSelectedIds(next);
  };

  const handleSetQtyToStock = () => {
    const nextQty = { ...qtyMap };
    const nextSel = { ...selectedIds };
    filteredProducts.forEach((p) => {
      const stk = Math.max(0, Number(p.quantity) || 0);
      nextQty[p.id] = stk;
      if (stk > 0) nextSel[p.id] = true;
    });
    setQtyMap(nextQty);
    setSelectedIds(nextSel);
  };

  const handleSetAllOne = () => {
    const nextQty = { ...qtyMap };
    const nextSel = { ...selectedIds };
    filteredProducts.forEach((p) => {
      nextQty[p.id] = 1;
      nextSel[p.id] = true;
    });
    setQtyMap(nextQty);
    setSelectedIds(nextSel);
  };

  const handleClearAll = () => {
    setSelectedIds({});
  };

  const expandedLabels = useMemo(() => {
    if (!isOpen) return [];
    const list = [];
    for (const p of products || []) {
      if (!selectedIds[p.id]) continue;
      const qty = Math.min(500, getProductQty(p));
      for (let i = 0; i < qty; i++) {
        const barcodeVal = uniquePerUnit
          ? `${p.barcode}-${String(i + 1).padStart(2, '0')}`
          : p.barcode;
        list.push({
          key: `${p.id}-${i}`,
          product: p,
          barcodeVal,
        });
        if (list.length >= 1000) return list;
      }
    }
    return list;
  }, [isOpen, products, selectedIds, qtyMap, uniquePerUnit]);

  if (!isOpen) return null;

  const selectedCount = (products || []).filter((p) => selectedIds[p.id]).length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs no-print">
          <div className="space-y-2">
            <label className="block font-semibold text-slate-700">Label / Printer Size</label>
            <select
              value={labelFormat}
              onChange={(e) => setLabelFormat(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
            >
              <option value="tsc-qr-1.5x0.98">TSC TE244 QR Sticker (1.50" × 0.98")</option>
              <option value="tsc-1.5x0.98">TSC TE244 Barcode (1.50" × 0.98")</option>
              <option value="a4-3col">A4 Sheet (3 Columns)</option>
            </select>
            <label className="inline-flex items-center gap-2 font-semibold text-teal-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={uniquePerUnit}
                onChange={(e) => setUniquePerUnit(e.target.checked)}
                className="rounded text-teal-600"
              />
              Unique Barcode per Piece (-01, -02...)
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPrice}
                  onChange={(e) => setShowPrice(e.target.checked)}
                  className="rounded text-teal-600"
                />
                Show Price on Label
              </label>
              {showPrice && (
                <select
                  value={priceField}
                  onChange={(e) => setPriceField(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold"
                >
                  <option value="mrp">Show MRP</option>
                  <option value="sellingPrice">Show Selling Price</option>
                </select>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleSetQtyToStock}
                className="rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                Select &amp; Match Stock Qty
              </button>
              <button
                type="button"
                onClick={handleSetAllOne}
                className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                Select All (Qty = 1)
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative no-print">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products to add to print queue..."
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
          />
        </div>

        {/* Product Selection & Per-Product Quantity Table */}
        <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-xl border border-slate-200 no-print">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-3 py-2.5 w-10 text-center">
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-teal-700 cursor-pointer"
                    title="Toggle all filtered products"
                  >
                    {filteredProducts.length > 0 &&
                    filteredProducts.every((p) => isSelected(p)) ? (
                      <CheckSquare className="h-4 w-4" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="px-3 py-2.5">Product</th>
                <th className="px-3 py-2.5">Barcode</th>
                <th className="px-3 py-2.5 text-center">Stock</th>
                <th className="px-3 py-2.5 text-right">MRP</th>
                <th className="px-3 py-2.5 text-center w-28">Label Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-slate-400">
                    No products found.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const checked = isSelected(p);
                  const q = getProductQty(p);
                  return (
                    <tr
                      key={p.id}
                      className={checked ? 'bg-teal-50/40' : 'hover:bg-slate-50/60'}
                    >
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(p)}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 cursor-pointer"
                        />
                      </td>
                      <td
                        className="px-3 py-2 font-bold text-slate-900 cursor-pointer"
                        onClick={() => toggleSelect(p)}
                      >
                        {p.name}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">{p.barcode}</td>
                      <td className="px-3 py-2 text-center font-semibold text-slate-700">
                        {p.quantity} {p.unit}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatCurrency(p.mrp)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          max="500"
                          value={q}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQtyMap((prev) => ({ ...prev, [p.id]: val }));
                            if (Number(val) > 0 && !checked) {
                              setSelectedIds((prev) => ({ ...prev, [p.id]: true }));
                            }
                          }}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold focus:border-teal-500 focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 no-print">
          <div className="text-xs text-slate-600">
            Selected: <strong>{selectedCount}</strong> product(s) • Total Labels to Print:{' '}
            <strong className="text-teal-700">{expandedLabels.length}</strong>
            {expandedLabels.length >= 1000 && ' (Max 1000 per batch)'}
          </div>
          <button
            type="button"
            disabled={expandedLabels.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-45 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print All {expandedLabels.length} Labels
          </button>
        </div>
      </div>

      {/* Print Portal */}
      {typeof document !== 'undefined' &&
        expandedLabels.length > 0 &&
        createPortal(
          <div id="print-portal">
            {labelFormat === 'tsc-qr-1.5x0.98' ? (
              <>
                <style>{`@media print { @page { size: 1.5in 0.98in; margin: 0; } }`}</style>
                <div className="bg-white">
                  {expandedLabels.map((entry, idx) => (
                    <div
                      key={entry.key}
                      style={{
                        pageBreakAfter: idx < expandedLabels.length - 1 ? 'always' : 'auto',
                        breakAfter: idx < expandedLabels.length - 1 ? 'page' : 'auto',
                      }}
                    >
                      <ThermalQrSticker
                        product={entry.product}
                        barcodeVal={entry.barcodeVal}
                        settings={settings}
                        showPrice={showPrice}
                        priceField={priceField}
                        forPrint
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : labelFormat === 'tsc-1.5x0.98' ? (
              <>
                <style>{`@media print { @page { size: 1.5in 0.98in; margin: 0; } }`}</style>
                <div className="bg-white">
                  {expandedLabels.map((entry, idx) => (
                    <div
                      key={entry.key}
                      style={{
                        width: '1.46in',
                        height: '0.94in',
                        margin: '0 auto',
                        padding: '0.02in 0.04in',
                        boxSizing: 'border-box',
                        pageBreakAfter: idx < expandedLabels.length - 1 ? 'always' : 'auto',
                        breakAfter: idx < expandedLabels.length - 1 ? 'page' : 'auto',
                      }}
                      className="flex flex-col items-center justify-between bg-white text-center overflow-hidden"
                    >
                      <div className="w-full leading-tight">
                        <div className="text-[9.5px] font-black uppercase tracking-wide text-black truncate">
                          {settings?.shopName || 'PARAG ENTERPRISES'}
                        </div>
                        <div className="text-[11px] font-extrabold text-black truncate">
                          {entry.product.name}
                        </div>
                      </div>
                      <div className="w-full flex items-center justify-center overflow-hidden">
                        <BarcodeSVG
                          value={entry.barcodeVal}
                          height={22}
                          width={1.35}
                          fontSize={10.5}
                          margin={0}
                          fullWidth
                        />
                      </div>
                      {showPrice && (
                        <div className="w-full flex items-center justify-between px-0.5 text-[10.5px] font-black text-black leading-none">
                          <span>{entry.product.sku ? entry.product.sku : ''}</span>
                          <span>
                            {priceField === 'mrp' ? 'MRP ' : 'Rate '}
                            {formatCurrency(
                              priceField === 'mrp'
                                ? entry.product.mrp
                                : entry.product.sellingPrice
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-3 gap-3 p-2 bg-white">
                {expandedLabels.map((entry) => (
                  <div
                    key={entry.key}
                    className="rounded-lg border border-slate-300 bg-white p-2.5 text-center break-inside-avoid"
                  >
                    <div className="text-[9px] font-bold uppercase text-slate-500 truncate">
                      {settings?.shopName || 'PARAG ENTERPRISES'}
                    </div>
                    <div className="text-[11px] font-bold text-slate-900 truncate">
                      {entry.product.name}
                    </div>
                    <div className="my-1">
                      <BarcodeSVG value={entry.barcodeVal} height={34} width={1.3} fontSize={10} />
                    </div>
                    {showPrice && (
                      <div className="text-[11px] font-extrabold text-slate-900">
                        {priceField === 'mrp' ? 'MRP ' : 'Rate '}
                        {formatCurrency(
                          priceField === 'mrp'
                            ? entry.product.mrp
                            : entry.product.sellingPrice
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
    </Modal>
  );
}
