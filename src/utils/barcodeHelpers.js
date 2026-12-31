import * as XLSX from 'xlsx';

/**
 * Preserve barcode exactly as text, keeping leading zeros intact.
 */
export function normalizeBarcodeText(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

export function detectBarcodeType(barcode) {
  const code = normalizeBarcodeText(barcode);
  if (!code) return 'internal';
  if (/^PE\d+$/i.test(code)) return 'internal';
  if (/^\d{8}$|^\d{12,14}$/.test(code)) return 'manufacturer';
  return 'midvision';
}

const COLUMN_ALIASES = {
  productId: ['product id', 'product_id', 'id', 'sku', 'item code', 'code'],
  barcode: ['barcode number', 'barcode', 'barcode_number', 'bar code', 'ean', 'upc', 'legacy barcode'],
  name: ['product name', 'product_name', 'name', 'item name', 'particulars', 'description'],
  category: ['category', 'group', 'department'],
  mrp: ['mrp', 'max retail price'],
  sellingPrice: ['selling price', 'selling_price', 'sale price', 'rate', 'price', 'sp'],
  purchasePrice: ['purchase price', 'purchase_price', 'cost price', 'cost', 'pp', 'pur price'],
  gst: ['gst rate', 'gst_rate', 'gst', 'gst %', 'tax', 'tax rate'],
  quantity: ['opening stock', 'opening_stock', 'stock', 'qty', 'quantity', 'available quantity'],
  unit: ['unit', 'uom'],
  supplier: ['supplier', 'supplier name', 'preferred supplier', 'vendor'],
};

function mapHeaderToField(header) {
  const norm = String(header || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ');
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    if (aliases.includes(norm)) return field;
  }
  return null;
}

/**
 * Parse Excel (.xlsx/.xls) or CSV file while forcing text representation
 * so barcodes with leading zeros (e.g. "00012345") are never stripped.
 */
export async function parseSpreadsheetFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    raw: false, // format cells as strings
    cellText: true,
  });

  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) return [];

  // Read as 2D array of formatted strings to preserve leading zeros
  const rawMatrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  if (rawMatrix.length < 2) return [];

  const headers = rawMatrix[0].map(mapHeaderToField);
  const rows = [];

  for (let i = 1; i < rawMatrix.length; i++) {
    const cells = rawMatrix[i];
    if (!cells || cells.every((c) => String(c || '').trim() === '')) continue;

    const row = {
      rowNumber: i + 1,
      productId: '',
      barcode: '',
      name: '',
      category: 'Baby Care',
      mrp: '',
      sellingPrice: '',
      purchasePrice: '',
      gst: '5',
      quantity: '0',
      unit: 'pcs',
      supplier: '',
    };

    headers.forEach((field, colIdx) => {
      if (!field) return;
      const val = String(cells[colIdx] ?? '').trim();
      if (field === 'barcode') {
        row.barcode = normalizeBarcodeText(val);
      } else {
        row[field] = val;
      }
    });

    rows.push(row);
  }

  return rows;
}

/**
 * Validate parsed import rows against in-file duplicates and existing store records.
 */
