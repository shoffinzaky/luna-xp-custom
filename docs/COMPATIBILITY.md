# Kompatibilitas dan audit

## Upstream

| | |
|---|---|
| Repositori | https://github.com/B00merang-Project/Windows-XP |
| Branch / commit | `master` @ `7637830906823af40a3cd7e7079be753d8b7d679` (2025-01-22) |
| Lisensi | GPL-3.0 (`LICENSE.md`) |
| Isi Cinnamon | `Windows XP */cinnamon/cinnamon.css` + gambar PNG; tidak ada applet |

Temuan:

- CSS menu di `Windows XP Luna/cinnamon/cinnamon.css` menargetkan kelas menu lama
  (`menu-applications-box`, `menu-category-button`, …). Menu bawaan Cinnamon 6.x
  memakai `appmenu-*`, jadi menu bawaan tidak pernah tampil seperti XP. Ini
  penyebab "menu belum sesuai".
- Tombol start di tema dibuat dengan `#panelLeft .applet-box:first-child`
  (gambar `menu-box.png`), artinya applet apa pun yang paling kiri jadi hijau.
  Applet baru memakai selektor dua-id sendiri sehingga tidak bergantung posisi.

## API Cinnamon yang dipakai

Diperiksa terhadap kode sumber tag **6.4.14**, **6.6.9** (Linux Mint 22.3) dan **6.8.6** (`linuxmint/cinnamon`).

| API | 6.4.14 | 6.6.9 | 6.8.6 | Catatan |
|---|---|---|---|---|
| `Applet.TextIconApplet`, `Applet.AppletPopupMenu` | ya | ya | ya | |
| `PopupMenu.PopupMenu._calculatePosition()` | ya | ya | ya | di-override agar tepi kiri menu tetap sejajar tombol |
| `PopupMenu.setCustomStyleClass()` | ya | ya | ya | |
| `Settings.AppletSettings.bind/setValue/getDefaultValue/finalize` | ya | ya | ya | tipe `generic`, `button`, `keybinding`, `combobox` |
| `Main.keybindingManager.addXletHotKey` | tidak | ya | ya | fallback ke `addHotKey` di 6.4 |
| `UserWidget.Avatar(user, {iconSize, styleClass, reactive})` | ya | ya | ya | |
| `GnomeSession.SessionManager().LogoutRemote(0)/ShutdownRemote()` | ya | ya | ya | memicu dialog sesi |
| `Main.getRunDialog().open()` | ya | ya | ya | |
| `AppFavorites.getAppFavorites()` | ya | ya | ya | |
| `Cinnamon.AppSystem.get_tree()` + `CMenu` | ya | ya | ya | sama seperti `appUtils.js` bawaan |
| `stylesheet.css` di folder applet dimuat otomatis | ya | ya | ya | `js/ui/extension.js` |
| Modul lokal: `require('./x')` | ya | ya | ya (usang) | dipakai di 6.4/6.6 |
| Modul lokal: `Extension.getCurrentExtension().imports` | tidak | tidak | ya | dipakai di 6.8 |
| `Main.showEndSessionDialog/closeEndSessionDialog` (dipanggil lewat D-Bus `ShowEndSessionDialog`) | ya | ya | ya | diganti oleh dialog XP, dikembalikan saat applet dihapus |
| `org.cinnamon.SessionManager.EndSessionDialog.GetCapabilities` | 7 bool | 7 bool | 8 bool | keduanya ditangani |
| `ModalDialog.ModalDialog({styleClass})`, `addButton`, `clearButtons`, `open`, `close` | ya | ya | ya | basis dialog XP (komposisi, bukan subclass) |

## Layar kunci dan layar login

