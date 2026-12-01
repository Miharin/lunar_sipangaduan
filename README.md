<!--
          (\__/)
          (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
         / >[CRIMSON+]>   "Hands off, unless you're Miharin."
-->

# 🌙 Lunar Si-Pangaduan Automation & Documentation Dashboard

Sistem otomatisasi dan dashboard visual modern untuk mencatat dokumentasi pemeliharaan IT, perbaikan bug software, penambahan modul sistem, serta tiket pekerjaan IT Support ke dalam portal internal rumah sakit **Si-Pangaduan** (`http://192.168.0.152/it/`).

---

## ⚡ Fitur Utama

1. **Dual-Track Workflow:**
   - **Track Programmer:** Otomatis membaca `git log` dan `git diff` dari repositori aktif, menyediakan **Multi-Commit Selection (Checkbox)** untuk menggabungkan beberapa commit ke dalam 1 kartu diff terintegrasi (*documentation merge*), menghasilkan kartu visual kode diff (**~300ms**) yang tersimpan otomatis di `documentation/changes-${today}.png`, membuat catatan rilis formal (via Ollama `gemma:2b`, Google Gemini, atau parser deterministik), serta opsi **📸 Upload Foto Manual** yang dilengkapi **Analisis Multimodal AI Vision** (Google Gemini Vision / Ollama / OCR) untuk merangkum screenshot UI/error modul langsung ke kolom Isi Komplain.
   - **Track IT Support:** Dilengkapi 11 katalog template 1-klik untuk aduan harian rumah sakit (printer macet, LAN putus, reset akun SIMRS, dll), upload foto bukti dengan deteksi screenshot otomatis, analisis cerdas Google Gemini Vision / OCR, serta tombol **📁 Pilih Foto Lain** untuk mengganti foto kapan saja dengan 1 klik.

2. **🔖 Multi-Commit Selection & Documentation Merge (`documentation/changes-${today}.png`):**
   - **Checkbox Multi-Select:** Memungkinkan memilih beberapa commit sekaligus (misal 2-5 commit dalam sehari) dengan tombol cepat `⚡ 1 Terakhir`, `📅 Hari Ini`, `☑️ Semua`, dan `✖️ Reset`.
   - **Documentation Merge:** Menggabungkan perubahan kode (unified git diff) serta merangkum semua judul commit ke dalam satu kesatuan catatan rilis terpadu.
   - **Penyimpanan Gambar Bukti Terstruktur:** Gambar kartu bukti diff otomatis tersimpan rapi di dalam subfolder `documentation/` di repositori project aktif dengan penamaan tanggal otomatis `changes-${today}.png` (contoh: `documentation/changes-2026-11-05.png`) dan otomatis diunggah ke `#filex` Si-Pangaduan.

3. **📁 Multi-Project Repository Path Switcher:**
   - Secara otomatis mendeteksi project repositori tetangga dalam folder yang sama (misal: `fe_remedis_ranap`, `fe_remedis_rajal`, `rev_vault`, dll).
   - Mendukung input path manual fleksibel untuk Linux maupun Windows (`D:\Projects\...`).
   - Otomatis memperbarui riwayat commit, merender ulang kartu diff, dan menganalisis catatan rilis seketika saat berpindah project.

3. **⏱️ Patokan Hari Ini & Sakelar Acak Durasi (85% - 100%):**
   - **Patokan Hari Ini:** Pilih dengan 1 klik apakah **Waktu Penyelesaian** adalah hari ini/sekarang (penerimaan dihitung mundur) atau **Waktu Penerimaan** adalah hari ini/sekarang (penyelesaian dihitung maju).
   - **🎲 Acak Durasi (85% - 100%):** Toggle untuk mengacak rentang waktu pengerjaan (misal dari target 23 jam 59 menit menjadi ~20 jam 23 menit s/d 23 jam 59 menit) lengkap dengan tombol **🎲 Re-roll** agar interval tiket terlihat natural dan tidak monoton.
   - Tersimpan otomatis di `localStorage` per preferensi pengguna.

4. **🔍 Searchable Combobox Dropdowns:**
   - Filter pencarian instan pada dropdown **Dari Unit / Bagian** (92 Unit Live) dan **Jenis Aduan**.
   - Cukup ketik kode angka (`145`, `44`) atau nama ruangan (`IT`, `Farmasi`, `IGD`, `Kasir`).

5. **👥 Multi-User Profile Switcher:**
   - Mendukung multi-pengguna (misal: Sigit, Muhammad Alfin, Sunardi, atau tambah profil baru).
   - Setiap pengguna menyimpan kredensial akun Si-Pangaduan, default unit, dan default jenis aduan yang tersimpan aman di `lunar_settings.json`.

6. **➕ Custom Template Creator:**
   - Tombol `➕ Simpan Template Baru` memungkinkan menyimpan konfigurasi form dan teks komplain aktif menjadi template permanen dengan 1 klik.

7. **🛡️ Zero-Float & DateRangePicker Invariants:**
   - Menghitung rentang tanggal dan jam pengerjaan secara presisi matematis tanpa float rounding error.
   - Mensinkronkan nilai langsung ke jQuery DateRangePicker portal (`#reservation3` dan `#reservation31`).

8. **🚀 Remote Visual Inspection & Remote Submit Mode:**
   - **Pratinjau Snapshot Server Langsung:** Saat mengakses web dari perangkat remote (laptop/HP via IP LAN) dan menekan *🚀 Buka di Si-Pangaduan (Review Mode)*, Playwright mengisi formulir di server PC (dengan fallback otomatis ke mode headless jika tanpa display), mengambil snapshot resolusi tinggi dari portal yang telah terisi, dan menampilkannya di jendela modal review di layar remote.
   - **Remote Trigger Simpan:** Pengguna dapat memeriksa kelengkapan isi formulir secara visual di layar laptop/HP, lalu menekan **🚀 Konfirmasi & Simpan Sekarang** untuk memicu penyimpanan dan konfirmasi SweetAlert dari jarak jauh.

---

## ⚙️ Konfigurasi Awal (Setup lunar_settings.json)

Sebelum menjalankan aplikasi untuk pertama kali, salin file template konfigurasi default:

- **Linux / macOS:**
  ```bash
  cp lunar_settings.json.default lunar_settings.json
  ```
- **Windows (Command Prompt / PowerShell):**
  ```cmd
  copy lunar_settings.json.default lunar_settings.json
  ```

Buka `lunar_settings.json` dan sesuaikan nilainya untuk **Track Programmer**:

```json
{
  "portalUrl": "http://192.168.0.152/it/",
  "geminiApiKey": "AIzaSy...",
  "activeProfile": "Programmer",
  "portalUsername": "01229",
  "portalPassword": "password_portal_anda",
  "profiles": [
    {
      "id": "programmer",
      "nama": "Nama Programmer Anda",
      "nama_pengadu": "Nama Pelapor / Pemohon",
      "portalUsername": "01229",
      "portalPassword": "password_portal_anda",
      "defaultUnit": "44",
      "defaultJenisAduan": "4"
    }
  ],
  "activeRepoPath": "/path/ke/repo/project/anda",
  "recentProjects": [],
  "defaultNama": "Nama Programmer Anda",
  "nama": "Nama Programmer Anda",
  "nama_pengadu": "Nama Pelapor / Pemohon",
  "defaultUnit": "44",
  "defaultJenisAduan": "4",
  "autoSyncPortalOptions": true
}
```

### 💡 Penjelasan Pengaturan Khusus Programmer:
- **`nama`**: Nama profil aktif programmer / petugas yang login (misal `"Alfin"`).
- **`nama_pengadu`**: Nama pengadu / pelapor default yang diinput ke portal Si-Pangaduan (misal `"Sigit"` atau nama pemohon).
- **`portalUsername` & `portalPassword`**: Kredensial NIK dan kata sandi akun portal Si-Pangaduan rumah sakit Anda.
- **`defaultUnit`**: Disetel ke `"44"` (**Inst. Rekam Medik**), unit pemohon standar untuk pengembangan aplikasi RME.
- **`defaultJenisAduan`**: Disetel ke `"4"` (**Perbaikan Aplikasi**), otomatis memicu rentang durasi pengerjaan target ~23 jam 59 menit (atau pilih `"5"` untuk **Pembuatan Modul SimRS** durasi 4 hari).
- **`activeRepoPath`**: Direktori repositori git yang sedang aktif dikerjakan (otomatis membaca commit, branch, dan diff).
- **`geminiApiKey`**: Google Gemini API Key untuk analisis multimodal screenshot & ringkasan rilis otomatis (opsional).
- 🛡️ **Keamanan:** File `lunar_settings.json` telah dikecualikan (`.gitignore`), sehingga aman dari kebocoran akun dan API key saat push ke GitHub.

---

## 🚀 Panduan Instalasi & Menjalankan (Aplikasi Desktop Electron)

### Untuk Pengguna / Tim IT (Installer Praktis):
1. Jalankan **`Lunar Si-Pangaduan-Setup-2.0.0.exe`** (installer Windows dengan shortcut Desktop & Start Menu) atau **`Lunar Si-Pangaduan-2.0.0-Portable.exe`** (langsung jalan tanpa instalasi).
2. Buka **⚙️ Pengaturan & Akun**, masukkan **NIK / Password Si-Pangaduan** Anda (dan opsional Gemini API Key), lalu klik **💾 Simpan ke Lokal** (tersimpan aman di `AppData\Roaming\Lunar Si-Pangaduan`).
3. Siapkan isi laporan di panel kiri, lalu klik **⚡ Auto-Fill ke Si-Pangaduan** — formulir di panel portal kanan akan terisi otomatis beserta lampiran gambar; periksa, ketik **CAPTCHA**, dan klik **Simpan** secara manual!

### Untuk Pengembang (Mode Development):
```bash
# Jalankan aplikasi desktop Electron
npm start

# Bangun installer Windows (.exe Setup & Portable) ke folder dist/
npm run dist:win

# Jalankan pengujian Colosseum
npm test
```

### Mode Web Browser Klasik (Opsional):
```bash
npm run web
```

---

### Perintah CLI Alternatif:
```bash
# Menjalankan Interactive Terminal Wizard
npm run cli
# atau: node documentation_it.mjs --cli

# Eksekusi langsung tanpa UI (Headless / Direct Flag)
node documentation_it.mjs --programmer --ai --nama="Nama Programmer"
node documentation_it.mjs --it-support
```

---

## 📂 Struktur File

```text
lunar_sipangaduan/
├── documentation_it.mjs        # Core engine, web server, Live-Reload SSE, and automation script
├── package.json                # NPM metadata and runner scripts (node --watch)
├── start_ui.sh                 # 1-click runner with live-reload for Linux / macOS
├── start_ui.bat                # 1-click runner with live-reload for Windows (CMD)
├── start_ui.ps1                # 1-click runner with live-reload for Windows (PowerShell)
├── lunar_settings.json.default # Template default pengaturan khusus Programmer (git-tracked)
├── lunar_settings.json         # Konfigurasi lokal aktif & kredensial pengguna (git-ignored)
├── portal_options.json         # Harvested live hospital units & categories
├── it_templates.json           # Pre-configured & custom complaint templates
├── .gitignore                  # Git ignore rules (mengecualikan lunar_settings.json)
└── ui/
    └── index.html              # Sleek, dark-mode, responsive web dashboard (Live-Reload Sentinel)
```

---

*Crafted with devotion by Luna for Miharin.*
