# Sistem Penilaian Sidang Tugas Akhir PRODISTIK

MAN 2 Kota Probolinggo. Frontend statis (HTML/CSS/JS) + Google Apps Script + Google Spreadsheet.

## Struktur

```
prodistik-sidang/
├── index.html          # penguji
├── admin.html          # admin (token)
├── monitoring.html     # progres sidang
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── config.js       # <- isi API_URL di sini
│       ├── api.js          # pemanggil API + helper
│       ├── examiner.js
│       ├── admin.js
│       └── monitoring.js
├── README.md
└── PRD.md              # salin PRD_PRODISTIK_Sidang.md ke sini
```

## Pasang

1. Apps Script: Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**.
   (Akses "Anyone" hanya membuka URL API. Data tetap dilindungi validasi di Code.gs.)
2. Salin URL `/exec` ke `assets/js/config.js` (`API_URL`).
3. Push ke GitHub, lalu di Vercel: Add New Project > pilih repo > Framework Preset **Other** > Deploy.
4. Setiap mengubah Code.gs, buat **New version** pada deployment yang sama agar URL tidak berubah.

## Kontrak API yang diharapkan frontend

Semua request: `POST` ke `API_URL`, header `Content-Type: text/plain`, body JSON `{ "action": "...", ...params }`.
Di Code.gs baca dengan `JSON.parse(e.postData.contents)`. Respons: `{ "success": true|false, "message": "...", "data": ... }`.

Key respons tidak peka huruf besar/kecil dan garis bawah (`ID_PENGUJI`, `idPenguji`, `idpenguji` sama saja).

| Action | Parameter | `data` yang dibaca frontend |
|---|---|---|
| `getPengujiAktif` | – | `[{idPenguji, namaPenguji}]` |
| `getPesertaPenguji` | `idPenguji, tanggal` | `[{idPenugasan, idSidang, tanggal, jenisSidang, namaSiswa, kelasAsal, kelasProdistik, sesi, linkPpt, linkDraft, sudahDinilai}]` |
| `getIndikator` | `jenisSidang` | `[{no, namaIndikator, deskripsi, bobot, nilaiMin, nilaiMax}]` |
| `getPenilaian` | `idPenugasan, idPenguji` | `{judulTA, nilai:[..]}` atau `null` |
| `savePenilaian` | `idPenugasan, idSidang, idPenguji, judulTA, nilai:[..]` | `{nilaiAkhir}` (opsional) |
| `getMonitoringSidang` | `tanggal, jenisSidang, status, keyword` | `[{namaSiswa, kelasAsal, kelasProdistik, jenisSidang, sesi, jumlahNilai, jumlahPenguji, status}]` |
| `getRingkasanMonitoring` | sama | `{total, belumDimulai, proses, selesai, belumAdaPenguji}` |
| `adminLogin` | `token` | apa saja (sukses = token valid) |
| `adminGetData` | `token, tabel` (`PENGUJI`, `PESERTA_SIDANG`, `PENUGASAN_PENGUJI`, `INDIKATOR`, `PENGATURAN`) | array baris sheet |
| `adminSavePenguji` / `adminSavePeserta` / `adminSavePenugasan` / `adminSaveIndikator` | `token, mode ("create"\|"update"), data:{NAMA_KOLOM: nilai}` | – |
| `adminGetPenilaian` | `token, tanggal` | array baris sheet PENILAIAN |
| `adminGetLog` | `token, limit` | array baris sheet LOG_AKTIVITAS |

Status monitoring: `BELUM DIMULAI`, `PROSES PENILAIAN`, `SELESAI`, `BELUM ADA PENGUJI`.

Jika Code.gs Anda memakai nama action/field yang berbeda, ubah di satu tempat: nama action di `examiner.js`,
`monitoring.js`, `admin.js`; bentuk field form admin di `TABS` pada `admin.js`.

## Catatan keamanan

- Pilihan nama penguji bukan autentikasi. Backend harus memastikan `idPenguji` benar-benar punya penugasan pada `idPenugasan`. Tambahkan PIN penguji pada versi berikutnya.
- Token admin diketik saat login, disimpan di `sessionStorage`, dan divalidasi (hash) di Code.gs. Jangan taruh token di repo.
- Nilai akhir yang sah selalu dihitung backend; angka di layar penguji hanya perkiraan.
- Halaman monitoring tidak menampilkan nilai maupun judul TA, dan endpoint-nya juga tidak boleh mengirimkannya.

