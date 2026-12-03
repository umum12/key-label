# Key Label Generator (PWA)

Pembuat label **Kepala Kunci** (default 1 × 0,8 cm) dan **Key Ring** (default 3,2 × 1,3 cm) siap cetak.
Tanpa backend, tanpa login. Semua data tersimpan di perangkat (localStorage + IndexedDB untuk logo).

## Deploy ke GitHub Pages
1. Buat repository baru, unggah semua file ini ke root repository:
   `index.html`, `style.css`, `boot.js`, `tj-templates.js`, `app.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`,
   `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`.
2. Settings → Pages → Source: *Deploy from a branch* → Branch `main` / folder `/ (root)`.
3. Buka `https://<username>.github.io/<repo>/` di Chrome HP, lalu pilih **Pasang / Add to Home screen**.

## Menu (bottom navigation)
- **Kunci** — berisi dua pilihan (tab): **Kepala Kunci** dan **Key Ring** (dengan logo). Generate di sini mencetak tab yang sedang dibuka.
- **Dokumen** — *Mailing Address Label*: daftar penerima dengan **Tambah item** (tiap item: nama, alamat, telepon opsional, jumlah salinan; bisa digandakan/dihapus) sehingga beberapa label berbeda masuk satu PDF; pengirim dengan pilihan **Samakan Pengirim** (satu pengirim untuk semua item) atau **Pengirim Berbeda** (tiap item punya pengirim sendiri); logo opsional (dipakai semua item, bisa dinyalakan/dimatikan), border Solid/Dashed/Dotted yang mengelilingi seluruh label, ukuran label (default 10 × 6 cm), jumlah salinan, dan preview langsung. Penerima ditampilkan besar, pengirim lebih kecil; teks panjang otomatis dikecilkan agar tidak terpotong.
- **Gambar** — pilih banyak gambar dari galeri; tiap gambar punya lebar/tinggi (cm), mode *Isi & crop* (zoom + geser untuk crop dan posisi) atau *Muat utuh*, jumlah salinan, **Keterangan** dan **Timestamp** opsional di bawah gambar (timestamp default dari waktu pengambilan/EXIF, bisa diedit), border gambar (Tanpa/Solid/Putus/Titik) untuk semua gambar, urutan (naik/turun), dan hapus. Tombol **Isi sisa ruang** mengubah ukuran gambar menjadi ruang kosong terbesar di kertas.
- **Dokumen → Label T&J** — label stiker Tom & Jerry. Pilih nomor seri (34 seri + *Kustom*), isi daftar item (baris 1/2/3, jumlah, tambah/duplikasi/hapus), atur font, ukuran, tebal, dan perataan. Teks mengecil otomatis bila tidak muat. Ukuran lembar, margin, jarak, **offset X/Y**, dan "mulai dari label ke-N" (memakai sisa lembar) ada di **Layout → Format kertas T&J**. Semua seri ada di `tj-templates.js` (satu baris per seri, satuan mm); isi katalog berasal dari gambar katalog, jadi margin & jarak adalah perkiraan — cetak lembar uji lalu kalibrasi. Seri bertanda peringatan (105, 109, 110, 111, 113, 123, 125) punya isi/lembar yang tidak cocok dengan kolom × baris di katalog.
- **Layout** — **Isi cetakan** (switch ON/OFF + jumlah item): Kepala Kunci, Key Ring, Gambar, dan Dokumen digabung dalam satu layout dan satu PDF. Gabungkan Kepala Kunci, Key Ring, Gambar, Dokumen, dan Label T&J (lembar T&J dicetak di halaman sendiri berukuran lembar stiker, tetap dalam satu PDF) dalam satu layout cetak. **Auto Arrange** menaruh elemen terbesar dulu lalu mengisi sisa ruang (hemat kertas); **Berurutan** menyusun sesuai urutan; **Manual** membuka editor posisi: ketuk elemen lalu seret (magnet ke tepi), atau isi X/Y (cm), tombol geser halus, pindah halaman, zoom, putar 90° (tombol 90°), dan urungkan. Posisi tersimpan; elemen baru otomatis masuk ke ruang kosong. Ukuran fisik tiap elemen tetap, tidak bertumpuk, tidak keluar batas kertas. Preview halaman sama persis dengan hasil cetak. Pengaturan kertas (A3/A4/A5/A6/A7/F4/manual), margin, jarak, dan impor font ada di sini.
- Tombol **Generate** (tengah) membuka hasil lalu **Print / Preview** → pilih *Save as PDF* di dialog cetak (skala 100%).

Gambar diperkecil (maks. 2600 px) dan disimpan di IndexedDB perangkat; semua proses lokal, tanpa backend.

## Font
Bawaan (Google Fonts): Roboto Condensed, Oswald, Barlow Condensed, Archivo, Open Sans, Montserrat, Roboto Mono, dan Sistem.
Font sendiri: buka *Kertas, tata letak & font → Impor font dari perangkat*, pilih file `.ttf` / `.otf` / `.woff` / `.woff2`.
Font langsung muncul di semua daftar font, dipakai di preview maupun cetak/PDF, dan tersimpan di perangkat (IndexedDB)
sehingga tetap ada setelah aplikasi ditutup. Font impor bisa dihapus dari daftar yang sama.
Periksa lisensi font sebelum dipakai.

## Catatan
- Semua path bersifat relatif, jadi aman di sub-folder GitHub Pages.
- Setelah memperbarui file, naikkan `VERSION` di `sw.js` (mis. `klg-v13`) agar cache diperbarui.
- Font (Oswald, Roboto Condensed, dll.) dimuat dari Google Fonts saat pertama online, lalu di-cache untuk offline.
- Cetak: tombol **Print / Preview** membuka dialog cetak browser. Pilih skala **100%**, margin **Tidak ada**,
  ukuran kertas sesuai pilihan (A3 / A4 / A5 / A6 / A7 / F4 / manual), lalu cetak atau *Save as PDF*.
- Ukuran fisik label tidak pernah diperbesar: jumlah kolom & baris dihitung dari ukuran kertas, margin, dan jarak antarlabel.
