# Tutorial: memakai Luna XP Custom di Linux Cinnamon

Panduan langkah demi langkah dari nol sampai Start Menu gaya Windows XP tampil
di panel. Semua perintah dijalankan di **Terminal** Linux sebagai pengguna biasa
(tanpa `sudo`).

Yang dibutuhkan:

- Linux dengan desktop **Cinnamon 6.x** (misalnya Linux Mint 22 Cinnamon).
- `git`, `bash`, `gsettings` dan `python3` (biasanya sudah ada di Linux Mint).
  Jika `git` belum ada: `sudo apt install git`.

---

## 1. Unduh repo

```bash
cd ~
git clone https://github.com/shoffinzaky/luna-xp-custom.git
cd luna-xp-custom
```

## 2. Cek kondisi sistem

```bash
bash scripts/doctor.sh
```

Perintah ini hanya membaca dan tidak mengubah apa pun. Perhatikan:

- `cinnamon --version` harus 6.x.
- Bagian **Installation** menunjukkan apakah applet dan tema sudah terpasang.

## 3. Coba dulu tanpa mengubah apa pun

```bash
bash scripts/install.sh --dry-run
```

Akan muncul daftar file yang *akan* disalin. Belum ada yang berubah.

## 4. Pasang

Pilih salah satu.

**A. Pasang dan aktifkan otomatis (paling mudah)**

```bash
bash scripts/install.sh --activate
```

Ini akan:

- menyalin applet ke `~/.local/share/cinnamon/applets/luna-xp-menu@custom/`,
- menyalin tema ke `~/.themes/Luna-XP-Custom/`,
- menyimpan pengaturan tema dan panel Anda yang lama ke
  `~/.local/state/luna-xp-custom/` (untuk dipulihkan nanti),
- memilih tema `Luna-XP-Custom`,
- menambahkan tombol **start** di sebelah menu bawaan.

Menu bawaan Cinnamon **tidak** dihapus. Lanjut ke langkah 5.

**B. Pasang saja, aktifkan manual**

```bash
bash scripts/install.sh
```

Lalu:

1. Buka **Menu → System Settings → Themes**. Pada *Desktop*, *Applications*
   dan *Window borders* pilih **Luna-XP-Custom**.
2. Klik kanan panel → **Applets**. Di tab *Manage*, cari
   **Luna XP Start Menu**, pilih, lalu klik tombol **+** di bawah.

## 5. Rapikan panel

1. Klik kanan panel → **Panel edit mode** (aktifkan).
2. Seret tombol hijau **start** ke ujung paling kiri panel.
3. Jika Start Menu baru sudah berjalan baik, hapus menu bawaan: klik kanan ikon
   menu lama → **Remove '…Menu'**. (Opsional; bisa dibiarkan berdampingan.)
4. Matikan lagi **Panel edit mode**.

Supaya mirip XP, panel sebaiknya berada di **bawah** layar.

## 6. Memakai Start Menu

Klik tombol **start**.

| Bagian | Fungsi |
|---|---|
| Header biru | Foto dan nama pengguna (foto diambil dari *System Settings → Account details*) |
| **Internet** / **E-mail** | Browser dan aplikasi email default |
| Daftar di bawahnya | Program yang di-pin, lalu program yang terakhir dibuka dari menu ini |
| Kotak **Search programs** | Ketik nama program, tekan **Enter** untuk membuka hasil pertama |
| **All Programs ▶** | Arahkan mouse ke sini: daftar kategori muncul di samping menu, arahkan ke kategori untuk melihat programnya |
| Kolom kanan | My Documents, My Pictures, My Music, My Computer, Control Panel, Printers, Search, Run... |
| **Log Off** / **Turn Off Computer** | Membuka dialog gaya XP (lihat di bawah) |

### Dialog Turn Off dan Log Off

**Turn Off Computer** membuka jendela biru gaya XP berjudul *Turn off computer*
dengan tombol besar:

| Tombol | Aksi |
|---|---|
| **Stand By** (kuning) | Suspend / tidur |
| **Hibernate** (biru) | Hanya muncul jika hibernate diaktifkan di sistem |
| **Turn Off** (merah) | Matikan komputer |
| **Restart** (hijau) | Mulai ulang |
| **Cancel** (bawah kanan) | Batal; juga dengan tombol **Esc** |

**Log Off** membuka dialog *Log Off* dengan **Switch User** (jika tersedia) dan
**Log Off**.

Pilih tombol dengan mouse, atau dengan ← → lalu **Enter**.

Jika ada aplikasi yang sedang sibuk atau punya pekerjaan belum disimpan, dialog
menampilkan daftarnya. Pilih **Cancel** untuk kembali dan menyimpan pekerjaan,
atau **Ignore and continue** untuk tetap lanjut.

Dialog ini juga dipakai ketika shutdown dipicu dari tempat lain (misalnya
tombol power laptop) selama Start Menu ini ada di panel. Untuk kembali ke dialog
bawaan Cinnamon: klik kanan tombol **start** → **Configure…** → **Behavior** →
matikan *Use XP-style Log Off and Turn Off dialogs*.

### Pin program ke Start Menu

