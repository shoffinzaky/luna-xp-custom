# Pengujian

## Otomatis (tanpa desktop)

```bash
bash tests/static-check.sh
```

Memeriksa JSON, UUID, kecocokan kunci pengaturan dengan `applet.js`, callback
tombol pengaturan, aset, namespace CSS, sintaks JS (Node hanya sebagai parser,
bukan GJS), sintaks shell dan ShellCheck (jika terpasang). Lulus di sini **tidak**
berarti applet berjalan di Cinnamon.

## Manual di Cinnamon (belum dilakukan)

Catat versi (`cinnamon --version`), X11/Wayland, resolusi dan skala.
Buka Looking Glass (`Alt+F2` → `lg`) untuk melihat error selama pengujian.

| ID | Langkah | Hasil yang diharapkan |
|---|---|---|
| AC01 | Tambah applet lewat Applets | Applet muncul, menu bawaan tetap ada dan berfungsi |
| AC02 | Klik tombol start | Header (foto + nama), dua kolom, All Programs, footer terlihat |
| AC03 | All Programs → kategori → program | Daftar terisi, program terbuka, masuk daftar terakhir |
| AC04 | Ketik nama program; panah, Enter, Esc, Tab | Hasil terfilter; navigasi keyboard jalan; Esc bertahap (hapus teks → tutup) |
| AC04 | Klik di luar menu | Menu tertutup |
| AC05 | My Documents/Pictures/Music/Computer, Control Panel, Printers, Run | Membuka folder/aplikasi yang benar |
| AC06 | Log Off, Turn Off Computer → Cancel / Esc | Dialog gaya XP muncul; Cancel tidak melakukan apa pun |
| AC06 | Turn Off saat ada dokumen belum disimpan (mis. teks di gedit) | Daftar aplikasi muncul; Cancel kembali, *Ignore and continue* lanjut |
| AC06 | Tombol power fisik / logout dari menu lain | Dialog XP yang sama muncul |
| AC06 | Matikan *Use XP-style Log Off and Turn Off dialogs* | Dialog bawaan Cinnamon kembali tanpa restart |
| AC06 | Hapus applet dari panel lalu klik shutdown dari menu bawaan | Dialog bawaan Cinnamon muncul |
| — | `Super+L` dengan tema Applications `Luna-XP-Custom` | Kartu biru, foto berbingkai putih, kotak password putih, tombol hijau; password salah memunculkan pesan kuning |
| — | `bash scripts/login-screen.sh install --dry-run` | Hanya mencetak rencana, tidak ada file berubah |
| — | `sudo bash scripts/login-screen.sh install`, lalu Log Off | Latar biru XP, logo bulan sabit kiri bawah, kotak login di kanan; login berhasil |
| — | `sudo bash scripts/login-screen.sh uninstall`, lalu Log Off | Layar login semula kembali; `slick-greeter.conf` sama dengan sebelum install |
| AC07 | Pilih tema Luna-XP-Custom | Panel dan menu konsisten; applet lain tidak berubah gaya |
| AC08 | 1366×768 dan 1920×1080, skala 100% dan 200%, panel atas/bawah, 2 monitor | Tidak terpotong; bisa di-scroll |
| AC09 | `install.sh --dry-run` lalu `install.sh` dua kali | Dry run tidak mengubah apa pun; install ulang aman (ada backup) |
| AC10 | `uninstall.sh --restore-settings` | Tema lama kembali, applet hilang dari panel, file lain utuh |
| — | Klik kanan program → Pin / Unpin | Muncul/hilang di kolom kiri dan di favorit menu bawaan |
| — | Nama pengguna panjang, tanpa foto, folder XDG hilang, Catfish/printer tidak terpasang | Tidak error; item yang tidak tersedia disembunyikan |
| — | Hapus applet dari panel, tambahkan lagi | Tidak ada error di Looking Glass; shortcut dilepas |
