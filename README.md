# Kasir The Shawarma

Aplikasi kasir (POS) untuk The Shawarma: kasir, penjualan harian, laporan, dan pengaturan menu.
Berjalan di **Cloudflare Workers** dengan database **D1**, bisa dipasang di tablet sebagai aplikasi (PWA),
tetap bisa berjualan saat offline, dan mencetak struk otomatis ke printer Bluetooth (ESC/POS).

## Struktur

```
public/            Tampilan (HTML, CSS, JS, ikon, manifest, service worker)
  app.js           Logika aplikasi: kasir, sinkron, printer, laporan, pengaturan
  sw.js            Service worker (offline)
src/index.js       API (Hono) di Cloudflare Workers
migrations/        Skema & data awal database D1
wrangler.jsonc     Konfigurasi Cloudflare (D1, domain kasir.sajow.site)
```

## API

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/bootstrap` | Menu, tambahan, pengaturan struk |
| PUT | `/api/menu` | Simpan seluruh menu (dari halaman Pengaturan) |
| PUT | `/api/addons` | Simpan tambahan |
| PUT | `/api/settings` | Simpan pengaturan struk |
| POST | `/api/orders/sync` | Kirim faktur dari perangkat (upsert, aman diulang) |
| GET | `/api/orders?day=YYYY-MM-DD` | Faktur satu hari |
| GET | `/api/summary?month=YYYY-MM` | Omzet per hari (kalender) |

## Menjalankan di komputer

```bash
npm install
npm run db:migrate:local
npm run dev            # http://localhost:8787
```

## Deploy

Repo ini terhubung ke Cloudflare (Workers Builds): setiap push ke `main` otomatis dideploy.
Branch lain mendapat URL preview. Perubahan skema database dibuat sebagai file baru di `migrations/`
lalu dijalankan dengan `npm run db:migrate:remote`.

## Cara kerja offline & sinkron

- Setiap faktur dibuat dengan ID unik di perangkat dan disimpan dulu di perangkat.
- Faktur dikirim ke server segera; jika offline, dikirim otomatis saat internet kembali.
- Ikon awan di kasir: hijau = semua tersimpan, oranye + angka = menunggu dikirim, abu-abu = offline.

## Printer

Printer Bluetooth ESC/POS (diuji untuk MP-58MINI, kertas 58 mm). Gunakan **Chrome di Android**.
Tekan ikon printer di kasir → *Sambungkan printer* sekali; setelah itu struk dicetak otomatis setiap order.