## Link dokumen Google Drive

Sheet `PESERTA_SIDANG` punya dua kolom di ujung kanan: `LINK_PPT` dan `LINK_DRAFT_LAPORAN`.
Admin mengisinya di tab Peserta & jadwal. Penguji melihat tautan "PPT" dan "Draft laporan" di daftar peserta dan di halaman nilai.

- Hanya link `https://drive.google.com/...` atau `https://docs.google.com/...` yang diterima (divalidasi di frontend dan backend).
- Atur akses file Drive ke "Siapa saja yang memiliki link" (atau bagikan ke akun penguji) agar bisa dibuka.
- Halaman monitoring publik tidak menampilkan link dokumen.
- Spreadsheet yang sudah ada: jalankan ulang `setupDatabase()` sekali agar header kolom baru ditambahkan. Data lama tidak berubah.

## Akses dan token

- Hanya `monitoring.html` yang terbuka tanpa token. `index.html` (penguji) dan `admin.html` memakai **token yang sama**.
- Di backend, hanya `getMonitoringSidang` dan `getRingkasanMonitoring` yang tidak meminta token. Semua aksi lain (penguji dan admin) divalidasi dengan hash token.
- Konsekuensinya: siapa pun yang tahu token dapat membuka `admin.html` dan mengubah data. Bagikan token hanya ke penguji dan panitia.
- Token disimpan di `sessionStorage` per tab, jadi perlu dimasukkan lagi di tab atau perangkat baru.

## Ruang

- Kolom `RUANG` di sheet `PENGUJI` menentukan ruang tempat penguji bertugas. Ruang peserta ikut ruang penguji pada penugasan aktifnya.
- Jika kedua penguji berbeda ruang, tampil `Lab 1 / Lab 2`. Jika belum ada penguji atau ruangnya kosong, kolom Ruang kosong.
- Kolom `SESI` di `PESERTA_SIDANG` dipakai sebagai pengecualian manual ("Ruang (pengecualian)"). Jika terisi, nilainya menang. Jika kosong, ruang dihitung otomatis.
- Ruang dihitung saat data dibaca (tidak menulis ke sheet), jadi mengganti ruang penguji langsung berlaku.

## Filter kelas asal

Pilihan kelas di panel Filter monitoring diambil dari kolom `KELAS_ASAL` pada sheet (untuk tanggal dan jenis sidang terpilih). Huruf besar dan spasi disamakan (`x-1 ` = `X-1`). Peserta tanpa kelas masuk pilihan "Tanpa kelas".

## Unggah berkas oleh siswa

Dari halaman monitoring, siswa mengunggah PPT dan laporan TA lewat tombol **Unggah berkas**.

- Tombol muncul saat semua penguji sudah menilai. Siswa mengetik NISN (atau NIS) untuk verifikasi, maksimal 5 kali salah per peserta per 15 menit.
- Status baru **Belum upload berkas**: semua penguji selesai, tetapi PPT atau laporan belum lengkap. Status **Selesai** setelah keduanya terunggah. Atur wajib atau tidak per jenis sidang lewat `UPLOAD_WAJIB_PROPOSAL` dan `UPLOAD_WAJIB_SIDANG_AKHIR` di sheet PENGATURAN.
- Struktur Drive (dibuat otomatis):

```
Ujian Sempro/                  (sidang jenis PROPOSAL)
Ujian Akhir - Semhas/          (sidang jenis SIDANG_AKHIR)
└── <KELAS_ASAL>/              (Tanpa_Kelas bila kosong)
    ├── <NISN>_PPT_<Nama>.pptx
    └── <NISN>_Laporan_<Nama>.pdf
```

- Format: PPT `.ppt/.pptx/.pdf` (PDF boleh untuk PPT); laporan `.pdf/.doc/.docx`. Isi file dicek agar cocok dengan ekstensinya.
- Unggah ulang: file lama tidak dihapus, diberi akhiran `_lama_<waktu>` dan ditandai `DIGANTI` di sheet.
- Sheet baru `UPLOAD_BERKAS` mencatat setiap unggahan (link file, ukuran, waktu). Admin melihatnya di tab **Berkas**. Link file tidak tampil di monitoring publik, dan file tidak dibuat publik di Drive.
- Pengaturan di sheet PENGATURAN: `UPLOAD_AKTIF` (buka/tutup), `UPLOAD_MAKS_MB` (default 15; samakan dengan `UPLOAD_MAKS_MB` di `config.js`), `FOLDER_SEMPRO_ID` dan `FOLDER_AKHIR_ID` (terisi otomatis; boleh diganti ID folder lain).
- NIS dan NISN adalah nomor yang sama (lihat bagian NIS/NISN di bawah). Format kolomnya dibuat teks agar angka nol di depan tidak hilang.

