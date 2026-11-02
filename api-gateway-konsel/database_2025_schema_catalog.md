# Katalog & Analisis Skema Database `2025` (Siskeudes Kab. Konawe Selatan)

Dokumen ini memuat rangkuman lengkap pemetaan database **`2025`** yang telah berhasil dipelajari dan diinspeksi langsung dari SQL Server. Database ini merupakan basis data **SISKEUDES (Sistem Keuangan Desa)** Tahun Anggaran 2025 untuk Kabupaten Konawe Selatan dengan total **98 tabel**.

---

## 1. Karakteristik & Konvensi Kunci Database `2025`

Sebelum menyusun query untuk pembuatan API, berikut aturan format data penting dalam Siskeudes:

| Elemen Kunci | Format Data | Contoh Nilai | Keterangan |
| :--- | :--- | :--- | :--- |
| **`Kd_Kec`** | `nvarchar(2)` / 2 digit | `'01'`, `'02'`, `'25'` | Kode Kecamatan (ada 25 kecamatan) |
| **`Kd_Desa`** | `nvarchar` berakhiran titik `.` | `'01.2003.'` | Format: `[Kd_Kec].[Kd_Desa].` (wajib perhatikan titik di akhir saat query/join!) |
| **`Tahun`** | `nvarchar(4)` | `'2025'` | Filter utama tahun anggaran pada hampir semua tabel transaksi (`Ta_`) |
| **Kode Rekening (`Ref_Rek1` - `Ref_Rek4`)** | Berjenjang berakhiran titik `.` | `'5.'` (Belanja), `'5.1.'` (Operasional) | Bagan Akun Standar (BAS) Pemda/Kemendagri |
| **`Jn_SPP`** | String kode SPP | `'UP'`, `'GU'`, `'TU'`, `'LS'` | Jenis Surat Permintaan Pembayaran |
| **`Status` SPP** | Char/Varchar | `'1'`, `'2'`, `'3'` | Status alur verifikasi & persetujuan SPP |

---

## 2. Peta Modul & Tabel Utama

### A. Modul Referensi Wilayah & Aparatur Desa
* **`Ref_Kecamatan`** (25 baris): `Kd_Kec`, `Nama_Kecamatan`
* **`Ref_Desa`** (336 baris): `Kd_Kec`, `Kd_Desa`, `Nama_Desa`
* **`Ta_Desa`** (336 baris): Profil pemerintahan desa tahun berjalan (`Tahun`, `Kd_Desa`, `Nm_Kades`, `Nm_Sekdes`, `Nm_Kaur_Keu`, `Nm_Bendahara`, `No_Perdes`, `Status_IDM`, `NPWP`, dll).
* **`Ta_Pelaksana`** (3.401 baris): Data pelaksana kegiatan teknis di desa (TPK/Kaur/Kasi).

### B. Modul Nomenklatur Bidang & Kegiatan
* **`Ref_Bidang`** (5 baris):
  1. Penyelenggaraan Pemerintahan Desa
  2. Pelaksanaan Pembangunan Desa
  3. Pembinaan Kemasyarakatan Desa
  4. Pemberdayaan Masyarakat Desa
  5. Penanggulangan Bencana, Keadaan Darurat & Mendesak Desa
* **`Ref_SubBidang`** (27 baris): Sub-klasifikasi tiap bidang (`Kd_Bid`, `Kd_Sub`, `Nama_SubBidang`).
* **`Ref_Kegiatan`** (180 baris): Master kegiatan standar (`Kd_Sub`, `ID_Keg`, `Nama_Kegiatan`, `Jns_Kegiatan`).
* **`Ref_Output`** (274 baris): Indikator keluaran kegiatan.
* **`Ref_Sumber`** (8 baris): Sumber pendanaan:
  * `PAD` (Pendapatan Asli Desa)
  * `ADD` (Alokasi Dana Desa)
  * `DDS` (Dana Desa APBN)
  * `PBH` (Bagi Hasil Pajak & Retribusi Daerah)
  * `PBK` (Bantuan Keuangan Kab/Kota)
  * `PBP` (Bantuan Keuangan Provinsi)
  * `SWD` (Swadaya Masyarakat)
  * `DLL` (Pendapatan Lain-Lain)

### C. Modul Bagan Akun Standar (Kode Rekening)
* **`Ref_Rek1`**: Akun Utama (`1. ASET`, `2. KEWAJIBAN`, `3. EKUITAS`, `4. PENDAPATAN`, `5. BELANJA`, `6. PEMBIAYAAN`, `7. NON ANGGARAN`).
* **`Ref_Rek2`**: Kelompok Akun.
* **`Ref_Rek3`**: Jenis Akun.
* **`Ref_Rek4`**: Obyek Belanja/Pendapatan.
* **`Rek_Asset1` s/d `Rek_Asset5`**: Klasifikasi aset desa (4.028 jenis barang/aset).

### D. Modul Perencanaan Jangka Menengah (RPJMDes)
* **`Ta_RPJM_Visi`**, **`Ta_RPJM_Misi`**, **`Ta_RPJM_Tujuan`**, **`Ta_RPJM_Sasaran`**
* **`Ta_RPJM_Bidang`**, **`Ta_RPJM_SubBidang`**, **`Ta_RPJM_Kegiatan`**
* **`Ta_RPJM_Pagu_Tahunan`** (21.746 baris): Proyeksi pagu anggaran tahunan RPJMDes.