1. Buka **All Programs** (atau cari program lewat kotak pencarian).
2. **Klik kanan** program → klik **Pin to Start menu**.
3. Program muncul di kolom kiri. Untuk melepasnya: klik kanan →
   **Unpin from Start menu**.

Daftar pin ini sama dengan *favorit* Cinnamon, jadi juga terlihat di menu
bawaan.

### Keyboard

| Tombol | Aksi |
|---|---|
| Langsung mengetik | Mencari program |
| ↑ ↓ | Pindah antar item dalam satu kolom |
| ← → | Pindah kolom; → di *All Programs* membuka daftar kategori |
| Tab | Pindah ke kolom berikutnya (kiri → kanan → tombol bawah) |
| Enter | Buka item yang dipilih |
| Menu (tombol konteks) | Sama dengan klik kanan (pin/unpin) |
| Esc | Tutup daftar/pencarian; tekan lagi untuk menutup menu |

### Shortcut tombol Super (Windows)

Secara default Start Menu ini **tidak** memakai tombol Super, agar tidak bentrok
dengan menu bawaan. Untuk memakainya:

1. Jika menu bawaan masih ada: klik kanan menu bawaan → **Configure…** →
   kosongkan *Keyboard shortcut to open and close the menu*.
2. Klik kanan tombol **start** → **Configure…** → tab **Behavior** → klik kolom
   shortcut → tekan tombol **Super**.

## 7. Mengatur tampilan

Klik kanan tombol **start** → **Configure…**

- **Content**
  - Tampilkan/sembunyikan Internet, E-mail, program yang di-pin, kotak
    pencarian, foto pengguna.
  - *Browser desktop file*: kosong = browser default. Isi misalnya
    `firefox.desktop` untuk memaksa Firefox.
  - *Recently used programs*: nyalakan/matikan, jumlah item, tombol
    **Clear** untuk mengosongkan riwayat.
- **Appearance**
  - Tombol start hijau gaya XP, teks tombol (default `start`), ikon tombol.
  - Lebar kolom kiri/kanan, tinggi menu, ukuran ikon. Tombol **Restore**
    mengembalikan ukuran default.
- **Behavior**
  - *All Programs opens*: **flyout** (di samping menu, seperti XP) atau
    **inline** (di dalam kolom kiri, cocok untuk layar kecil 1366×768 ke bawah).
  - Jeda hover sebelum All Programs terbuka.
  - Shortcut keyboard.
  - Dialog Log Off / Turn Off gaya XP atau bawaan Cinnamon.
  - Tombol untuk membuka *Menu editor* Cinnamon (mengubah nama/kategori
    program).

Perubahan langsung berlaku; tidak perlu logout.

## 8. Memperbarui

```bash
cd ~/luna-xp-custom
git pull
bash scripts/install.sh --reload
```

`--reload` memuat ulang applet tanpa logout. Versi lama otomatis dicadangkan di
`~/.local/state/luna-xp-custom/backups/`.

## 9. Menghapus

```bash
cd ~/luna-xp-custom
bash scripts/uninstall.sh --restore-settings
```

Ini menghapus applet dan tema `Luna-XP-Custom` (hanya file milik proyek ini),
mencabut tombol start dari panel, lalu mengembalikan tema lama Anda. Tanpa
`--restore-settings`, tema yang sedang dipakai dibiarkan.

## 10. Jika ada masalah

**Panel tidak punya menu sama sekali**
Klik kanan panel → **Applets** → pilih **Menu** (bawaan) → **+**.

**Tombol start muncul tapi menu tidak terbuka / ada tanda error**

1. Tekan `Alt+F2`, ketik `lg`, Enter (Looking Glass). Buka tab **Log** dan cari
   baris berisi `luna-xp-menu@custom`.
2. Jalankan `bash scripts/doctor.sh`.
3. Kirim hasil keduanya saat melaporkan masalah (Issues di GitHub).

**Applet tidak muncul di daftar Applets**
Pastikan folder `~/.local/share/cinnamon/applets/luna-xp-menu@custom/` ada,
lalu tekan `Ctrl+Alt+Esc` untuk me-restart Cinnamon (jendela tetap terbuka),
atau logout dan login lagi.

**Tombol start tidak hijau**
Klik kanan tombol start → **Configure…** → **Appearance** → nyalakan
*Use the green XP-style start button*. Pastikan tema `Luna-XP-Custom` (atau
`Windows XP Luna`) dipilih untuk *Desktop*.

**Dialog Turn Off masih tampilan bawaan Cinnamon**
Pastikan *Use XP-style Log Off and Turn Off dialogs* menyala (langkah 7). Jika
tetap bawaan, dialog XP gagal dibuat dan applet otomatis memakai dialog bawaan;
penyebabnya tercatat di Looking Glass (cari `luna-xp-menu@custom`).

**Menu terpotong di layar kecil**
Kecilkan *Menu body height* di **Appearance**, atau ubah *All Programs opens*
menjadi **inline**.

**My Pictures / My Music / Printers tidak muncul**
Item itu sengaja disembunyikan jika foldernya tidak ada atau aplikasi printer
(`system-config-printer`) tidak terpasang.
