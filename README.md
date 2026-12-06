# SDK — Sistem Dashboard Kompetensi ASN Sulbar 2027

Dashboard interaktif analisis kebutuhan pengembangan kompetensi ASN Provinsi Sulawesi Barat Tahun 2027 (cakupan **33 OPD**, **369 item berprioritas**, **4.222 headcount ASN OPD**, matriks lintas OPD, matriks rencana aksi 21 kegiatan, serta asisten AI **SIBANGKOM**).

## Menjalankan Secara Lokal

```bash
python3 -m http.server 8793 --bind 127.0.0.1 --directory dashboard
```

Buka `http://127.0.0.1:8793/` di browser.

## Struktur Proyek

- `dashboard/` — Aplikasi web statis (`index.html`, `styles.css`, `app.js`, `data/bangkom.js`, `data/bangkom.json`)
- `Analisis_Bangkom_ASN_Sulbar_2027_LENGKAP.xlsx` — Sumber data terbaru (33 OPD, 10 sheet)
