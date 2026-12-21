import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import JsBarcode from 'jsbarcode';
import { Printer, Download, Info } from 'lucide-react';
import { Modal } from './Modal';
import { formatCurrency } from '../utils/formatters';
import { generateQrMatrix } from '../utils/qrSvg';

export function QrSVG({ value, size = 56 }) {
  const matrix = useMemo(() => generateQrMatrix(value || ' '), [value]);
  const n = matrix.length;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${n} ${n}`}
      shapeRendering="crispEdges"
      style={{ display: 'block', background: '#ffffff' }}
    >
      <rect x="0" y="0" width={n} height={n} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((cell, c) =>
          cell ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#000000" /> : null
        )
      )}
    </svg>
  );
}

export function ThermalQrSticker({ product, barcodeVal, settings, showPrice, priceField, forPrint = false }) {
  const shopName = (settings?.shopName || 'PARAG ENTERPRISES').toUpperCase();
  const priceNum = Number(priceField === 'mrp' ? product.mrp : product.sellingPrice).toFixed(2);
  const priceLabel = priceField === 'mrp' ? `MRP ${priceNum}` : `RATE ${priceNum}`;

  return (
    <div
      style={{
        width: forPrint ? '1.46in' : '240px',
        height: forPrint ? '0.94in' : '155px',
        margin: '0 auto',
        padding: forPrint ? '0.03in 0.05in' : '8px 10px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#000000',
        fontFamily: "'Courier New', Consolas, monospace",
        fontWeight: 700,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        border: forPrint ? 'none' : '1px solid #cbd5e1',
        borderRadius: forPrint ? '0' : '8px',
      }}
    >
      {/* Top: Product Name */}
      <div
        style={{
          fontSize: forPrint ? '9.5px' : '13px',
          fontWeight: 800,
          lineHeight: 1.1,
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          textAlign: 'left',
          color: '#000000',
        }}
      >
        {product.name}
      </div>

      {/* Middle: Left QR + Right Info */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: forPrint ? '0.06in' : '10px',
          flex: 1,
          minHeight: 0,
        }}
      >
        <div style={{ flexShrink: 0 }}>
          <QrSVG value={barcodeVal} size={forPrint ? 54 : 84} />
        </div>
        <div
          style={{
            flex: 1,
            minWidth: 0,
            textAlign: 'left',
            fontSize: forPrint ? '8.5px' : '11.5px',
            fontWeight: 800,
            lineHeight: 1.25,
            color: '#000000',
          }}
        >
          {(product.batchNumber || product.sku) && (
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {product.batchNumber || product.sku}
            </div>
          )}
          {product.expiryDate && (
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {product.expiryDate}
            </div>
          )}
          {showPrice && (
            <div style={{ fontSize: forPrint ? '9.5px' : '12.5px', fontWeight: 900 }}>
              {priceLabel}
            </div>
          )}
          <div
            style={{
              fontSize: forPrint ? '8.5px' : '11.5px',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {barcodeVal}
          </div>
        </div>
      </div>

      {/* Bottom: Shop Name */}
      <div
        style={{
          fontSize: forPrint ? '8.5px' : '11px',
          fontWeight: 800,
          lineHeight: 1.05,
          textTransform: 'uppercase',
          letterSpacing: '0.03em',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          textAlign: 'left',
          color: '#000000',
        }}
      >
        {shopName}
      </div>
    </div>
  );
}

export function BarcodeSVG({
  value,
  height = 44,
  width = 1.6,
  fontSize = 12,
  margin = 4,
  fullWidth = false,
}) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, String(value), {
        format: 'CODE128',
        lineColor: '#000000',
        width,
        height,
        displayValue: true,
        fontSize,
        margin,
        background: '#ffffff',
      });
    } catch {
      // Fallback if invalid chars
    }
  }, [value, height, width, fontSize, margin]);

  return (
    <svg
      ref={svgRef}
      className={fullWidth ? 'w-full h-auto mx-auto block' : 'max-w-full h-auto mx-auto'}
    />
  );
}

export function BarcodeLabelModal({ isOpen, onClose, product, settings }) {
  const [labelCount, setLabelCount] = useState(1);
  const [showPrice, setShowPrice] = useState(true);
  const [priceField, setPriceField] = useState('mrp'); // mrp | sellingPrice
  const [uniquePerUnit, setUniquePerUnit] = useState(false);
  const [labelFormat, setLabelFormat] = useState('tsc-qr-1.5x0.98'); // tsc-qr-1.5x0.98 | tsc-1.5x0.98 | a4-3col

  useEffect(() => {
    if (product) {
      setLabelCount(Math.max(1, Number(product.quantity) || 1));
    }
  }, [product]);

  if (!product) return null;

  const getLabelBarcode = (idx) => {
    if (!uniquePerUnit) return product.barcode;
    const suffix = String(idx + 1).padStart(2, '0');
    return `${product.barcode}-${suffix}`;
  };

  const handleDownloadSVG = () => {
    const svgEl = document.getElementById('single-barcode-preview')?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barcode-${product.barcode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const count = Math.min(2000, Math.max(1, Number(labelCount) || 1));
  const previewCount = Math.min(count, 24);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Code 128 Barcode & Label Printer"
      subtitle={`${product.name} • Barcode: ${product.barcode}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Internal Barcode Disclaimer */}
        <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800 no-print">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
          <span>
            <strong>Code 128 Format:</strong> Code 128 is an industry-standard barcode format (you can generate unlimited barcodes like PE100001, PE100002, ..., PE101000+ for <strong>{settings?.shopName || 'PARAG ENTERPRISES'}</strong>).
          </span>
        </div>

        {/* Single Preview & Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center no-print">
          <div
            id="single-barcode-preview"
            className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs"
          >
            {labelFormat === 'tsc-qr-1.5x0.98' ? (
              <ThermalQrSticker
                product={product}
                barcodeVal={product.barcode}
                settings={settings}
                showPrice={showPrice}
                priceField={priceField}
              />
            ) : (
              <>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {settings?.shopName || 'PARAG ENTERPRISES'}
                </div>
                <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                  {product.name}
                </div>
                <div className="my-2">
                  <BarcodeSVG value={product.barcode} height={48} width={1.8} fontSize={13} />
                </div>
                {showPrice && (
                  <div className="text-xs font-extrabold text-slate-800">
                    {priceField === 'mrp' ? 'MRP: ' : 'Price: '}
                    {formatCurrency(priceField === 'mrp' ? product.mrp : product.sellingPrice)}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Number of Labels to Print (1–2,000)
              </label>
              <input
                type="number"
                min="1"
                max="2000"
                value={labelCount}
                onChange={(e) => setLabelCount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600">
                Label / Printer Size
              </label>
              <select
                value={labelFormat}
                onChange={(e) => setLabelFormat(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                <option value="tsc-qr-1.5x0.98">TSC TE244 QR Sticker (1.50" × 0.98")</option>
                <option value="tsc-1.5x0.98">TSC TE244 Barcode (1.50" × 0.98")</option>
                <option value="a4-3col">A4 Sheet (3 Columns)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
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
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                >
                  <option value="mrp">Show MRP</option>
                  <option value="sellingPrice">Show Selling Price</option>
                </select>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-3 py-2 rounded-xl cursor-pointer w-full">
              <input
                type="checkbox"
                checked={uniquePerUnit}
                onChange={(e) => setUniquePerUnit(e.target.checked)}
                className="rounded text-teal-600"
              />
              Unique Barcode per Piece (e.g. {product.barcode}-01, -02...)
            </label>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print {count} Label{count > 1 ? 's' : ''}
              </button>
              <button
                type="button"
                onClick={handleDownloadSVG}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download SVG
              </button>
            </div>
          </div>
        </div>

        {/* Printable Label Sheet (only needed when printing multiple labels) */}
        {count > 1 && (
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2 no-print">
              Print Sheet Preview ({count > 24 ? `showing 24 of ${count}` : count} labels)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-72 overflow-y-auto p-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/50">
              {Array.from({ length: previewCount }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-300 bg-white p-2.5 text-center break-inside-avoid"
                >
                  <div className="text-[9px] font-bold uppercase text-slate-500 truncate">
                    {settings?.shopName || 'PARAG ENTERPRISES'}
                  </div>
                  <div className="text-[11px] font-bold text-slate-900 truncate">
                    {product.name}
                  </div>
                  <div className="my-1">
                    <BarcodeSVG value={getLabelBarcode(idx)} height={34} width={1.3} fontSize={10} />
                  </div>
                  {showPrice && (
                    <div className="text-[11px] font-extrabold text-slate-900">
                      {priceField === 'mrp' ? 'MRP ' : 'Rate '}
                      {formatCurrency(priceField === 'mrp' ? product.mrp : product.sellingPrice)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="print-portal">
            {labelFormat === 'tsc-qr-1.5x0.98' ? (
              <>
                <style>{`@media print { @page { size: 1.5in 0.98in; margin: 0; } }`}</style>
                <div className="bg-white">
                  {Array.from({ length: count }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        pageBreakAfter: idx < count - 1 ? 'always' : 'auto',
                        breakAfter: idx < count - 1 ? 'page' : 'auto',
                      }}
                    >
                      <ThermalQrSticker
                        product={product}
                        barcodeVal={getLabelBarcode(idx)}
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
                  {Array.from({ length: count }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        width: '1.46in',
                        height: '0.94in',
                        margin: '0 auto',
                        padding: '0.02in 0.04in',
                        boxSizing: 'border-box',
                        pageBreakAfter: idx < count - 1 ? 'always' : 'auto',
                        breakAfter: idx < count - 1 ? 'page' : 'auto',
                      }}
                      className="flex flex-col items-center justify-between bg-white text-center overflow-hidden"
                    >
                      <div className="w-full leading-tight">
                        <div className="text-[9.5px] font-black uppercase tracking-wide text-black truncate">
                          {settings?.shopName || 'PARAG ENTERPRISES'}
                        </div>
                        <div className="text-[11px] font-extrabold text-black truncate">
                          {product.name}
                        </div>
                      </div>
                      <div className="w-full flex items-center justify-center overflow-hidden">
                        <BarcodeSVG
                          value={getLabelBarcode(idx)}
                          height={22}
                          width={1.35}
                          fontSize={10.5}
                          margin={0}
                          fullWidth
                        />
                      </div>
                      {showPrice && (
                        <div className="w-full flex items-center justify-between px-0.5 text-[10.5px] font-black text-black leading-none">
                          <span>{product.sku ? product.sku : ''}</span>
                          <span>
                            {priceField === 'mrp' ? 'MRP ' : 'Rate '}
                            {formatCurrency(priceField === 'mrp' ? product.mrp : product.sellingPrice)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-3 gap-3 p-2 bg-white">
                {Array.from({ length: count }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-300 bg-white p-2.5 text-center break-inside-avoid"
                  >
                    <div className="text-[9px] font-bold uppercase text-slate-500 truncate">
                      {settings?.shopName || 'PARAG ENTERPRISES'}
                    </div>
                    <div className="text-[11px] font-bold text-slate-900 truncate">
                      {product.name}
                    </div>
                    <div className="my-1">
                      <BarcodeSVG value={getLabelBarcode(idx)} height={34} width={1.3} fontSize={10} />
                    </div>
                    {showPrice && (
                      <div className="text-[11px] font-extrabold text-slate-900">
                        {priceField === 'mrp' ? 'MRP ' : 'Rate '}
                        {formatCurrency(priceField === 'mrp' ? product.mrp : product.sellingPrice)}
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
