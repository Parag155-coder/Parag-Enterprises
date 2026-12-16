import { supabase } from './supabaseClient';

export const mapProductFromDb = (r) => ({
  id: r.id,
  name: r.name,
  image: r.image || '📦',
  brand: r.brand || '',
  category: r.category || 'Groceries',
  sku: r.sku || '',
  barcode: r.barcode,
  isInternalBarcode: Boolean(r.is_internal_barcode),
  hsnCode: r.hsn_code || '',
  unit: r.unit || 'pcs',
  purchasePrice: Number(r.purchase_price || 0),
  sellingPrice: Number(r.selling_price || 0),
  mrp: Number(r.mrp || 0),
  gst: Number(r.gst || 0),
  quantity: Number(r.quantity || 0),
  minStock: Number(r.min_stock || 15),
  preferredSupplierId: r.preferred_supplier_id || '',
  batchNumber: r.batch_number || '',
  expiryDate: r.expiry_date || '',
  createdAt: r.created_at,
});

export const mapSupplierFromDb = (r) => ({
  id: r.id,
  name: r.name,
  companyName: r.company_name,
  contact: r.contact,
  email: r.email || '',
  address: r.address || '',
  gstin: r.gstin || '',
  openingBalance: Number(r.opening_balance || 0),
  outstandingBalance: Number(r.outstanding_balance || 0),
});

export const mapCustomerFromDb = (r) => ({
  id: r.id,
  name: r.name,
  mobile: r.mobile || '',
  email: r.email || '',
  address: r.address || '',
  totalPurchases: Number(r.total_purchases || 0),
  outstandingBalance: Number(r.outstanding_balance || 0),
});

export const mapLotFromDb = (r) => ({
  id: r.id,
  productId: r.product_id,
  productName: r.product_name,
  supplierId: r.supplier_id,
  supplierName: r.supplier_name,
  purchaseId: r.purchase_id,
  invoiceNumber: r.invoice_number,
  purchaseDate: r.purchase_date,
  purchasedQty: Number(r.purchased_qty || 0),
  soldQty: Number(r.sold_qty || 0),
  remainingQty: Number(r.remaining_qty || 0),
  purchaseRate: Number(r.purchase_rate || 0),
  mrp: Number(r.mrp || 0),
  gst: Number(r.gst || 0),
});

export const mapPurchaseFromDb = (r) => ({
  id: r.id,
  invoiceNumber: r.invoice_number,
  date: r.purchase_date,
  supplierId: r.supplier_id,
  supplierName: r.supplier_name,
  source: r.source,
  items: Array.isArray(r.items) ? r.items : [],
  subtotal: Number(r.subtotal || 0),
  gstAmount: Number(r.gst_amount || 0),
  totalAmount: Number(r.total_amount || 0),
});

export const mapSaleFromDb = (r) => ({
  id: r.id,
  invoiceNumber: r.invoice_number,
  date: r.sale_date,
  customerId: r.customer_id || 'cust-1',
  customerName: r.customer_name || 'Walk-in Customer',
  customerMobile: r.customer_mobile || '',
  billingMode: r.billing_mode || 'GST',
  items: (r.sale_items || []).map((it) => ({
    productId: it.product_id,
    name: it.name,
    barcode: it.barcode,
    hsnCode: it.hsn_code || '',
    unit: it.unit || 'pcs',
    quantity: Number(it.quantity),
    unitPrice: Number(it.unit_price),
    purchasePrice: Number(it.purchase_price || 0),
    mrp: Number(it.mrp || 0),
    gst: Number(it.gst || 0),
    total: Number(it.total || 0),
    lotAllocations: it.lot_allocations || [],
  })),
  subtotal: Number(r.subtotal || 0),
  discountAmount: Number(r.discount_amount || 0),
  gstAmount: Number(r.gst_amount || 0),
  grandTotal: Number(r.grand_total || 0),
  paymentMethod: r.payment_method || 'Cash',
  paymentStatus: r.payment_status || 'Paid',
  billedBy: r.billed_by || '',
});

export const mapSettingsFromDb = (r) => ({
  id: r.id,
  shopName: r.shop_name,
  subtitle: r.subtitle,
  address: r.address,
  contact: r.contact,
  email: r.email,
  gstin: r.gstin,
  tradeLicense: r.trade_license,
  invoicePrefix: r.invoice_prefix,
  invoiceFooter: r.invoice_footer,
  defaultGstPercent: Number(r.default_gst_percent || 5),
  enableGstInclusive: Boolean(r.enable_gst_inclusive),
  defaultBillingMode: r.default_billing_mode || 'GST',
  lowStockThreshold: Number(r.low_stock_threshold || 15),
  receiptWidth: r.receipt_width || '80mm',
  printerName: r.printer_name || 'Thermal Printer',
  autoPrintReceipt: Boolean(r.auto_print_receipt),
});

export async function fetchAllStoreData() {
  if (!supabase) return null;
  const [
    settingsRes,
    staffRes,
    supRes,
    custRes,
    prodRes,
    purRes,
    lotsRes,
    salesRes,
    txnsRes,
  ] = await Promise.all([
    supabase.from('shop_settings').select('*').limit(1).maybeSingle(),
    supabase.from('staff_profiles').select('*').order('created_at', { ascending: true }),
    supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
    supabase.from('customers').select('*').order('created_at', { ascending: false }),
    supabase.from('products').select('*').order('created_at', { ascending: false }),
    supabase.from('purchases').select('*').order('created_at', { ascending: false }),
    supabase.from('purchase_lots').select('*').order('purchase_date', { ascending: true }),
    supabase
      .from('sales')
      .select('*, sale_items(*)')
      .order('sale_date', { ascending: false })
      .limit(250),
    supabase
      .from('stock_transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  return {
    settings: settingsRes.data ? mapSettingsFromDb(settingsRes.data) : null,
    staff: (staffRes.data || []).map((s) => ({
      id: s.id,
      userId: s.user_id,
      name: s.name,
      username: s.username,
      role: s.role,
      status: s.status,
      lastActivity: s.last_activity,
    })),
    suppliers: (supRes.data || []).map(mapSupplierFromDb),
    customers: (custRes.data || []).map(mapCustomerFromDb),
    products: (prodRes.data || []).map(mapProductFromDb),
    purchases: (purRes.data || []).map(mapPurchaseFromDb),
    purchaseLots: (lotsRes.data || []).map(mapLotFromDb),
    sales: (salesRes.data || []).map(mapSaleFromDb),
    stockTxns: (txnsRes.data || []).map((t) => ({
      id: t.id,
      productId: t.product_id,
      productName: t.product_name,
      type: t.type,
      quantityDelta: t.quantity_delta,
      newQuantity: t.new_quantity,
      reason: t.reason,
      date: t.created_at,
      by: t.performed_by,
    })),
  };
}
