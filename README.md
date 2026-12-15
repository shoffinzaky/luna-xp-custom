# Luna XP Custom Edition (fork)

Fork dari [B00merang-Project/Windows-XP](https://github.com/B00merang-Project/Windows-XP)
dengan tambahan **Start Menu bergaya Windows XP Luna** untuk Cinnamon.

Tema upstream sudah mewarnai panel dan jendela seperti XP, tetapi menu bawaan
Cinnamon (`menu@cinnamon.org`) tetap berbentuk menu Cinnamon: kategori di kiri,
daftar aplikasi di kanan. CSS tema juga masih memakai nama kelas menu versi lama
(`menu-applications-box`, dst.), sedangkan Cinnamon 6.x memakai `appmenu-*`,
jadi tampilannya tidak pernah cocok.

Fork ini menambahkan applet terpisah **`luna-xp-menu@custom`** yang menyusun
ulang menu seperti XP:

```text
+-----------------------------------------------------+
| [foto]  Nama pengguna                               |   header biru + garis oranye
+--------------------------+--------------------------+
| Internet  (browser)      | My Documents             |
| E-mail    (mail client)  | My Pictures              |
| ------------------------ | My Music                 |
| Program yang di-pin      | My Computer              |
| Program terakhir dipakai | ------------------------ |
|                          | Control Panel            |
| [ Search programs     ]  | Printers and Faxes       |
| ------------------------ | ------------------------ |
|      All Programs  >     | Search / Run...          |
+--------------------------+--------------------------+
|               [Log Off]  [Turn Off Computer]        |   footer biru
+-----------------------------------------------------+
```

Diagram di atas adalah sketsa tata letak, bukan tangkapan layar.

Tambahan lain:

- **Dialog Turn Off / Log Off** bergaya XP.
- **Layar kunci** bergaya XP (ikut tema `Luna-XP-Custom`, tanpa `sudo`).
- **Layar login** bergaya XP untuk slick-greeter Linux Mint: langkah terpisah
  dan opsional dengan `sudo bash scripts/login-screen.sh install`, bisa
  dikembalikan dengan `uninstall`.

Folder tema upstream tidak diubah. Salinan `Luna-XP-Custom` yang dipasang
installer mendapat tambahan gaya layar kunci.

## Isi repositori

| Path | Isi |
|---|---|
| `Windows XP Luna/` … `Windows XP Zune/` | Tema upstream (tidak diubah) |
| `applets/luna-xp-menu@custom/` | Applet Start Menu (baru) |
| `scripts/install.sh` | Installer tingkat pengguna, `--dry-run`, `--activate` |
| `scripts/uninstall.sh` | Hanya menghapus file milik proyek ini, bisa memulihkan pengaturan |
| `scripts/doctor.sh` | Diagnostik (hanya membaca) |
| `scripts/login-screen.sh` | Layar login XP untuk slick-greeter (opsional, perlu `sudo`, ada backup) |
| `theme-overlay/gtk-3.0/luna-xp-lockscreen.css` | Gaya layar kunci, ditambahkan ke salinan tema saat install |
| `login-screen/` | Latar dan logo layar login (karya asli, CC0) |
| `tools/make-login-art.py` | Pembuat gambar `login-screen/` (Python murni) |
| `tests/static-check.sh` | Pemeriksaan statis (JSON, skema, CSS, sintaks) |
| `docs/` | Tutorial pemakaian, kompatibilitas, pengujian |

## Instalasi

> **Baru pertama kali?** Ikuti [tutorial langkah demi langkah](docs/TUTORIAL.md):
> pemasangan, cara memakai menu, pin program, keyboard, pengaturan, update,
> uninstall dan pemecahan masalah.

Butuh: Cinnamon 6.x, `bash`, `gsettings`, `python3` (hanya untuk `--activate`).
Tidak perlu `sudo` dan tidak mengunduh apa pun (kecuali layar login yang
opsional, lihat [tutorial bagian 8](docs/TUTORIAL.md#8-layar-kunci-dan-layar-login)).

```bash
git clone https://github.com/shoffinzaky/luna-xp-custom.git
cd luna-xp-custom
bash scripts/doctor.sh              # cek versi Cinnamon dan kondisi sekarang
bash scripts/install.sh --dry-run   # lihat apa yang akan dilakukan
bash scripts/install.sh             # pasang applet + tema "Luna-XP-Custom"
```

Lalu aktifkan sendiri:

1. **System Settings → Themes**: pilih `Luna-XP-Custom` untuk *Desktop*,
   *Applications* dan *Window borders*.
2. Klik kanan panel → **Applets** → cari **Luna XP Start Menu** → klik **+**.
3. Klik kanan panel → **Panel edit mode**, geser tombol *start* ke paling kiri.
4. Kalau sudah cocok, hapus applet **Menu** bawaan dari panel (opsional).

Atau otomatis: `bash scripts/install.sh --activate`. Ini menyimpan pengaturan
lama ke `~/.local/state/luna-xp-custom/`, memilih tema, dan menambahkan applet
di sebelah menu bawaan. Menu bawaan **tidak** dihapus.

Kalau Anda sudah memasang tema `Windows XP Luna` dari upstream, keduanya bisa
berdampingan; `Luna-XP-Custom` hanyalah salinan dengan nama sendiri.

### Update

```bash
git pull
bash scripts/install.sh --reload    # --reload memuat ulang applet tanpa logout
```

### Uninstall dan pemulihan

```bash
bash scripts/uninstall.sh                     # hapus applet + tema milik proyek ini
bash scripts/uninstall.sh --restore-settings  # sekaligus kembalikan tema lama
```

Jika menu baru gagal dimuat dan panel kosong: klik kanan panel → **Applets** →
tambahkan **Menu** (bawaan). Error applet bisa dilihat di Looking Glass
(`Alt+F2`, ketik `lg`, Enter) atau dengan `bash scripts/doctor.sh`.

## Pengaturan applet

Klik kanan tombol *start* → **Configure…**

- **Content**: tampilkan Internet/E-mail (default = aplikasi default sistem,
  atau isi nama file `.desktop`), program yang di-pin, kotak pencarian, foto
  pengguna, daftar program terakhir (bisa dikosongkan).
- **Appearance**: tombol hijau gaya XP, teks dan ikon tombol, lebar kolom,
  tinggi menu, ukuran ikon.
- **Behavior**: *All Programs* sebagai flyout di samping menu (gaya XP) atau
  di dalam kolom kiri (untuk layar kecil), jeda hover, shortcut keyboard.

Shortcut keyboard sengaja kosong secara default supaya tidak bentrok dengan
tombol Super milik menu bawaan. Hapus dulu shortcut di menu bawaan, lalu isi di
sini.

**Pin ke Start menu**: klik kanan program di *All Programs*, hasil pencarian,
atau daftar terakhir → *Pin to Start menu*. Daftar pin memakai favorit Cinnamon,
jadi sama dengan favorit di menu bawaan.

## Pemetaan fitur XP

| XP | Di Linux |
|---|---|
| All Programs | Aplikasi terpasang dari menu Cinnamon (per kategori) |
| My Documents / Pictures / Music | Folder XDG pengguna (disembunyikan jika tidak ada) |
| My Computer | `computer:///` di Nemo; folder home untuk file manager lain |
| Control Panel | Cinnamon System Settings |
| Printers and Faxes | `system-config-printer` (disembunyikan jika tidak terpasang) |
| Search | Catfish jika terpasang, jika tidak kotak pencarian program |
| Run... | Dialog Run bawaan Cinnamon |
| Log Off / Turn Off Computer | Dialog gaya XP: *Stand By*, *Turn Off*, *Restart* (dan *Switch User* / *Log Off*), plus *Cancel*. Memakai perintah sesi Cinnamon yang sama; bisa diganti ke dialog bawaan di pengaturan |

## Status pengujian

Applet ditulis berdasarkan kode sumber Cinnamon **6.4.14**, **6.6.9** (Linux Mint 22.3) dan **6.8.6**
(lihat `docs/COMPATIBILITY.md`). **Belum diuji di sesi Cinnamon sungguhan.**
Yang sudah dijalankan hanya pemeriksaan statis (`tests/static-check.sh`) dan uji
installer di home tiruan. Daftar uji manual ada di `docs/TESTING.md`.

## Lisensi

GPL-3.0 (sama dengan upstream). Lihat `LICENSE.md` dan `THIRD_PARTY_NOTICES.md`.

---

# Upstream README

[![built-with-azurra-framework](https://github.com/B00merang-Project/B00merang-Project.github.io/blob/master/resources/badges/azurra/badge_smaller.png)](https://github.com/B00merang-Project/Azurra_framework)

## Windows XP themes for Linux
Most visual styles from Windows XP brought back to life for Linux desktops

### Previews
Embedded
![embedded](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Embedded%20(3).png)

Luna
![luna](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Luna%20(2).png)

Homestead
![olive](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Homestead%20(3).png)

Metallic
![metal](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Metallic%20(2).png)

Royale
![royale](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Royale%20(2).png)

Royale Dark (Noir)
![royale-dark](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Royale%20Dark%20(2).png)

Zune
![zune](https://github.com/B00merang-Project/gallery/raw/master/Windows%20XP%20Zune%20(2).png)

### Supported platforms
- Any GTK-based desktop
- Cinnamon
- Gnome
- MATE
- Xfce (partial)

### Manual installation
Go to releases, download the latest `.zip` file and extract it to the themes directory i.e. `/home/USERNAME/.themes`
