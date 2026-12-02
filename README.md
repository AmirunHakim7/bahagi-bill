# Bahagi Bil — Smart Split Bill PWA

A modern, mobile-first Progressive Web App (PWA) designed specifically for Malaysians splitting restaurant, cafe, delivery, and travel bills with friends.

## Features

- **Diners & Saved Squads (*Geng Makan*):** Colorful pill chips with initials, comma-separated quick add, and 1-tap reusable friend squads.
- **Payer, Saved Bank Profiles & DuitNow QR:** Store reusable Malaysian bank/eWallet details and compressed DuitNow QR codes with a high-contrast scan lightbox and 1-tap copy account number.
- **Itemized, Equal Split, Weighted Shares & Sponsor (*Belanja*):**
  - Switch between **Ikut Item** and **Sama Rata** modes.
  - Tap chips to assign dishes, use **Semua** for shared plates, cycle **1x–4x** portion weights, or mark items as **🎁 Belanja** (sponsored 100% by one diner).
- **Multi-Payer *Smart Settle*:** Track multiple people paying upfront at the counter and automatically compute the minimum transfers needed.
- **Malaysian Tax, Discount & Rounding Engine:** Toggleable Service Charge (default 10%), SST (6% / 8% / custom), Flat RM or % Discount, and Malaysian 5-sen cash rounding — distributed proportionally with exact penny reconciliation.
- **Smart Paste & Camera/Photo Receipt OCR:** Paste GrabFood/receipt text or scan physical receipt photos via code-split client-side OCR (`tesseract.js`).
- **Travel Split Mode:** Enter bills in MYR, THB, IDR, JPY, SGD, KRW, USD, GBP, or EUR and display exact MYR (`≈ RM`) equivalents.
- **1-Click Sharing:** WhatsApp Short/Detailed summary, polite individual WhatsApp reminders, High-DPI PNG Receipt Card export, and zero-backend compressed `#share=...` URL links.
- **Local History, Backup & PWA:** Auto-saved `localStorage` history with search/filter, JSON Backup Export/Import, Dark/Light themes, Bahasa Melayu / English toggle, and offline PWA support.

## Tech Stack

- React 19 + TypeScript + Vite 6
- Tailwind CSS v4
- Lucide React Icons
- Tesseract.js (dynamically code-split client-side OCR)

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Cloudflare Pages

```bash
npm run build
```

Deploy to **Cloudflare Pages** by connecting this GitHub repository with:
- **Framework preset:** `Vite`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
