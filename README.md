# Dashboard HCDP ASN Sulbar 2027

Dashboard interaktif analisis kebutuhan pengembangan kompetensi ASN Provinsi Sulawesi Barat Tahun 2027 (cakupan 30 OPD, 349 item kebutuhan, 3.464 ASN sasaran, matriks lintas OPD, dan matriks rencana aksi 32 kegiatan).

## Menjalankan Secara Lokal

```bash
python3 -m http.server 8789 --directory dashboard
```

Buka `http://localhost:8789/` di browser.

## Struktur Proyek

- `dashboard/` — Aplikasi web statis (`index.html`, `styles.css`, `app.js`, `data/bangkom.js`, `data/bangkom.json`)
- `Analisis_Bangkom_ASN_Sulbar_2027_Update30OPD (1).xlsx` — Sumber data rekap 30 OPD (8 sheet)
