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
Read this supplier purchase bill carefully and extract ALL line items accurately.
Return ONLY valid JSON matching this exact structure:
{
  "supplierName": "string (the seller/distributor company name at the top, NOT Parag Enterprises)",
  "invoiceNumber": "string",
  "invoiceDate": "YYYY-MM-DD",
  "items": [
    {
      "name": "string (product name)",
      "brand": "string (brand if visible, else empty)",
      "hsnCode": "string (HSN code if visible, else empty)",
      "unit": "string (pcs, pack, box, bottle, set, kg, etc.)",
      "quantity": number,
      "purchasePrice": number (unit rate before or after discount),
      "mrp": number (MRP per unit; if not printed, estimate 1.18 * purchasePrice),
      "gst": number (total GST percentage like 5, 12, 18, 28),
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
        temperature: 0.1,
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
    items: Array.isArray(parsed.items)
      ? parsed.items.map((it, idx) => ({
          id: `ai-${Date.now()}-${idx}`,
          name: String(it.name || '').trim(),
          category: 'Other Retail',
          brand: String(it.brand || '').trim(),
          hsnCode: String(it.hsnCode || '').trim(),
          unit: String(it.unit || 'pcs').trim() || 'pcs',
          quantity: Number(it.quantity) || 1,
          purchasePrice: Number(it.purchasePrice) || 0,
          mrp: Number(it.mrp) || Number(it.purchasePrice) || 0,
          gst: Number(it.gst) || 12,
          barcode: String(it.barcode || '').trim(),
        }))
      : [],
  };
}