### E. Modul Penganggaran (APBDes / RAB)
* **`Ta_Anggaran`** (62.415 baris): Rekapitulasi pos anggaran per rincian rekening dan kegiatan (`Anggaran`, `AnggaranPAK`, `AnggaranStlhPAK`, `SumberDana`, `Kd_Keg`, `Kd_Desa`).
* **`Ta_AnggaranRinci`** (117.999 baris): Rincian belanja/pendapatan APBDes hingga satuan volume dan harga satuan (`JmlSatuan`, `HrgSatuan`, `Satuan`, `Anggaran`, `Uraian`).
* **`Ta_RAB`** (25.435 baris) & **`Ta_RABRinci`** (47.303 baris): Rencana Anggaran Biaya per kegiatan desa.
* **`Ta_Triwulan`** (27.037 baris): Rencana penyerapan anggaran kas per triwulan.

### F. Modul Penatausahaan Pengeluaran (SPP & Pencairan)
* **`Ta_SPP`** (38.617 baris): Surat Permintaan Pembayaran (`No_SPP`, `Tgl_SPP`, `Jn_SPP`, `Kd_Desa`, `Keterangan`, `Jumlah`, `Potongan`, `Status`, `Nm_Penerima`).
* **`Ta_SPPBukti`** (81.368 baris): Kuitansi dan bukti pembayaran pengeluaran kas (`No_Bukti`, `Tgl_Bukti`, `Nilai`, `Keterangan`, `Nm_Penerima`, `NPWP`, `Rek_Bank`).
* **`Ta_SPPRinci`** (46.646 baris): Pembebanan rekening anggaran atas SPP.
* **`Ta_SPPPot`** (9.421 baris): Potongan belanja (PPh 21, PPh 22, PPh 23, PPN, dll).
* **`Ta_Pencairan`** (36.196 baris): Pencairan SPP via Cek / Bank Kas Desa (`No_Cek`, `Tgl_Cek`, `KdBayar`, `ID_Bank`).

### G. Modul Penerimaan Kas, Pajak & Mutasi
* **`Ta_TBP`** (2.712 baris) & **`Ta_TBPRinci`** (2.669 baris): Tanda Bukti Penerimaan kas desa.
* **`Ta_Pajak`** (3.569 baris) & **`Ta_PajakRinci`** (4.418 baris): Penyetoran bukti potong pajak (NTPN, NPWP, Kd_MAP, Nilai).
* **`Ta_Mutasi`** (1.413 baris): Mutasi kas/pemindahan saldo kas tunai dan rekening bank.

### H. Modul Akuntansi & Jurnal
* **`QrSP_Jurnal`** (117.539 baris): Jurnal transaksi otomatis untuk buku besar dan laporan realisasi.
* **`Ta_JurnalUmum`** & **`Ta_JurnalUmumRinci`**: Jurnal penyesuaian/umum.
* **`Ta_SaldoAwal`**: Saldo awal neraca per akun rekening.

---

## 3. Pola Join & Query Standar (Siap Digunakan untuk Endpoint API)

### 1. Daftar Wilayah (Desa per Kecamatan)
```sql
SELECT 
  k.Kd_Kec,
  k.Nama_Kecamatan,
  d.Kd_Desa,
  d.Nama_Desa
FROM Ref_Desa d
INNER JOIN Ref_Kecamatan k ON d.Kd_Kec = k.Kd_Kec
ORDER BY k.Kd_Kec, d.Kd_Desa;
```

### 2. Rekapitulasi Pendapatan & Belanja APBDes per Desa
```sql
SELECT 
  a.Tahun,
  a.Kd_Desa,
  d.Nama_Desa,
  r1.Nama_Akun,
  SUM(a.Anggaran) AS Total_Anggaran_Murni,
  SUM(a.AnggaranStlhPAK) AS Total_Anggaran_Setelah_PAK
FROM Ta_Anggaran a
INNER JOIN Ref_Desa d ON a.Kd_Desa = d.Kd_Desa
INNER JOIN Ref_Rek1 r1 ON LEFT(a.Kd_Rincian, 2) = r1.Akun
WHERE a.Tahun = @tahun AND a.Kd_Desa = @kdDesa
GROUP BY a.Tahun, a.Kd_Desa, d.Nama_Desa, r1.Nama_Akun;
```

### 3. Daftar Realisasi Pencairan SPP Desa
```sql
SELECT 
  s.Tahun,
  s.Kd_Desa,
  d.Nama_Desa,
  s.No_SPP,
  s.Tgl_SPP,
  s.Jn_SPP,
  s.Keterangan,
  s.Jumlah AS Nilai_SPP,
  s.Potongan,
  p.No_Cek,
  p.Tgl_Cek
FROM Ta_SPP s
INNER JOIN Ref_Desa d ON s.Kd_Desa = d.Kd_Desa
LEFT JOIN Ta_Pencairan p ON s.No_SPP = p.No_SPP AND s.Kd_Desa = p.Kd_Desa
WHERE s.Tahun = @tahun AND s.Kd_Desa = @kdDesa
ORDER BY s.Tgl_SPP DESC;
```

---

## 4. Kesiapan Integrasi ke API Gateway

Struktur database telah dianalisis secara lengkap dan disimpan di [schema_2025.json](file:///d:/Project/2026/API-gateway/api-gateway-konsel/schema_2025.json).

Saat Anda ingin membuat API baru, Anda cukup menyebutkan kebutuhan seperti:
- *"Buatkan API rekap APBDes per kecamatan dan per desa"*
- *"Buatkan API riwayat pencairan SPP desa X"*
- *"Buatkan API laporan setoran pajak desa"*
- *"Buatkan API master referensi bidang dan kegiatan"*

Saya akan langsung membuatkan **DTO (Data Transfer Object)**, **Service query SQL Server**, dan **Controller NestJS Swagger** yang siap pakai.
