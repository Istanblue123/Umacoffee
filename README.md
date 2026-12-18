# Uma Kopi — aplikasi web (bisa dipasang di HP)

Isi folder ini:
- `index.html` — aplikasinya
- `config.js` — tempat mengisi alamat database Anda (WAJIB diisi)
- `backend.js` — penghubung ke database online (Supabase)
- `schema.sql` — struktur database dan aturan keamanan
- `sw.js`, `manifest.webmanifest`, `icon-*.png` — agar bisa dipasang seperti aplikasi di HP

Hasil akhirnya: satu alamat web milik Anda (mis. `https://kopi.namaanda.com`).
- Siapa saja yang membuka alamat itu melihat **katalog buyer** (cari lot dengan kode, tanpa login).
- Staf menekan **Login staf** dan masuk dengan email dan kata sandi. Mereka tidak butuh akun Claude.

## Langkah 1 — Buat database (Supabase)
1. Daftar di supabase.com, lalu buat **New project** (pilih wilayah terdekat, misalnya Singapore). Catat kata sandi database.
2. Buka menu **SQL Editor** → **New query** → tempel seluruh isi `schema.sql` → **Run**. Pastikan tidak ada pesan error.
3. Buka **Authentication → Sign In / Providers → Email**. Matikan **Confirm email** supaya akun staf langsung aktif.
4. Buka **Authentication → Users → Add user**. Masukkan email dan kata sandi pemilik (Anda), lalu centang auto confirm.
5. Kembali ke **SQL Editor**, jalankan (ganti emailnya):
   `update public.profiles set role = 'owner' where email = 'email-anda@contoh.com';`
6. Buka **Project Settings → API**. Salin **Project URL** dan **anon public key**.

> Nama menu Supabase kadang berubah sedikit. Cari menu yang mirip bila tidak persis sama.

## Langkah 2 — Isi config.js
Buka `config.js`, isi `url` dan `key` dengan dua nilai dari langkah 1.6. Simpan.
Kunci `anon` memang boleh publik karena database dilindungi aturan di `schema.sql`. **Jangan pernah** memasukkan kunci `service_role`.

## Langkah 3 — Pasang di internet (gratis, pilih salah satu)
- **Cloudflare Pages** atau **Netlify**: buat akun, pilih *Deploy / Upload* lalu seret seluruh folder ini. Anda mendapat alamat `https://....`
- Domain sendiri (opsional): beli domain, lalu sambungkan lewat menu *Custom domain* pada layanan tadi.
- Alamat harus **https** supaya login dan mode aplikasi berfungsi. Kedua layanan di atas sudah https.
Batas paket gratis bisa berubah, jadi cek halaman harga masing-masing.

## Langkah 4 — Coba pertama kali
1. Buka alamat Anda → tampil katalog buyer. Tekan **Login staf** dan masuk sebagai pemilik.
2. Di **Beranda** tekan **Isi data contoh** untuk mencoba. Hapus lagi dengan **Hapus data contoh** setelah selesai.
3. Pindahkan data lama dari versi Claude (jika ada): di versi lama tekan **Salin data**, lalu di versi web buka Beranda → **Impor data cadangan** → tempel → **Impor data**.
4. Buat staf di menu **Admin & izin**: nama, email, kata sandi sementara (min. 8 karakter), lalu centang pekerjaan yang boleh dilakukan. Akun login dibuat otomatis. Minta staf mengganti kata sandi lewat Supabase bila perlu.
5. Uji satu lot dari awal sampai kirim di HP staf.

## Langkah 5 — Pasang seperti aplikasi di HP
- **Android (Chrome):** buka alamat → menu ⋮ → *Instal aplikasi* / *Tambahkan ke layar utama*.
- **iPhone (Safari):** tombol Bagikan → *Tambah ke Layar Utama*.

## Keamanan dan cadangan
- Aktifkan 2FA pada akun Supabase dan akun hosting Anda.
- Jangan memberi peran selain `owner` kepada orang yang tidak dipercaya. Peran `contributor` bisa membaca dan menulis data internal.
- Data publik (terbaca buyer): petani (nama, desa, kelompok, pengalaman, sertifikasi), kebun, dan lot. Data privat (hanya login staf): HP, rekening, harga, biaya, pembayaran, sampel, nama pembeli, aktivitas.
- Log aktivitas hanya bisa ditambah oleh staf. Mengubah atau menghapusnya hanya bisa dilakukan pemilik.
- Cadangan: tiap minggu tekan **Salin data** di Beranda dan simpan hasilnya. Cek juga fitur backup di dasbor Supabase.

## Jika sinyal buruk
Perubahan yang gagal terkirim ditahan dan dikirim ulang otomatis (muncul pita oranye). **Jangan menutup halaman** sampai pita hilang.

## Jika sesuatu tidak jalan
- Layar bertuliskan gagal memuat → periksa `config.js` dan internet.
- Login berhasil tetapi data kosong → pastikan `schema.sql` sudah dijalankan dan peran pemilik sudah diatur (langkah 1.5).
- Staf tidak bisa menyimpan → pastikan perannya `contributor` (otomatis saat dibuat lewat Admin & izin).
