import { getTodayISO } from './formatters';

const HEADER_SKIP_WORDS =
  /^(tax\s*invoice|gst\s*tax\s*invoice|invoice|bill\s*of\s*supply|cash\s*memo|original|duplicate|gstin|pan\s*no|date|due\s*date|time|phone|mob|mobile|tel|email|address|state|code|page|to\s*:|from\s*:)/i;

const ADDRESS_OR_META_WORDS =
  /\b(shop\s*no|plot\s*no|flat\s*no|ground\s*floor|floor|road|nagar|peth|dist|taluka|tal\.|pin\s*code|maharashtra|pune|baramati|indapur|fssai|drug\s*lic|lic\s*no|salesman|due\s*bal|mobile|phone|ph\.|tel|email|www\.|\.com|gstin|pan\s*no)\b/i;

const SUMMARY_LINE_WORDS =
  /\b(sub\s*total|subtotal|grand\s*total|net\s*amount|total\s*amount|total\s*item|gross|cgst|sgst|igst|round\s*off|discount|taxable|amount\s*in\s*words|rupees|only|bank|ifsc|a\/c|account|branch|authorised|signatory|signature|terms|conditions|thank\s*you|please\s*check|we\s*declare|e\.?\s*&\s*o\.?e)\b/i;

const TABLE_HEADER_WORDS =
  /\b(sr\.?\s*no|s\.?\s*no|particulars|description|item\s*name|product\s*name|hsn|qty|quantity|rate|price|mrp|amount|total|gst|tax|disc)\b/i;

function normalizeDateToISO(dateStr) {
  if (!dateStr) return getTodayISO();
  const isoMatch = dateStr.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const dmyMatch = dateStr.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (dmyMatch) {
    let [, d, m, y] = dmyMatch;
    if (y.length === 2) y = `20${y}`;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }
  return getTodayISO();
}

