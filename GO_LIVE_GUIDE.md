# PARAG ENTERPRISES — Complete Live Deployment & Shop Setup Guide

**Stack:** Cloudflare Pages (Free Commercial Hosting) + Firebase (Auth + Cloud Firestore + Storage)  
**Project Folder:** `d:\Parag Enterprises`

---

## STEP 1: Firebase Project & Security Setup (Client Business Email)

1. Open **Firebase Console:** https://console.firebase.google.com  
   *(Sign in with the **Client's Business Google Account** so they own all store data & billing.)*
2. Click **Add Project** → Name: `parag-enterprises` → Region: `asia-south1 (Mumbai)`.
3. **Enable Authentication (Admin & Staff Login):**
   - Link: https://console.firebase.google.com/project/_/authentication/providers
   - Click **Get Started** → **Email/Password** → Toggle **Enable** → **Save**.
4. **Enable Cloud Firestore (Products, Bills, Stock, Suppliers, Customers):**
   - Link: https://console.firebase.google.com/project/_/firestore
   - Click **Create database** → Choose **asia-south1 (Mumbai)** → **Start in production mode**.
   - Open the **Rules** tab, paste the full contents of `d:\Parag Enterprises\firestore.rules`, and click **Publish**.
   - *Security Guarantee:* Unauthenticated users cannot read or write any data; only `Admin` can delete records or edit Store Settings; `import_history` and `audit_logs` are immutable.
5. **Enable Firebase Storage (100+ Bill Photos & PDFs/month):**
   - Link: https://console.firebase.google.com/project/_/storage
   - Click **Upgrade Project** to **Blaze (Pay-as-you-go)** (Required for Storage).
   - Set a **Budget Alert** of **₹200/month** in Google Cloud Billing: https://console.cloud.google.com/billing/budgets
   - Click **Storage → Get Started** → Choose `asia-south1` / default bucket.

---

## STEP 2: Get Your 5 Firebase API Keys & Configure `.env`

1. In Firebase Console, open **Project Settings** (gear icon ⚙️) → **Your apps** → click **Web (`</>`)** → Register app `Parag Enterprises Web`.
2. Copy these 5 values (all 5 are safe public client config keys — **never** share or commit Service Account private keys):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_APP_ID`
3. Create `d:\Parag Enterprises\.env` (copy from `.env.example`) and paste:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
   VITE_FIREBASE_APP_ID=1:123456:web:abcdef
   ```

---

## STEP 3: GitHub Private Repository & Cloudflare Pages Hosting (₹0/mo, Commercial Allowed)

1. **GitHub:** https://github.com/new  
   - Create a **Private Repository** named `parag-enterprises` (best practice: under Client's business email GitHub or transferred on handover).
   - **Important Security:** Ensure `.gitignore` includes `.env` so API keys are never pushed to public repos.
   - Push `d:\Parag Enterprises` to GitHub.
2. **Cloudflare Pages:** https://dash.cloudflare.com  
   - Go to **Workers & Pages → Create → Pages → Connect to Git** → select `parag-enterprises`.
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - Under **Environment variables (Production)**, add all **5 `VITE_FIREBASE_*` keys** from Step 2.
   - Click **Save and Deploy**!
3. **Custom Domain *(Optional)*:**  
   - Buy `paragenterprises.in` (~₹700–₹1,000/yr) on Cloudflare Registrar or Hostinger, then connect under **Cloudflare Pages → Custom Domains** (Automatic HTTPS SSL).

---

## STEP 4: Shop Counter Hardware & Daily Store Workflow

1. **Hardware:**
   - Windows 10/11 PC + Chrome/Edge browser.
   - **USB/Bluetooth Barcode Scanner** (plug & play, `Enter` suffix).
   - **80mm / 58mm Thermal Receipt Printer** or **A4 Printer** (set Chrome Print margins to `None/Minimum`).
   - **Barcode Stickers:** Use built-in **Code 128 Label Printer** (`Products & Inventory → Barcode icon`) to print 1–48 labels with Shop Name, Product Name, Barcode Number & MRP.
2. **First-Time Store Setup After Login:**
   - **Settings:** Fill real Shop Name (`PARAG ENTERPRISES`), Address, GSTIN, Phone, Invoice Prefix (`PE-INV-`), and Footer.
   - **Suppliers:** Add all wholesale distributors.
   - **Products & Inventory:** Add products manually (with manufacturer barcode OR auto-generated Code 128 `PE...` barcode) or bulk import via **Import Excel / CSV**.
   - **Purchase Bill Scanner:** Upload bill image/PDF → Verify → Confirm (automatically increases stock & updates Supplier FIFO lots).
   - **Supplier Profile (`/suppliers/:id`):** View company-wise purchased qty, product list, sold qty, and remaining stock.
   - **Low Stock & Reorder Management:** Automatically groups low-stock items by supplier and prepares a **WhatsApp-ready** order message.

---

## STEP 5: Localhost Run Command & URL (CMD)

```bat
cd /d "d:\Parag Enterprises"
npm run dev -- --port 5173
```

- **Localhost URL:** `http://localhost:5173/`
- **Production Build Command:** `npm run build`
