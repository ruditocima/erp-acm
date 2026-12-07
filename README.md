# ACM-ERP | Integrated FTTH System (Modular Structure)

Struktur proyek yang telah dipisahkan menjadi file-file modular berbasis HTML, CSS, dan Vanilla JavaScript (Alpine.js) tanpa build tools.

## Struktur Direktori
```
acm-erp/
├── index.html              # Markup utama & struktur UI/Modal/Print template
├── README.md               # Dokumentasi struktur proyek
├── css/
│   ├── theme.css           # Styling dasar, dark mode, & custom scrollbar
│   └── print.css           # Aturan cetak eksklusif (SPK, Berita Acara Rekon, Kwitansi)
└── js/
    ├── tailwind-config.js  # Konfigurasi tema Tailwind CSS
    ├── config.js           # Konfigurasi Supabase URL, Anon Key, & inisialisasi client
    ├── state.js            # State awal Alpine.js, data master, & form models
    ├── auth-sync.js        # Autentikasi divisi, localStorage, & sinkronisasi Supabase
    ├── helpers.js          # Utilitas format Rupiah, terbilang, & kalkulasi BoQ/SPK
    ├── modules-project.js  # Logika Project Management, KHS, BoQ, Subcont, & Waspang
    ├── modules-finance.js  # Logika Accounting, Invoice Klien/Subcont, Kas/Bank, & Dokumen
    └── app.js              # Entry point penggabung seluruh modul ke acmErpApp()
```

## Cara Menjalankan
- Buka `index.html` langsung di browser atau gunakan ekstensi **Live Server** (VS Code), atau deploy langsung ke **GitHub Pages** / **Vercel**.
- Pastikan urutan pemuatan `<script>` di bagian bawah `index.html` tetap dipertahankan karena `app.js` menggabungkan seluruh objek `window.ACM_*` sebelum Alpine.js diinisialisasi (`defer`).
