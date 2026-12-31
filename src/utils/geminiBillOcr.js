import { getTodayISO } from './formatters';

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts structured purchase invoice data from any JPG, PNG, or PDF bill
 * using Google Gemini 2.5 Flash multimodal vision.
 */
export async function extractBillWithGemini(file, apiKey) {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('Gemini API key is missing.');

  const base64Data = await fileToBase64(file);
  const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

  const prompt = `You are an expert Indian retail/wholesale GST invoice parser.
Read ALL pages of this supplier purchase bill/PDF carefully and extract EVERY line item and summary total accurately.
CRITICAL ALIGNMENT & ACCURACY RULES:
1. First identify the exact table column headers (e.g., HSN, Product/Particulars, Pack/Unit, Qty, Scm/Free, Batch, Exp, MRP, Rate, Disc, Taxable Value, CGST/SGST, Net Amount). Align every value strictly to its column header — do NOT shift columns left or right.
2. NEVER confuse "Pack" / "Size" / "Weight" (e.g. 100, 10 GM, 400 GM, 1x10) with "Qty".
3. Verify each non-free row using math: (quantity * purchasePrice) - discountAmount should approximately match taxableValue, and MRP should normally be >= purchasePrice. If it does not match, re-check that row's Qty, Rate, and MRP columns on the bill/PDF.
4. Read the "Scm" / "Scheme" / "Free" column as "freeQty" (number, default 0). Do NOT merge Scm into "quantity" — keep billed "quantity" separate from "freeQty".
5. If a row's Net Amt / Amount is 0 or 0.00 (100% free item), set "isFreeItem": true and "lineTotal": 0.
6. For each item, if the bill shows CGST% and SGST% separately (e.g. CGST 2.50% and SGST 2.50%), ADD them together for "gst" (2.5 + 2.5 = 5). Never guess GST if CGST/SGST is printed.
7. Read CD1 (Rs) + CD2 (Rs) (or item discount amount in Rs) as "discountAmount", and discount % as "discountPercent".
8. Read the exact final line amount ("Amount" / "Net Amt" column) as "lineTotal".
9. From the bottom summary of the bill, read "billDiscount" (extra invoice discount, not item discount), "roundOff" (R/o, can be negative like -0.19), and "totalAmount" (Net / Cash / Total Amount).
Return ONLY valid JSON matching this exact structure:
{
  "supplierName": "string (the seller/distributor company name at the top, NOT Parag Enterprises)",
  "invoiceNumber": "string",
  "invoiceDate": "YYYY-MM-DD",
  "billDiscount": number,
  "roundOff": number,
  "totalAmount": number,
  "items": [
    {
      "name": "string (product name)",
      "brand": "string (brand if visible, else empty)",
      "hsnCode": "string (HSN code if visible, else empty)",
      "batchNumber": "string (Batch No if visible, else empty)",
      "expiryDate": "string (YYYY-MM-DD or MM/YY if visible, else empty)",
      "unit": "string (pcs, pack, box, bottle, set, kg, etc.)",
      "quantity": number (billed Qty ONLY, excluding Scm/Free),
      "freeQty": number (Scm / Scheme / Free quantity, 0 if none),
      "isFreeItem": boolean (true if total Net Amt / Amount for this row is 0),
      "purchasePrice": number (unit Rate before tax),
      "discountPercent": number,
      "discountAmount": number (total item discount in Rs, e.g. CD1+CD2),
      "taxableValue": number (Taxable Value printed on bill, 0 if free),
      "mrp": number (MRP per unit; if not printed, estimate 1.18 * purchasePrice),
      "gst": number (total GST percentage: CGST% + SGST%, e.g. 5, 12, 18, 28),
      "lineTotal": number (final line Amount printed on bill),
      "barcode": "string (barcode if printed, else empty)"
    }
  ]
}
If a date is in DD-MM-YYYY or DD/MM/YYYY format, convert it to YYYY-MM-DD. Never include summary/tax rows as items.`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0,
        maxOutputTokens: 8192,
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Gemini API error (${res.status})`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(rawText);

  return {
    supplierName: parsed.supplierName || '',
    invoiceNumber: parsed.invoiceNumber || '',
    invoiceDate: parsed.invoiceDate || getTodayISO(),
    billDiscount: Number(parsed.billDiscount) || 0,
    roundOff: Number(parsed.roundOff) || 0,
    totalAmount: parsed.totalAmount !== undefined ? Number(parsed.totalAmount) : null,
    items: Array.isArray(parsed.items)
      ? parsed.items.map((it, idx) => {
          const qty = Number(it.quantity) || 0;
          const freeQty = Number(it.freeQty) || 0;
          const isFreeItem = Boolean(it.isFreeItem) || (Number(it.lineTotal) === 0 && qty > 0 && Number(it.purchasePrice) > 0);
          const rate = Number(it.purchasePrice) || 0;
          const discAmt = Number(it.discountAmount) || 0;
          const gstPct = Number(it.gst ?? 5);
          const taxable = isFreeItem
            ? 0
            : it.taxableValue !== undefined && it.taxableValue !== ''
            ? Number(it.taxableValue)
            : Math.max(0, Number((rate * qty - discAmt).toFixed(2)));
          const calcLine = isFreeItem ? 0 : Number((taxable * (1 + gstPct / 100)).toFixed(2));
          return {
            id: `ai-${Date.now()}-${idx}`,
            name: String(it.name || '').trim(),
            category: 'Other Retail',
            brand: String(it.brand || '').trim(),
            hsnCode: String(it.hsnCode || '').trim(),
            batchNumber: String(it.batchNumber || '').trim(),
            expiryDate: String(it.expiryDate || '').trim(),
            unit: String(it.unit || 'pcs').trim() || 'pcs',
            quantity: qty || 1,
            freeQty,
            isFreeItem,
            purchasePrice: rate,
            discountPercent: Number(it.discountPercent) || 0,
            discountAmount: discAmt,
            taxableValue: taxable,
            mrp: Number(it.mrp) || rate || 0,
            gst: gstPct,
            lineTotal: isFreeItem ? 0 : Number(it.lineTotal) || calcLine,
            barcode: String(it.barcode || '').trim(),
          };
        })
      : [],
  };
}
