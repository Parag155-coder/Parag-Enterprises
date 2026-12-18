import React from 'react';
import { createPortal } from 'react-dom';
import { formatCurrency, formatDateTime } from '../utils/formatters';

function padRight(str, len) {
  const s = String(str ?? '');
  return s.length >= len ? s.slice(0, len) : s + ' '.repeat(len - s.length);
}

function padLeft(str, len) {
  const s = String(str ?? '');
  return s.length >= len ? s.slice(0, len) : ' '.repeat(len - s.length) + s;
}

function centerText(str, width) {
  const s = String(str ?? '').trim();
  if (s.length >= width) return s.slice(0, width);
  const left = Math.floor((width - s.length) / 2);
  return ' '.repeat(left) + s;
}

function wrapTextLines(str, width) {
  const words = String(str ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= width) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildThermalAsciiReceipt(sale, settings, is58mm) {
  const W = is58mm ? 32 : 42;
  const line = '-'.repeat(W);
  const isGstBill = sale.billingMode !== 'Normal';
  const out = [];

  out.push(centerText(isGstBill ? 'TAX INVOICE' : 'RETAIL BILL / ESTIMATE', W));
  out.push(centerText((settings.shopName || 'PARAG ENTERPRISES').toUpperCase(), W));
  wrapTextLines(settings.address, W).forEach((l) => out.push(centerText(l, W)));
  if (settings.contact) out.push(centerText(`Ph: ${settings.contact}`, W));
  if (isGstBill && settings.gstin) out.push(centerText(`GSTIN: ${settings.gstin}`, W));
  out.push(line);

  const row = (l, r) => {
    const left = String(l);
    const right = String(r);
    const gap = Math.max(1, W - left.length - right.length);
    return left + ' '.repeat(gap) + right;
  };

  out.push(row('Invoice No:', sale.invoiceNumber));
  out.push(row('Date:', formatDateTime(sale.date)));
  out.push(row('Customer:', sale.customerName || 'Walk-in Customer'));
  if (sale.customerMobile) out.push(row('Mobile:', sale.customerMobile));
  out.push(row('Mode / Pay:', `${sale.billingMode || 'GST'} | ${sale.paymentMethod}`));
  out.push(line);

  if (is58mm) {
    // 32 cols: Item(14) Qty(4) Rate(6) Amt(8)
    out.push(padRight('Item', 14) + padLeft('Qty', 4) + padLeft('Rate', 6) + padLeft('Amt', 8));
    out.push(line);
    sale.items.forEach((item) => {
      const name = String(item.name || '');
      out.push(
        padRight(name, 14) +
          padLeft(item.quantity, 4) +
          padLeft(Number(item.unitPrice).toFixed(0), 6) +
          padLeft(Number(item.total).toFixed(2), 8)
      );
      if (name.length > 14) out.push(' ' + name.slice(14, 31));
      out.push(` MRP ${Number(item.mrp).toFixed(0)}${isGstBill ? ` | GST ${item.gst}%` : ''}`);
    });
  } else {
    // 42 cols: Item(20) Qty(5) Rate(7) Amt(10)
    out.push(padRight('Item', 20) + padLeft('Qty', 5) + padLeft('Rate', 7) + padLeft('Amt', 10));
    out.push(line);
    sale.items.forEach((item) => {
      const name = String(item.name || '');
      out.push(
        padRight(name, 20) +
          padLeft(item.quantity, 5) +
          padLeft(Number(item.unitPrice).toFixed(0), 7) +
          padLeft(Number(item.total).toFixed(2), 10)
      );
      if (name.length > 20) out.push(' ' + name.slice(20, 41));
      out.push(` MRP ${Number(item.mrp).toFixed(0)}${isGstBill ? ` | GST ${item.gst}%` : ''}`);
    });
  }

  out.push(line);
  out.push(row('Subtotal', formatReceiptMoney(sale.subtotal)));
  out.push(row('Discount', `- ${formatReceiptMoney(sale.discountAmount)}`));
  if (isGstBill) out.push(row('Incl. GST', formatReceiptMoney(sale.gstAmount)));
  out.push(line);
  out.push(row('GRAND TOTAL', formatReceiptMoney(sale.grandTotal)));
  out.push(line);

  if (settings.invoiceFooter) {
    wrapTextLines(settings.invoiceFooter, W).forEach((l) => out.push(centerText(l, W)));
  }
  out.push(centerText('*** Thank You! Visit Again ***', W));
  out.push('');
  out.push('');
  return out.join('\n');
}

function formatReceiptMoney(val) {
  return `Rs.${Number(val || 0).toFixed(2)}`;
}

function ReceiptContent({ sale, settings, receiptFormat, forPrint = false }) {
  const isGstBill = sale.billingMode !== 'Normal';
  const isA4 = receiptFormat === 'A4';
  const is58mm = receiptFormat === '58mm';

  if (isA4) {
    return (
      <div
        className={`mx-auto w-full bg-white font-sans text-xs text-slate-900 ${
          forPrint
            ? 'p-4'
            : 'max-w-[780px] rounded-xl border border-slate-200 p-8 shadow-sm'
        }`}
      >
        <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-teal-700">
              {isGstBill ? 'TAX INVOICE (A4)' : 'RETAIL BILL / ESTIMATE (A4)'}
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 mt-0.5">
              {settings.shopName}
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-md">{settings.address}</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Phone: {settings.contact} • Email: {settings.email}
            </p>
            {isGstBill && settings.gstin && (
              <p className="text-xs font-semibold text-slate-700 mt-0.5">
                GSTIN: {settings.gstin}
              </p>
            )}
          </div>
          <div className="text-right space-y-1">
            <div className="text-sm font-extrabold font-mono text-slate-900">
              {sale.invoiceNumber}
            </div>
            <div className="text-xs text-slate-600">{formatDateTime(sale.date)}</div>
            <div className="text-xs font-semibold text-slate-800 pt-1">
              Customer: {sale.customerName}
            </div>
            {sale.customerMobile && (
              <div className="text-xs text-slate-600">Mobile: {sale.customerMobile}</div>
            )}
            <div className="text-xs text-slate-600">
              Payment: <span className="font-bold">{sale.paymentMethod}</span>
            </div>
          </div>
        </div>

        <table className="w-full text-left mt-5 border border-slate-200">
          <thead className="bg-slate-100 text-[11px] uppercase font-bold text-slate-700 border-b border-slate-200">
            <tr>
              <th className="p-2.5">#</th>
              <th className="p-2.5">Product Description</th>
              <th className="p-2.5 text-center">Qty</th>
              <th className="p-2.5 text-right">MRP</th>
              <th className="p-2.5 text-right">Rate</th>
              {isGstBill && <th className="p-2.5 text-center">GST</th>}
              <th className="p-2.5 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sale.items.map((item, idx) => (
              <tr key={idx}>
                <td className="p-2.5 text-slate-500">{idx + 1}</td>
                <td className="p-2.5">
                  <div className="font-bold text-slate-900">{item.name}</div>
                  {item.hsnCode && (
                    <div className="text-[10px] text-slate-500">HSN: {item.hsnCode}</div>
                  )}
                </td>
                <td className="p-2.5 text-center font-semibold">
                  {item.quantity} {item.unit || ''}
                </td>
                <td className="p-2.5 text-right text-slate-500">
                  {formatCurrency(item.mrp)}
                </td>
                <td className="p-2.5 text-right">{formatCurrency(item.unitPrice)}</td>
                {isGstBill && <td className="p-2.5 text-center">{item.gst}%</td>}
                <td className="p-2.5 text-right font-bold">{formatCurrency(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 flex justify-end">
          <div className="w-72 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold">{formatCurrency(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Discount</span>
              <span className="font-semibold">- {formatCurrency(sale.discountAmount)}</span>
            </div>
            {isGstBill && (
              <div className="flex justify-between text-slate-600">
                <span>Included GST</span>
                <span>{formatCurrency(sale.gstAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span>{formatCurrency(sale.grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-200 pt-4 text-center text-[11px] text-slate-500">
          <p>{settings.invoiceFooter}</p>
          <p className="font-bold text-slate-700 mt-1">
            *** Thank You for Shopping at {settings.shopName}! ***
          </p>
        </div>
      </div>
    );
  }

  if (!isA4 && forPrint) {
    return (
      <pre
        style={{
          margin: 0,
          padding: is58mm ? '1.5mm' : '2mm',
          width: is58mm ? '56mm' : '76mm',
          backgroundColor: '#ffffff',
          color: '#000000',
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: is58mm ? '10px' : '11.5px',
          fontWeight: 600,
          lineHeight: 1.35,
          whiteSpace: 'pre',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {buildThermalAsciiReceipt(sale, settings, is58mm)}
      </pre>
    );
  }

  const containerStyle = forPrint
    ? {
        width: is58mm ? '54mm' : '74mm',
        margin: '0 auto',
        padding: is58mm ? '2mm' : '3mm',
        backgroundColor: '#ffffff',
        color: '#000000',
        fontFamily: "'Courier New', Courier, monospace",
        fontSize: is58mm ? '10px' : '11.5px',
        lineHeight: 1.35,
        boxSizing: 'border-box',
      }
    : {
        maxWidth: is58mm ? '260px' : '360px',
        width: '100%',
        margin: '0 auto',
        padding: is58mm ? '12px' : '20px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily: "'JetBrains Mono', 'Courier New', monospace",
        fontSize: is58mm ? '10.5px' : '12px',
        lineHeight: 1.4,
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
        boxSizing: 'border-box',
      };

  const dashedDivider = {
    borderBottom: `1px dashed ${forPrint ? '#000000' : '#94a3b8'}`,
    paddingBottom: '8px',
    marginBottom: '8px',
  };

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={{ textAlign: 'center', ...dashedDivider }}>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: forPrint ? '#000000' : '#64748b',
          }}
        >
          {isGstBill ? 'TAX INVOICE' : 'RETAIL BILL / ESTIMATE'}
        </div>
        <div
          style={{
            fontSize: is58mm ? '14px' : '16px',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            marginTop: '2px',
          }}
        >
          {settings.shopName}
        </div>
        {settings.address && (
          <div style={{ fontSize: '10.5px', marginTop: '2px', color: forPrint ? '#000' : '#475569' }}>
            {settings.address}
          </div>
        )}
        {settings.contact && (
          <div style={{ fontSize: '10.5px', marginTop: '2px', color: forPrint ? '#000' : '#475569' }}>
            Ph: {settings.contact}
          </div>
        )}
        {isGstBill && settings.gstin && (
          <div style={{ fontSize: '10px', marginTop: '2px', fontWeight: 600 }}>
            GSTIN: {settings.gstin}
          </div>
        )}
      </div>

      {/* Invoice Meta */}
      <table style={{ width: '100%', borderCollapse: 'collapse', ...dashedDivider }}>
        <tbody>
          <tr>
            <td style={{ padding: '1.5px 0', color: forPrint ? '#000' : '#64748b' }}>Invoice No:</td>
            <td style={{ padding: '1.5px 0', textAlign: 'right', fontWeight: 700 }}>
              {sale.invoiceNumber}
            </td>
          </tr>
          <tr>
            <td style={{ padding: '1.5px 0', color: forPrint ? '#000' : '#64748b' }}>Date &amp; Time:</td>
            <td style={{ padding: '1.5px 0', textAlign: 'right' }}>{formatDateTime(sale.date)}</td>
          </tr>
          <tr>
            <td style={{ padding: '1.5px 0', color: forPrint ? '#000' : '#64748b' }}>Customer:</td>
            <td style={{ padding: '1.5px 0', textAlign: 'right', fontWeight: 600 }}>
              {sale.customerName}
            </td>
          </tr>
          {sale.customerMobile && (
            <tr>
              <td style={{ padding: '1.5px 0', color: forPrint ? '#000' : '#64748b' }}>Mobile:</td>
              <td style={{ padding: '1.5px 0', textAlign: 'right' }}>{sale.customerMobile}</td>
            </tr>
          )}
          <tr>
            <td style={{ padding: '1.5px 0', color: forPrint ? '#000' : '#64748b' }}>Billing / Pay:</td>
            <td style={{ padding: '1.5px 0', textAlign: 'right', fontWeight: 600 }}>
              {sale.billingMode || 'GST'} | {sale.paymentMethod}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Line Items */}
      <table style={{ width: '100%', borderCollapse: 'collapse', ...dashedDivider }}>
        <thead>
          <tr
            style={{
              borderBottom: `1px solid ${forPrint ? '#000000' : '#cbd5e1'}`,
              fontWeight: 700,
              fontSize: '11px',
            }}
          >
            <th style={{ textAlign: 'left', padding: '3px 2px 4px 0', width: '44%' }}>Item</th>
            <th style={{ textAlign: 'center', padding: '3px 2px 4px', width: '14%' }}>Qty</th>
            <th style={{ textAlign: 'right', padding: '3px 2px 4px', width: '18%' }}>Rate</th>
            <th style={{ textAlign: 'right', padding: '3px 0 4px 2px', width: '24%' }}>Amt</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item, idx) => (
            <tr key={idx} style={{ verticalAlign: 'top', fontSize: '11px' }}>
              <td style={{ padding: '4px 4px 3px 0', textAlign: 'left' }}>
                <div style={{ fontWeight: 700 }}>{item.name}</div>
                <div style={{ fontSize: '9.5px', color: forPrint ? '#000' : '#64748b' }}>
                  MRP {Number(item.mrp).toFixed(0)}
                  {isGstBill ? ` | GST ${item.gst}%` : ''}
                </div>
              </td>
              <td style={{ padding: '4px 2px 3px', textAlign: 'center' }}>{item.quantity}</td>
              <td style={{ padding: '4px 2px 3px', textAlign: 'right' }}>
                {Number(item.unitPrice).toFixed(0)}
              </td>
              <td style={{ padding: '4px 0 3px 2px', textAlign: 'right', fontWeight: 700 }}>
                {Number(item.total).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <table style={{ width: '100%', borderCollapse: 'collapse', ...dashedDivider }}>
        <tbody>
          <tr>
            <td style={{ padding: '1.5px 0' }}>Subtotal</td>
            <td style={{ padding: '1.5px 0', textAlign: 'right' }}>
              {formatReceiptMoney(sale.subtotal)}
            </td>
          </tr>
          <tr>
            <td style={{ padding: '1.5px 0' }}>Discount</td>
            <td style={{ padding: '1.5px 0', textAlign: 'right' }}>
              - {formatReceiptMoney(sale.discountAmount)}
            </td>
          </tr>
          {isGstBill && (
            <tr>
              <td style={{ padding: '1.5px 0', color: forPrint ? '#000' : '#475569' }}>Incl. GST</td>
              <td style={{ padding: '1.5px 0', textAlign: 'right', color: forPrint ? '#000' : '#475569' }}>
                {formatReceiptMoney(sale.gstAmount)}
              </td>
            </tr>
          )}
          <tr
            style={{
              borderTop: `1px solid ${forPrint ? '#000000' : '#cbd5e1'}`,
              fontSize: is58mm ? '12.5px' : '14px',
              fontWeight: 800,
            }}
          >
            <td style={{ padding: '5px 0 2px' }}>GRAND TOTAL</td>
            <td style={{ padding: '5px 0 2px', textAlign: 'right' }}>
              {formatReceiptMoney(sale.grandTotal)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Footer */}
      <div style={{ textAlign: 'center', fontSize: '10px', paddingTop: '2px' }}>
        {settings.invoiceFooter && <div>{settings.invoiceFooter}</div>}
        <div style={{ fontWeight: 700, marginTop: '3px' }}>*** Thank You! Visit Again ***</div>
      </div>
    </div>
  );
}

export function ThermalReceipt({ sale, settings, format }) {
  if (!sale) return null;
  const receiptFormat = format || settings.receiptWidth || '80mm';
  const pageSizeCss =
    receiptFormat === 'A4'
      ? '@page { size: A4; margin: 8mm; }'
      : receiptFormat === '58mm'
      ? '@page { size: 58mm auto; margin: 0; }'
      : '@page { size: 80mm auto; margin: 0; }';

  return (
    <>
      <ReceiptContent sale={sale} settings={settings} receiptFormat={receiptFormat} />
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="print-portal">
            <style>{`@media print { ${pageSizeCss} }`}</style>
            <ReceiptContent
              sale={sale}
              settings={settings}
              receiptFormat={receiptFormat}
              forPrint
            />
          </div>,
          document.body
        )}
    </>
  );
}
