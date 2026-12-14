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

Diperiksa terhadap kode sumber tag **6.4.14** dan **6.8.6** (`linuxmint/cinnamon`).

| API | 6.4.14 | 6.8.6 | Catatan |
|---|---|---|---|
| `Applet.TextIconApplet`, `Applet.AppletPopupMenu` | ya | ya | |
| `PopupMenu.PopupMenu._calculatePosition()` | ya | ya | di-override agar tepi kiri menu tetap sejajar tombol |
| `PopupMenu.setCustomStyleClass()` | ya | ya | |
| `Settings.AppletSettings.bind/setValue/getDefaultValue/finalize` | ya | ya | tipe `generic`, `button`, `keybinding`, `combobox` |
| `Main.keybindingManager.addXletHotKey` | tidak | ya | fallback ke `addHotKey` di 6.4 |
| `UserWidget.Avatar(user, {iconSize, styleClass, reactive})` | ya | ya | |
| `GnomeSession.SessionManager().LogoutRemote(0)/ShutdownRemote()` | ya | ya | dialog konfirmasi bawaan |
| `Main.getRunDialog().open()` | ya | ya | |
| `AppFavorites.getAppFavorites()` | ya | ya | |
| `Cinnamon.AppSystem.get_tree()` + `CMenu` | ya | ya | sama seperti `appUtils.js` bawaan |
| `stylesheet.css` di folder applet dimuat otomatis | ya | ya | `js/ui/extension.js` |

`metadata.json` menyatakan `"cinnamon-version": ["6.0"]` (artinya 6.0 ke atas).
Versi 6.0, 6.2 dan 6.6 tidak diperiksa langsung; 5.x tidak didukung.

## Matriks pengujian

| Lingkungan | Status |
|---|---|
| Cinnamon 6.4 (Linux Mint 22.1/22.2), X11 | belum diuji |
| Cinnamon 6.6 / 6.8, X11 | belum diuji |
| Wayland (eksperimental di Cinnamon) | belum diuji |
| Pemeriksaan statis (`tests/static-check.sh`) | lulus (Windows, Node 22 sebagai parser sintaks) |
| `install.sh --dry-run`, install, install ulang, uninstall di home tiruan | lulus (tanpa gsettings) |
| Logika `enabled-applets` (tambah/hapus) | lulus (unit test manual dengan Python) |

Kumpulkan informasi mesin target dengan:

```bash
bash scripts/doctor.sh
```

## Batasan yang diketahui

- Flyout *All Programs* setinggi menu dan muncul di kanan menu; bila tombol start
  ada di tepi kanan layar, menu bergeser ke kiri saat flyout dibuka. Gunakan mode
  *inline* jika tidak nyaman. Mode inline otomatis dipakai jika layar terlalu
  sempit.
- Tidak ada seret-dan-lepas (drag & drop) untuk mengurutkan item yang di-pin;
  urutannya mengikuti favorit Cinnamon.
- "My Computer" menampilkan drive hanya di Nemo (`computer:///`).
- Aplikasi GTK4/libadwaita tidak mengikuti tema GTK upstream sepenuhnya
  (batasan libadwaita, bukan applet ini).