export function validateImportRows(rows, existingProducts = [], existingMappings = []) {
  const seenFileBarcodes = new Map();
  const existingBarcodeToProduct = new Map();

  existingProducts.forEach((p) => {
    if (p.barcode) existingBarcodeToProduct.set(normalizeBarcodeText(p.barcode), p);
  });
  existingMappings.forEach((m) => {
    if (m.barcode) {
      const prod = existingProducts.find((p) => p.id === m.productId);
      if (prod) existingBarcodeToProduct.set(normalizeBarcodeText(m.barcode), prod);
    }
  });

  return rows.map((row) => {
    const errors = [];
    const warnings = [];
    const barcode = normalizeBarcodeText(row.barcode);
    const name = String(row.name || '').trim();
    const hasMrp = row.mrp !== '' && row.mrp !== undefined && row.mrp !== null;
    const hasSelling =
      row.sellingPrice !== '' && row.sellingPrice !== undefined && row.sellingPrice !== null;
    const mrp = hasMrp ? Number(row.mrp) : NaN;
    const sellingPrice = hasSelling ? Number(row.sellingPrice) : NaN;
    const purchasePrice = Number(row.purchasePrice || 0);
    const gst = Number(row.gst || 0);
    const quantity = Number(row.quantity || 0);

    if (!name) errors.push('Missing Product Name');
    if (!barcode) errors.push('Missing Barcode Number');
    if (!hasSelling || Number.isNaN(sellingPrice) || sellingPrice < 0) {
      errors.push('Invalid Selling Price');
    }
    if (hasMrp && (Number.isNaN(mrp) || mrp < 0)) {
      errors.push('Invalid MRP');
    }
    if (Number.isNaN(quantity) || quantity < 0) {
      errors.push('Invalid Opening Stock');
    }

    // Check duplicate barcode within the same file
    let isFileDuplicate = false;
    if (barcode) {
      if (seenFileBarcodes.has(barcode)) {
        isFileDuplicate = true;
        errors.push(`Duplicate barcode in file (Row ${seenFileBarcodes.get(barcode)})`);
      } else {
        seenFileBarcodes.set(barcode, row.rowNumber);
      }
    }

    // Check existing barcode or product ID in database
    const matchedByBarcode = barcode ? existingBarcodeToProduct.get(barcode) : null;
    const matchedById = row.productId
      ? existingProducts.find(
          (p) =>
            p.id === row.productId ||
            (p.sku && p.sku.toLowerCase() === row.productId.toLowerCase())
        )
      : null;
    const existingMatch = matchedByBarcode || matchedById || null;

    if (existingMatch) {
      warnings.push(`Matches existing product "${existingMatch.name}"`);
    }

    return {
      ...row,
      barcode,
      name,
      mrp: Number.isNaN(mrp) || row.mrp === '' ? sellingPrice || 0 : mrp,
      sellingPrice: Number.isNaN(sellingPrice) ? 0 : sellingPrice,
      purchasePrice: Number.isNaN(purchasePrice) ? 0 : purchasePrice,
      gst: Number.isNaN(gst) ? 5 : gst,
      quantity: Number.isNaN(quantity) ? 0 : quantity,
      barcodeType: detectBarcodeType(barcode),
      errors,
      warnings,
      isFileDuplicate,
      existingMatch,
      status: errors.length > 0 ? 'invalid' : existingMatch ? 'existing' : 'new',
    };
  });
}

/**
 * Lookup ALL products matching an exact barcode (supports multiple MRPs/variants sharing one barcode).
 * Preserves leading zeros and treats legacy/manufacturer codes as exact identifiers.
 */
export function findProductsByExactBarcode(code, products = [], barcodeMappings = []) {
  const exact = normalizeBarcodeText(code);
  if (!exact) return [];

  const results = [];
  const seenIds = new Set();
  const pushMatch = (product, mapping = null) => {
    if (!product || seenIds.has(product.id)) return;
    seenIds.add(product.id);
    results.push({ product, mapping });
  };

  barcodeMappings.forEach((m) => {
    if (normalizeBarcodeText(m.barcode) === exact) {
      const mappedProd = products.find((p) => p.id === m.productId);
      if (mappedProd) pushMatch(mappedProd, m);
    }
  });

  products.forEach((p) => {
    if (
      normalizeBarcodeText(p.barcode) === exact ||
      (p.sku && normalizeBarcodeText(p.sku).toLowerCase() === exact.toLowerCase())
    ) {
      pushMatch(p, null);
    }
  });

  // Support serialized unit barcodes (e.g. PE748226-01 -> base PE748226)
  if (results.length === 0) {
    const serialMatch = exact.match(/^(.+)-\d{2,}$/);
    if (serialMatch) {
      const baseCode = serialMatch[1];
      products.forEach((p) => {
        if (normalizeBarcodeText(p.barcode) === baseCode) {
          pushMatch(p, null);
        }
      });
    }
  }

  return results;
}

/**
 * Lookup first product by exact barcode (checks mapping table first, then products).
 */
export function findProductByExactBarcode(code, products = [], barcodeMappings = []) {
  return findProductsByExactBarcode(code, products, barcodeMappings)[0] || null;
}
