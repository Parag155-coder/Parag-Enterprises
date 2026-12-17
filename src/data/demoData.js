import { addDaysISO, getTodayISO } from '../utils/formatters';

export const STORE_CATEGORIES = [
  'Baby Care',
  'Baby Clothes',
  'Chocolates & Candies',
  'Cold Drinks & Beverages',
  'Snacks & Biscuits',
  'Personal Care',
  'Toys & Gifts',
  'Cosmetics & Grooming',
  'Other Retail',
];

export const PRODUCT_UNITS = ['pcs', 'pack', 'box', 'bottle', 'set', 'dozen', 'jar'];

export const initialSettings = {
  shopName: 'PARAG ENTERPRISES',
  subtitle: 'General Store Management System',
  address: 'Shop No. 14, Ground Floor, Commercial Plaza, MG Road, Pune - 411001',
  contact: '+91 98230 45678',
  email: 'sales@paragenterprises.demo',
  gstin: '27AABCP9876K1Z5',
  tradeLicense: 'MH-PUN-SHOP-2026-8812',
  invoicePrefix: 'PE-INV-',
  invoiceFooter: 'Thank you for shopping with PARAG ENTERPRISES!',
  defaultGstPercent: 12,
  enableGstInclusive: true,
  defaultBillingMode: 'GST',
  lowStockThreshold: 15,
  receiptWidth: '80mm',
  printerName: 'Thermal Receipt Printer',
  autoPrintReceipt: false,
};

export const initialSuppliers = [];

export const initialCustomers = [
  {
    id: 'cust-1',
    name: 'Walk-in Customer',
    mobile: '0000000000',
    email: '',
    address: 'Counter Sale',
    totalPurchases: 0,
    outstandingBalance: 0,
  },
];

export const initialProducts = [];

export const initialPurchaseLots = [];

export const initialSales = [];

export const initialPurchases = [];

export const initialStaff = [
  {
    id: 'staff-1',
    name: 'Parag Kulkarni',
    username: 'parag.admin',
    role: 'Admin',
    status: 'Active',
    lastActivity: 'Online now',
  },
];

export const simulatedScannedBillTemplate = {
  supplierName: 'ABC Baby & FMCG Distributors',
  invoiceNumber: `ABC-${new Date().getFullYear()}-1002`,
  invoiceDate: getTodayISO(),
  items: [
    {
      id: 'scan-1',
      name: 'Pampers Baby Dry Pants (M-42)',
      category: 'Baby Care',
      brand: 'Pampers',
      unit: 'pack',
      quantity: 12,
      purchasePrice: 540.0,
      mrp: 699.0,
      gst: 12,
      barcode: '4902430700011',
    },
    {
      id: 'scan-2',
      name: 'Cadbury Dairy Milk Silk (150g)',
      category: 'Chocolates & Candies',
      brand: 'Cadbury',
      unit: 'pcs',
      quantity: 20,
      purchasePrice: 152.0,
      mrp: 195.0,
      gst: 18,
      barcode: '7622201500351',
    },
  ],
};
