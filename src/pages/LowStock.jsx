import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  History,
  Building2,
  MessageSquareText,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Modal } from '../components/Modal';

export function LowStock() {
  const navigate = useNavigate();
  const { products, suppliers, purchaseLots, settings } = useStore();
  const [historyProduct, setHistoryProduct] = useState(null);

  const lowStockItems = useMemo(() => {
    return products
      .filter((p) => {
        const min = p.minStock ?? settings.lowStockThreshold ?? 15;
        if (p.quantity <= 0) return true;
        if (min <= 0 || p.quantity > min) return false;
        const prodLots = purchaseLots.filter((l) => l.productId === p.id);
        const totalPurchased = prodLots.reduce((s, l) => s + Number(l.purchasedQty || 0), 0);
        const totalSold = prodLots.reduce((s, l) => s + Number(l.soldQty || 0), 0);
        // Do not flag freshly purchased items before any sale happens
        return totalPurchased === 0 || totalSold > 0 || p.quantity < totalPurchased;
      })
      .map((p) => {
        const min = p.minStock ?? settings.lowStockThreshold ?? 15;
        const suggestedReorder = Math.max(20, min * 2 - p.quantity);
        const supplier = suppliers.find((s) => s.id === p.preferredSupplierId);
        const prodLots = purchaseLots
          .filter((l) => l.productId === p.id)
          .sort((a, b) => (b.purchaseDate || '').localeCompare(a.purchaseDate || ''));
        const latestLot = prodLots[0];

        return {
          ...p,
          min,
          suggestedReorder,
          supplier,
          supplierName: supplier?.companyName || latestLot?.supplierName || 'Unassigned Supplier',
          supplierMobile: supplier?.contact || '—',
          lastPurchasePrice: latestLot ? latestLot.purchaseRate : p.purchasePrice,
          lastPurchaseDate: latestLot ? latestLot.purchaseDate : '',
        };
      })
      .sort((a, b) => a.quantity - b.quantity);
  }, [products, suppliers, purchaseLots, settings.lowStockThreshold]);

  const productLots = useMemo(() => {
    if (!historyProduct) return [];
    return purchaseLots.filter((l) => l.productId === historyProduct.id);
  }, [purchaseLots, historyProduct]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-amber-900">
              {lowStockItems.length} Product(s) at or Below Minimum Stock Level
            </h2>
            <p className="text-xs text-amber-700">
              Click any supplier name to open their profile &amp; purchase history, or generate supplier-wise reorder lists.
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate('/reorder')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer shrink-0"
        >
          <ClipboardList className="h-4 w-4" />
          Open Reorder Management
        </button>
      </div>

      {/* Low Stock Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Product</th>
                <th className="px-3 py-3.5 text-center">Current Stock</th>
                <th className="px-3 py-3.5 text-center">Min Stock</th>
                <th className="px-3 py-3.5 text-center">Reorder Qty</th>
                <th className="px-3 py-3.5">Preferred Supplier</th>
                <th className="px-3 py-3.5">Mobile</th>
                <th className="px-3 py-3.5 text-right">Last Rate</th>
                <th className="px-3 py-3.5">Last Purchase</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lowStockItems.map((item) => {
                const isOut = item.quantity === 0;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base">
                          {item.image || '📦'}
                        </span>
                        <div>
                          <div className="font-bold text-slate-900">{item.name}</div>
                          <div className="text-[11px] text-slate-500">{item.brand}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center font-extrabold text-slate-900">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-slate-600">
                      {item.min}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-teal-700">
                      +{item.suggestedReorder}
                    </td>
                    <td className="px-3 py-3">
                      {item.supplier ? (
                        <button
                          onClick={() => navigate(`/suppliers/${item.supplier.id}`)}
                          className="font-bold text-teal-700 hover:underline text-left cursor-pointer"
                        >
                          {item.supplierName}
                        </button>
                      ) : (
                        <span className="text-slate-400">{item.supplierName}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-600">{item.supplierMobile}</td>
                    <td className="px-3 py-3 text-right font-semibold">
                      {formatCurrency(item.lastPurchasePrice)}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.lastPurchaseDate ? formatDate(item.lastPurchaseDate) : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isOut
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isOut ? 'Out of Stock' : 'Low Stock'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setHistoryProduct(item)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="View Product History"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        {item.supplier && (
                          <button
                            onClick={() => navigate(`/suppliers/${item.supplier.id}`)}
                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                            title="View Supplier Profile"
                          >
                            <Building2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() =>
                            navigate('/reorder', {
                              state: { supplierId: item.supplier?.id },
                            })
                          }
                          className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50 cursor-pointer"
                          title="Prepare Reorder Message"
                        >
                          <MessageSquareText className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {lowStockItems.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-emerald-700 font-semibold">
                    <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
                    All products are above minimum stock levels!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Purchase History Modal */}
      <Modal
        isOpen={!!historyProduct}
        onClose={() => setHistoryProduct(null)}
        title={`Purchase History — ${historyProduct?.name || ''}`}
        subtitle="Supplier-wise purchase lots and remaining quantities"
      >
        <div className="space-y-2 text-xs">
          {productLots.length === 0 ? (
            <p className="text-slate-500 text-center py-6">No purchase lots recorded yet.</p>
          ) : (
            <table className="w-full text-left border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Supplier</th>
                  <th className="p-2.5">Invoice</th>
                  <th className="p-2.5">Date</th>
                  <th className="p-2.5 text-center">Purchased</th>
                  <th className="p-2.5 text-center">Sold</th>
                  <th className="p-2.5 text-center">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productLots.map((l) => (
                  <tr key={l.id}>
                    <td className="p-2.5 font-semibold">{l.supplierName}</td>
                    <td className="p-2.5 font-mono">{l.invoiceNumber}</td>
                    <td className="p-2.5">{formatDate(l.purchaseDate)}</td>
                    <td className="p-2.5 text-center">{l.purchasedQty}</td>
                    <td className="p-2.5 text-center">{l.soldQty}</td>
                    <td className="p-2.5 text-center font-bold">{l.remainingQty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>
    </div>
  );
}
