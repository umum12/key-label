# Key Label Generator (PWA)

Pembuat label **Kepala Kunci** (default 1 × 0,8 cm) dan **Key Ring** (default 3,2 × 1,3 cm) siap cetak.
Tanpa backend, tanpa login. Semua data tersimpan di perangkat (localStorage + IndexedDB untuk logo).

## Deploy ke GitHub Pages
1. Buat repository baru, unggah semua file ini ke root repository:
   `index.html`, `style.css`, `boot.js`, `app.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`,
   `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`.
2. Settings → Pages → Source: *Deploy from a branch* → Branch `main` / folder `/ (root)`.
3. Buka `https://<username>.github.io/<repo>/` di Chrome HP, lalu pilih **Pasang / Add to Home screen**.

## Satu PDF untuk Kepala Kunci + Key Ring
Di bagian **Isi cetakan**, pilih **Gabung keduanya**. Kepala Kunci dicetak lebih dulu, lalu Key Ring di baris baru
(satu halaman bila muat, lanjut ke halaman berikut bila tidak). Ukuran fisik tiap label tetap.

## Font
Bawaan (Google Fonts): Roboto Condensed, Oswald, Barlow Condensed, Archivo, Open Sans, Montserrat, Roboto Mono, dan Sistem.
Font sendiri: buka *Kertas, tata letak & font → Impor font dari perangkat*, pilih file `.ttf` / `.otf` / `.woff` / `.woff2`.
Font langsung muncul di semua daftar font, dipakai di preview maupun cetak/PDF, dan tersimpan di perangkat (IndexedDB)
sehingga tetap ada setelah aplikasi ditutup. Font impor bisa dihapus dari daftar yang sama.
Periksa lisensi font sebelum dipakai.

## Catatan
- Semua path bersifat relatif, jadi aman di sub-folder GitHub Pages.
- Setelah memperbarui file, naikkan `VERSION` di `sw.js` (mis. `klg-v5`) agar cache diperbarui.
- Font (Oswald, Roboto Condensed, dll.) dimuat dari Google Fonts saat pertama online, lalu di-cache untuk offline.
- Cetak: tombol **Print / Preview** membuka dialog cetak browser. Pilih skala **100%**, margin **Tidak ada**,
  ukuran kertas sesuai pilihan (A5 / A4 / manual), lalu cetak atau *Save as PDF*.
- Ukuran fisik label tidak pernah diperbesar: jumlah kolom & baris dihitung dari ukuran kertas, margin, dan jarak antarlabel.