| Komponen | Versi yang diperiksa | Temuan |
|---|---|---|
| `cinnamon-screensaver` (layar kunci Cinnamon ≤ 6.6) | tag `6.6.0` | Memakai aturan tema GTK hanya jika stylesheet tema berisi `.csstage`; jika tidak, memuat CSS cadangan sendiri. Kelas yang ditata: `unlockbox`, `framedimage`, `passwordentry`, `transparentbutton`, `auth-message`, `caps-message`, `clock`, `toppanel`, `infopanel`, `audiopanel`, `osk-button` |
| Cinnamon 6.8 | `6.8.6` | Layar kunci pindah ke `js/ui/screensaver/` (St, bukan GTK); CSS di atas tidak berlaku |
| `slick-greeter` (layar login Linux Mint) | tag `2.2.14` | Membaca `/etc/lightdm/slick-greeter.conf` grup `[Greeter]` lalu menimpa dconf; kunci yang tidak ada di-reset ke default. Kunci dipakai: `background`, `background-color`, `draw-user-backgrounds`, `draw-grid`, `logo`, `theme-name`, `content-align`. Tema harus ada di `/usr/share/themes` karena greeter berjalan sebagai user `lightdm` |

GTK 3.24 membaca `gtk-3.20/gtk.css` dari tema ini, jadi gaya layar kunci
ditambahkan ke `gtk-3.20/gtk.css` dan `gtk-3.0/gtk.css` pada salinan yang
dipasang.

`metadata.json` menyatakan `"cinnamon-version": ["6.0"]` (artinya 6.0 ke atas).
Versi 6.0 dan 6.2 tidak diperiksa langsung; 5.x tidak didukung.

## Matriks pengujian

| Lingkungan | Status |
|---|---|
| Cinnamon 6.4 (Linux Mint 22.1/22.2), X11 | belum diuji |
| Cinnamon 6.6 (Linux Mint 22.3), X11 — target utama | belum diuji |
| Cinnamon 6.8, X11 | belum diuji |
| Wayland (eksperimental di Cinnamon) | belum diuji |
| Pemeriksaan statis (`tests/static-check.sh`) | lulus (Windows, Node 22 sebagai parser sintaks) |
| `install.sh --dry-run`, install, install ulang, uninstall di home tiruan | lulus (tanpa gsettings) |
| Logika `enabled-applets` (tambah/hapus) | lulus (unit test manual dengan Python) |
| Logika override dialog sesi (pasang, tutup, fallback, lepas) dan parsing 7/8 kemampuan | lulus (uji tiruan di Node, bukan GJS) |
| `install.sh` menambahkan gaya layar kunci ke salinan tema (folder upstream tetap bersih) | lulus (home tiruan) |
| `login-screen.sh` install, install ulang, uninstall, kasus tanpa `slick-greeter.conf` | lulus (root tiruan; config asli dipulihkan identik) |
| Tampilan layar kunci dan layar login | belum diuji (butuh Cinnamon/slick-greeter sungguhan) |

Kumpulkan informasi mesin target dengan:

```bash
bash scripts/doctor.sh
```

## Batasan yang diketahui

- Dialog Turn Off/Log Off gaya XP menggantikan dialog sesi Cinnamon untuk
  **seluruh** sesi selama applet ada di panel (termasuk dari tombol power).
  Bisa dimatikan di pengaturan *Behavior*. Jika dialog XP gagal dibuat, dialog
  bawaan dipakai.

- Layar kunci XP hanya untuk `cinnamon-screensaver` (Cinnamon ≤ 6.6). Susunan
  elemennya tetap milik Cinnamon; yang diubah warna, bingkai dan tombol.
  Latar belakangnya tetap wallpaper desktop.
- Layar login hanya untuk slick-greeter, dan tidak bisa meniru daftar pengguna
  XP persis karena tata letak kotak login ditentukan slick-greeter. Aplikasi
  *Login Window* bisa menimpa sebagian pengaturannya.

- Flyout *All Programs* setinggi menu dan muncul di kanan menu; bila tombol start
  ada di tepi kanan layar, menu bergeser ke kiri saat flyout dibuka. Gunakan mode
  *inline* jika tidak nyaman. Mode inline otomatis dipakai jika layar terlalu
  sempit.
- Tidak ada seret-dan-lepas (drag & drop) untuk mengurutkan item yang di-pin;
  urutannya mengikuti favorit Cinnamon.
- "My Computer" menampilkan drive hanya di Nemo (`computer:///`).
- Aplikasi GTK4/libadwaita tidak mengikuti tema GTK upstream sepenuhnya
  (batasan libadwaita, bukan applet ini).