### Aksi API tambahan

| Action | Parameter | Keterangan |
|---|---|---|
| `getMonitoringSidang` / `getRingkasanMonitoring` | tambahan `kelasAsal` (`SEMUA`, nama kelas, atau `__KOSONG__`) | ringkasan juga mengembalikan `belumUploadBerkas` dan `kelasOpsi: [{nilai, label}]`; baris monitoring punya `ruang`, `berkasPpt`, `berkasLaporan`, `wajibBerkas` |
| `getMonitoringSidang` / `getRingkasanMonitoring` | tambahan `idPenguji` (`SEMUA` atau ID penguji) | tiap baris punya `penguji: [{idPenguji, namaPenguji, sudah}]` (urut menurut `URUTAN_PENGUJI`); ringkasan mengembalikan `pengujiOpsi: [{nilai, label}]` dari sheet PENGUJI berstatus AKTIF |
| `getPengujiAktif` | token | tiap penguji punya `ruang` |
| `getPesertaPenguji` | token | field `sesi` diganti `ruang` |
| `uploadBerkas` | `idSidang, nomor, jenisBerkas ("PPT"\|"LAPORAN"), namaFile, data (base64)` | terbuka tanpa token, dilindungi NISN dan syarat sudah dinilai |
| `adminGetData` | `tabel: "UPLOAD_BERKAS"` | daftar unggahan |

## NIS = NISN: satu nomor, sumber data, dan angka nol di depan

NIS dan NISN diperlakukan sebagai **satu nomor**. Admin hanya mengisi kolom **NISN** di tab Peserta & jadwal. Kolom `NIS` di sheet tetap ada (tidak dihapus agar urutan kolom dan data lama aman), tetapi isinya otomatis sama dengan NISN. Sebaiknya jangan dihapus. Kalau mengganggu, sembunyikan saja (klik kanan kolom > Hide).

- Data lama yang hanya punya NIS terbaca sebagai NISN, dan sebaliknya. Jika dua-duanya terisi dan berbeda, NISN yang dipakai.
- Edit kolom `NIS` saja di sheet `PESERTA_SIDANG` otomatis diteruskan ke `NISN`, dan edit `NISN` ke `NIS`.

**`PESERTA_SIDANG` adalah satu-satunya sumber data** untuk nomor induk dan nama siswa. Sheet `PENILAIAN` dan `UPLOAD_BERKAS` selalu mengikutinya:

1. **Saat dibaca:** API dan admin selalu memakai data peserta, jadi tidak pernah muncul selisih meski sel di sheet turunan berbeda.
2. **Saat admin mengubah peserta:** semua sheet turunan dan nama file di Drive ikut diperbarui.
3. **Saat sel `NIS`, `NISN`, atau `NAMA_SISWA` diedit langsung di Spreadsheet:** pemicu `sinkronOtomatis` mengembalikan semuanya ke data peserta. Edit manual di sheet turunan akan ditimpa kembali. Pemicu dipasang oleh `setupDatabase()` (atau menu **Pasang sinkron otomatis**) dan meminta izin tambahan satu kali.
4. **Manual:** menu **Sidang PRODISTIK > Sinkronkan NISN/NIS** (atau `sinkronkanNomorInduk()` di editor) untuk data lama.

Nama file di Drive (`NISN_PPT_Nama.ext`) ikut diganti bila nomor atau nama berubah. Akhiran `_lama_<waktu>` pada file pengganti dipertahankan. Folder kelas tidak dipindah bila kelas diubah.

Angka nol di depan:

- Google Sheets mengubah `0012345678` menjadi angka jika sel tidak berformat teks. Kolom NIS/NISN di tiga sheet itu dipaksa berformat **teks**, oleh `setupDatabase()` dan setiap kali backend menulis baris.
- Nomor yang lebih pendek dilengkapi nol sampai panjang `NIS_PANJANG` di sheet PENGATURAN (default `10`). Ubah angkanya bila nomor induk sekolah Anda tidak 10 digit.
- Saat menempel data dari Excel, format kolom NIS/NISN ke teks dulu.