export function parseBillOcrText(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 4);

  // 1. Extract Supplier Name (prefer business keywords or clean uppercase title near top)
  let supplierName = '';
  const businessLine = lines.slice(0, 14).find(
    (l) =>
      /\b(marketing|traders|enterprises|agencies|wholesale|distributors|corp|ltd|pvt|mart|store|suppliers|company|sales|associates|brothers|sons)\b/i.test(
        l
      ) &&
      !HEADER_SKIP_WORDS.test(l) &&
      !/parag\s*enterprises/i.test(l)
  );
  if (businessLine) {
    supplierName = businessLine.replace(/[^a-zA-Z0-9 &.,'-]/g, '').trim();
  } else {
    const fallbackLine = lines
      .slice(0, 10)
      .find(
        (l) =>
          l.length > 5 &&
          /[a-zA-Z]{4,}/.test(l) &&
          !HEADER_SKIP_WORDS.test(l) &&
          !/parag\s*enterprises/i.test(l)
      );
    supplierName = fallbackLine
      ? fallbackLine.replace(/[^a-zA-Z0-9 &.,'-]/g, '').trim()
      : 'Scanned Supplier';
  }

  // 2. Extract Invoice Number
  let invoiceNumber = '';
  for (const line of lines.slice(0, 22)) {
    const invMatch = line.match(
      /(?:invoice\s*(?:no|num|number|#)|inv\.?\s*(?:no|#)|bill\s*(?:no|num|#)|memo\s*no)\s*[:.\-#]?\s*([A-Z0-9][A-Z0-9\-/]{2,20})/i
    );
    if (invMatch && invMatch[1] && !/^(date|no|number|invoice|oice)$/i.test(invMatch[1])) {
      invoiceNumber = invMatch[1].toUpperCase();
      break;
    }
  }
  if (!invoiceNumber) {
    invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  // 3. Extract Invoice Date
  let invoiceDate = getTodayISO();
  for (const line of lines.slice(0, 22)) {
    const dateMatch = line.match(
      /(?:date|dt|dated)?\s*[:.\-]?\s*(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})/i
    );
    if (dateMatch && dateMatch[1]) {
      invoiceDate = normalizeDateToISO(dateMatch[1]);
      break;
    }
  }

  // 4. Extract Line Items (supports both Serial No and 4-8 digit HSN code prefixes)
  const items = [];
  const tableHeaderIdx = lines.findIndex(
    (l) => (l.match(new RegExp(TABLE_HEADER_WORDS.source, 'gi')) || []).length >= 2
  );
  const candidateLines = tableHeaderIdx >= 0 ? lines.slice(tableHeaderIdx + 1) : lines;

  for (const line of candidateLines) {
    if (SUMMARY_LINE_WORDS.test(line)) break;
    if (ADDRESS_OR_META_WORDS.test(line)) continue;
    const headerHits = (line.match(new RegExp(TABLE_HEADER_WORDS.source, 'gi')) || []).length;
    if (headerHits >= 2) continue;
    if (HEADER_SKIP_WORDS.test(line)) continue;

    // Strip leading serial number (1-2 digits) or HSN code (4-8 digits)
    let hsnCode = '';
    let cleaned = line;
    const hsnPrefix = cleaned.match(/^(\d{4,8})\s+(.+)$/);
    if (hsnPrefix) {
      hsnCode = hsnPrefix[1];
      cleaned = hsnPrefix[2].trim();
    } else {
      cleaned = cleaned.replace(/^\d{1,2}[.)\s]+/, '').trim();
    }

    // Extract product name before numeric columns (allow spaces, letters, digits, hyphens, slashes)
    const nameMatch = cleaned.match(/^([A-Za-z][A-Za-z0-9\s\-./()&%']{2,42}?)(?=\s+\d+(?:\.\d+)?\b)/);
    if (!nameMatch) continue;

    const productName = nameMatch[1].replace(/\s+(pcs|nos|box|set|pack|ml|gm|kg)$/i, '').trim();
    if (
      productName.length < 3 ||
      /^(total|gst|cgst|sgst|igst|hsn|sac|way|oice|tax|bill|date)$/i.test(productName)
    ) {
      continue;
    }

    const tailStr = cleaned.slice(nameMatch[0].length);
    const tailNums = (tailStr.match(/\d+(?:\.\d{1,2})?/g) || [])
      .map(Number)
      .filter((n) => !Number.isNaN(n) && n > 0 && n < 1000000);

    if (tailNums.length < 2) continue;

    // Detect GST % (5, 12, 18, 28)
    let gst = 12;
    const gstCandidate = tailNums.find((n) => [5, 12, 18, 28].includes(n));
    if (gstCandidate && tailNums.length >= 3) {
      gst = gstCandidate;
    }

    // Heuristic for Qty, MRP, Rate in Indian wholesale bills
    let quantity = 1;
    let purchasePrice = 0;
    let mrp = 0;

    // Small integer <= 200 near start of tailNums is usually Qty
    const qtyCandidate = tailNums.find((n) => Number.isInteger(n) && n >= 1 && n <= 200 && ![5, 12, 18, 28].includes(n));
    if (qtyCandidate) quantity = qtyCandidate;

    // Decimals or prices > 10 are Rate / MRP
    const priceCandidates = tailNums.filter((n) => n !== quantity && n !== gst && n >= 5);
    if (priceCandidates.length >= 2) {
      // Often MRP is slightly higher than Rate
      const p1 = priceCandidates[0];
      const p2 = priceCandidates[1];
      if (p1 >= p2) {
        mrp = p1;
        purchasePrice = p2;
      } else {
        purchasePrice = p1;
        mrp = p2;
      }
    } else if (priceCandidates.length === 1) {
      purchasePrice = priceCandidates[0];
      mrp = Number((purchasePrice * 1.18).toFixed(2));
    } else {
      continue;
    }

    items.push({
      id: `ocr-${Date.now()}-${items.length}-${Math.random().toString(36).slice(2, 5)}`,
      name: productName,
      category: 'Other Retail',
      brand: '',
      hsnCode,
      unit: 'pcs',
      quantity,
      purchasePrice,
      mrp,
      gst,
      barcode: '',
    });
  }

  return {
    supplierName,
    invoiceNumber,
    invoiceDate,
    items,
    rawText,
  };
}
