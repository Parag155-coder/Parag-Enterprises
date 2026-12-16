import React from 'react';
import { createPortal } from 'react-dom';
import { formatCurrency, formatDateTime } from '../utils/formatters';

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

  return (
    <div
      className={`mx-auto w-full bg-white font-mono text-slate-900 ${
        forPrint
          ? is58mm
            ? 'max-w-[58mm] p-2 text-[10px]'
            : 'max-w-[80mm] p-3 text-xs'
          : is58mm
          ? 'max-w-[260px] rounded-xl border border-slate-200 p-3 text-[10px] shadow-sm'
          : 'max-w-[360px] rounded-xl border border-slate-200 p-5 text-xs shadow-sm'
      }`}
    >
      {/* Header */}
      <div className="text-center border-b border-dashed border-slate-400 pb-3">
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
          {isGstBill ? 'TAX INVOICE' : 'RETAIL BILL / ESTIMATE'}
        </div>
        <h2 className="text-base font-extrabold tracking-wide uppercase mt-0.5">
          {settings.shopName}
        </h2>
        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{settings.address}</p>
        <p className="text-[11px] text-slate-600 mt-0.5">Ph: {settings.contact}</p>
        {isGstBill && settings.gstin && (
          <p className="text-[10px] text-slate-500 mt-0.5">GSTIN: {settings.gstin}</p>
        )}
      </div>

      {/* Invoice Meta */}
      <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1">
        <div className="flex justify-between">
          <span className="text-slate-500">Invoice No:</span>
          <span className="font-bold">{sale.invoiceNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Date &amp; Time:</span>
          <span>{formatDateTime(sale.date)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Customer:</span>
          <span className="font-semibold">{sale.customerName}</span>
        </div>
        {sale.customerMobile && (
          <div className="flex justify-between">
            <span className="text-slate-500">Mobile:</span>
            <span>{sale.customerMobile}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-500">Billing / Pay:</span>
          <span className="font-semibold">
            {sale.billingMode || 'GST'} • {sale.paymentMethod}
          </span>
        </div>
      </div>

      {/* Line Items */}
      <div className="py-2.5 border-b border-dashed border-slate-400">
        <div className="grid grid-cols-12 font-bold text-[11px] border-b border-slate-300 pb-1 mb-1.5">
          <span className="col-span-5">Item</span>
          <span className="col-span-2 text-center">Qty</span>
          <span className="col-span-2 text-right">Rate</span>
          <span className="col-span-3 text-right">Amt</span>
        </div>
        <div className="space-y-1.5">
          {sale.items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 items-start text-[11px]">
              <div className="col-span-5 pr-1 leading-tight">
                <div className="font-semibold">{item.name}</div>
                <div className="text-[9px] text-slate-500">
                  MRP {Number(item.mrp).toFixed(0)}
                  {isGstBill ? ` • GST ${item.gst}%` : ''}
                </div>
              </div>
              <span className="col-span-2 text-center">{item.quantity}</span>
              <span className="col-span-2 text-right">{Number(item.unitPrice).toFixed(0)}</span>
              <span className="col-span-3 text-right font-semibold">
                {Number(item.total).toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="py-2.5 space-y-1 border-b border-dashed border-slate-400">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatCurrency(sale.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Discount</span>
          <span>- {formatCurrency(sale.discountAmount)}</span>
        </div>
        {isGstBill && (
          <div className="flex justify-between text-slate-600">
            <span>Incl. GST</span>
            <span>{formatCurrency(sale.gstAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-slate-300">
          <span>GRAND TOTAL</span>
          <span>{formatCurrency(sale.grandTotal)}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="pt-3 text-center text-[10px] text-slate-500 space-y-1">
        <p>{settings.invoiceFooter}</p>
        <p className="font-semibold text-slate-700">*** Thank You! Visit Again ***</p>
      </div>
    </div>
  );
}

export function ThermalReceipt({ sale, settings, format }) {
  if (!sale) return null;
  const receiptFormat = format || settings.receiptWidth || '80mm';

  return (
    <>
      <ReceiptContent sale={sale} settings={settings} receiptFormat={receiptFormat} />
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="print-portal">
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
