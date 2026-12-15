# Tutorial: memakai Luna XP Custom di Linux Cinnamon

Panduan langkah demi langkah dari nol sampai Start Menu gaya Windows XP tampil
di panel. Semua perintah dijalankan di **Terminal** Linux sebagai pengguna biasa
(tanpa `sudo`). Satu-satunya pengecualian adalah layar login (bagian 8), yang
opsional.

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

## 8. Layar kunci dan layar login

Ada dua layar tempat Anda mengetik password, dan keduanya dibuat oleh program
yang berbeda:

| Layar | Kapan muncul | Cara memasang |
|---|---|---|
| **Layar kunci** | Setelah `Super+L` / *Lock Screen*, bangun dari sleep, atau lama tidak dipakai | Otomatis ikut tema `Luna-XP-Custom`, tanpa `sudo` |
| **Layar login** | Saat komputer baru menyala atau setelah Log Off | Langkah terpisah dengan `sudo` (di bawah) |

### Layar kunci

Sudah terpasang oleh `scripts/install.sh`, asalkan tema **Applications**
(System Settings → Themes) adalah `Luna-XP-Custom`. Tampilannya: kartu biru
dengan garis oranye di atas, foto pengguna berbingkai putih, kotak password
putih dan tombol panah hijau. Wallpaper desktop tetap terlihat di belakangnya.

Coba dengan `Super+L` (atau Menu → *Lock Screen*), lalu ketik password Anda
untuk membuka kembali.

Kalau Anda memasang tema sebelum fitur ini ada, jalankan ulang:

```bash
cd ~/luna-xp-custom
git pull
bash scripts/install.sh --reload
```

Lalu kunci layar sekali untuk melihat hasilnya.

> Ini untuk Cinnamon 6.6 ke bawah (Linux Mint 22.3 ke bawah), yang memakai
> program `cinnamon-screensaver`. Di Cinnamon 6.8 layar kunci dibuat oleh
> Cinnamon sendiri dan belum ikut bergaya XP.

### Layar login (perlu `sudo`)

Linux Mint memakai **slick-greeter** untuk layar login. Skrip ini memberi
latar biru bergaya layar *Welcome* XP (pita biru tua di atas dan bawah, garis
oranye), logo bulan sabit di kiri bawah, kotak login di sisi kanan, dan tema
jendela XP untuk kotak-kotaknya.

Lihat dulu apa yang akan dilakukan (tidak mengubah apa pun):

```bash
cd ~/luna-xp-custom
bash scripts/login-screen.sh install --dry-run
```

Pasang (akan diminta password Anda):

```bash
sudo bash scripts/login-screen.sh install
```

Hasilnya terlihat setelah **Log Off** atau restart. Sesi yang sedang terbuka
tidak terganggu.

Yang diubah:

- `/usr/share/luna-xp-custom/`: gambar latar dan logo (karya asli, CC0).
- `/usr/share/themes/Luna-XP-Custom-Login/`: salinan tema untuk layar login.
  Tema ini juga akan muncul di daftar Themes; abaikan saja.
- `/etc/lightdm/slick-greeter.conf`: hanya baris `background`,
  `background-color`, `draw-user-backgrounds`, `draw-grid`, `logo`,
  `theme-name` dan `content-align`. File aslinya disimpan dulu ke
  `slick-greeter.conf.luna-xp-backup`.

Skrip ini tidak mengubah LightDM, PAM atau paket apa pun. Kalau ada nilai yang
tidak bisa dipakai, slick-greeter memakai pengaturan bawaannya, jadi Anda tetap
bisa login.

Mengembalikan layar login semula:

```bash
sudo bash scripts/login-screen.sh uninstall
```

Melihat kondisi sekarang: `bash scripts/login-screen.sh status`.

> Aplikasi **Login Window** (Menu → Administration) menulis file yang sama.
> Kalau Anda mengubah sesuatu di sana setelah memasang, sebagian pengaturan XP
> bisa tertimpa. Jalankan `install` lagi untuk menerapkannya kembali.

## 9. Memperbarui

```bash
cd ~/luna-xp-custom
git pull
bash scripts/install.sh --reload
```

`--reload` memuat ulang applet tanpa logout. Versi lama otomatis dicadangkan di
`~/.local/state/luna-xp-custom/backups/`.

## 10. Menghapus

```bash
cd ~/luna-xp-custom
bash scripts/uninstall.sh --restore-settings
```

Ini menghapus applet dan tema `Luna-XP-Custom` (hanya file milik proyek ini),
mencabut tombol start dari panel, lalu mengembalikan tema lama Anda. Tanpa
`--restore-settings`, tema yang sedang dipakai dibiarkan.

Layar login dipasang terpisah, jadi dihapus terpisah juga:
`sudo bash scripts/login-screen.sh uninstall`.

## 11. Jika ada masalah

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

**Layar kunci masih tampilan biasa (bukan kartu biru)**
Pastikan tema *Applications* adalah `Luna-XP-Custom`, lalu jalankan
`bash scripts/install.sh --reload` dan kunci layar lagi. `bash scripts/doctor.sh`
menampilkan baris *XP lock screen styles*.

**Layar login tidak berubah**
Pastikan Anda sudah Log Off atau restart setelah `install`. Cek dengan
`bash scripts/login-screen.sh status`. Jika skrip menulis *slick-greeter was not
found*, layar login Anda bukan slick-greeter dan skrip ini tidak berlaku.

**Layar login aneh atau tidak suka hasilnya**
Jalankan `sudo bash scripts/login-screen.sh uninstall`, lalu Log Off. Layar
login lama kembali.

**Menu terpotong di layar kecil**
Kecilkan *Menu body height* di **Appearance**, atau ubah *All Programs opens*
menjadi **inline**.

**My Pictures / My Music / Printers tidak muncul**
Item itu sengaja disembunyikan jika foldernya tidak ada atau aplikasi printer
(`system-config-printer`) tidak terpasang.
