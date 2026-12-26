# Website SMAN 1 Cikeusal

Website publik dan portal murid, guru, staf, dan kepala sekolah. Dibuat dari [PRD.md](PRD.md).

## Menjalankan di komputer sendiri

Butuh Node.js 24.11 ke atas. PostgreSQL ikut terpasang bersama proyek, jadi tidak perlu dipasang terpisah.

1. Salin `.env.contoh` menjadi `.env`, lalu isi kata sandi database dan `SEED_PASSWORD`.
2. `npm install`
3. `npm run db` di satu terminal. Biarkan terbuka.
4. Di terminal lain: `npm run migrasi`, `npx prisma generate`, lalu `npm run seed`.
5. `npm run pindah-situs-lama` kalau ingin menyalin berita, pengumuman, dan foto dari situs sekarang.
6. `npm run dev`, lalu buka http://localhost:3000

Di Windows, simpan proyek di jalur yang pendek, misalnya `D:\website-sekolah`. PostgreSQL gagal menyala kalau jalurnya lebih dari 260 karakter.

### Akun contoh

Kata sandi semua akun contoh adalah isi `SEED_PASSWORD` di `.env`.

| Peran | Login |
|---|---|
| Murid | `260001` (rapor versi 2), `260002` (rapor dikembalikan), `260015` (masih memakai kata sandi awal) |
| Guru dan wali kelas X-1 | `guru.matematika@contoh.test` |
| Guru biasa | `guru.fisika@contoh.test` |
| Staf | `staf.a@contoh.test` |
| Kepala sekolah | `kepsek@contoh.test` |

## Perintah

| Perintah | Kegunaan |
|---|---|
| `npm test` | Semua test. Butuh `npm run db` menyala. Memakai database terpisah berakhiran `_test` |
| `npm run typecheck` | Pemeriksaan tipe |
| `npm run cek-3d` | Memeriksa nama objek, animasi, dan ukuran model 3D |
| `npm run build` lalu `npm start` | Versi produksi |
| `npm run cek-axe` | Aksesibilitas semua halaman utama, termasuk isi tab, di dua ukuran layar. Butuh server menyala. Untuk memakai Edge, isi `BROWSER_KANAL=msedge` |
| `npm run uji-beban -- siapkan`, lalu `npm run uji-beban -- jalankan ALAMAT` | Uji beban 350 pengguna. Memakai database terpisah berakhiran `_beban`, dan server yang diuji harus memakai database itu |
| `npm run pantau`, `npm run backup`, `npm run pulihkan` | Dipakai di server, lihat di bawah |
| `npm run buat-akun-awal -- staf "Nama" email` | Akun staf pertama |
| `npm run buat-akun-awal -- kepala_sekolah "Nama" email NIP` | Akun kepala sekolah. Yang lama otomatis nonaktif |

## Mengubah gedung 3D

Model dibuat oleh `aset-3d/buat_gedung.py`, dan juga bisa dibuka langsung di Blender lewat `aset-3d/gedung-sekolah.blend`.

1. `python aset-3d/buat_gedung.py pratinjau` membuat gambar cepat untuk memeriksa bentuk. Butuh modul `bpy` 5.3.
2. `python aset-3d/buat_gedung.py lengkap` membuat `.blend`, `sekolah-mentah.glb`, dan gambar diam.
3. Kompresi:

```bash
npx gltf-transform optimize aset-3d/sekolah-mentah.glb public/3d/sekolah.glb --texture-compress webp --prune false --join false --flatten false --instance false --simplify false --palette false
```

4. `npm run cek-3d`

## Susunan kode

- `src/fitur/` aturan bisnis dan API. Setiap API menyebut peran yang boleh memakainya, dan `src/fitur/inti/rute.ts` memeriksanya di satu tempat.
- `src/fitur/hitung.ts` satu-satunya tempat nilai akhir dan kehadiran dihitung.
- `src/app/(publik)`, `src/app/(portal)` halaman. `src/komponen/` komponen bersama. `src/tiga-dimensi/` animasi beranda.
- `prisma/` skema, migrasi, dan data contoh.

## Memasang online: Vercel dan Supabase

| Layanan | Kegunaan | Yang diisi |
|---|---|---|
| Vercel | Menjalankan website di Singapura (`vercel.json`) | Setiap push ke `main` langsung terpasang. Migrasi database dijalankan saat build |
| Supabase | Database dan bucket pribadi `berkas` untuk file | `POSTGRES_*` dan `SUPABASE_*` diisi otomatis oleh sambungan Supabase di Vercel. `SUPABASE_CA` boleh ditambah supaya identitas server database ikut diperiksa |
| Sentry | Laporan error | `NEXT_PUBLIC_SENTRY_DSN` |
| PostHog | Statistik kunjungan | `NEXT_PUBLIC_POSTHOG_KEY` |
| Cloudflare | DNS | CNAME ke alamat dari Vercel, mode "DNS only" |

- Isi laporan ke Sentry dan PostHog dibatasi di `src/pemantau.ts` dan `src/statistik.ts`. Nama, NIS, nilai, isi formulir, token, dan alamat IP tidak dikirim. Bawaan Sentry mengirim semuanya, jadi jangan menghapus `dataCollection` dan `saring`.
- Semua tabel memakai RLS tanpa aturan, supaya tidak bisa dibaca lewat API Supabase. Tabel baru wajib begitu juga, dan `tests/online.test.ts` memeriksanya.
- Vercel menolak kiriman di atas 4,5 MB, jadi file besar dikirim browser langsung ke Supabase lalu diperiksa server.
- `SMTP_URL` dan `EMAIL_PENGIRIM` tetap harus diisi supaya "Lupa kata sandi" bisa mengirim email.
- `npm run salin-online` menyalin isi database dan file di komputer ini ke database online yang masih kosong. Isi `DATABASE_TUJUAN` (Session pooler), `SUPABASE_URL`, dan `SUPABASE_SECRET_KEY` di `.env.online`. File itu tidak ikut ke Git.
- Backup harian di bawah hanya untuk server sendiri. Untuk Supabase, periksa jatah backup di paket yang dipakai sebelum memasukkan data asli.

## Memasang di server sendiri

`Dockerfile`, `compose.yml`, dan `Caddyfile` disiapkan untuk satu VPS dengan 4 vCPU dan RAM 8 GB. Docker tidak ada di komputer pembuatannya, jadi ketiganya **belum pernah dijalankan**. Coba dulu di server percobaan.

1. Isi `.env` di server. Daftarnya ada di `.env.contoh`. Yang wajib: `POSTGRES_PASSWORD`, `DOMAIN`, `SMTP_URL`, `EMAIL_PENGIRIM`, `EMAIL_PENANGGUNG_JAWAB`, dan `BACKUP_KUNCI`.
2. `docker compose up -d --build`
3. Buat akun staf pertama dan kepala sekolah dengan `docker compose exec web npm run buat-akun-awal -- ...`
4. Pasang backup harian di cron server: `0 1 * * * /jalur/proyek/skrip/backup.sh`
5. Daftarkan `https://DOMAIN/api/sehat` di layanan pemantau dari luar. Pemantau bawaan ikut mati kalau seluruh servernya mati.

Website berjalan sebagai tiga proses. Dengan satu proses, 350 pengguna bersamaan membuat antrean belasan detik.

### File unggahan

Tanpa `S3_ENDPOINT`, file disimpan di disk server. Kalau `S3_*` diisi, file disimpan di object storage, dan file pribadi dibuka lewat tautan yang berlaku 5 menit. Bucket harus tertutup. Untuk pindah belakangan, salin isi folder `DIREKTORI_FILE` ke bucket dengan nama file yang sama, lalu isi `S3_*`.

### Backup dan pemulihan

Setiap malam database dan file baru dienkripsi lalu disimpan 30 hari. Isi `BACKUP_S3_*` dengan penyedia lain. Kalau kosong, backup tersimpan di server yang sama dan ikut hilang kalau server rusak. **Simpan `BACKUP_KUNCI` di luar server.** Tanpa kunci itu backup tidak bisa dibuka.

```bash
docker compose exec -T web npm run --silent pulihkan -- db 2026-12-25 > db.dump
docker compose exec -T db pg_restore -U sekolah -d sekolah --clean --if-exists < db.dump
docker compose exec web npm run pulihkan -- file
```

### Pemantauan

Layanan `pantau` memeriksa website setiap menit dan mengirim email ke `EMAIL_PENANGGUNG_JAWAB` kalau:

- website dua kali berturut-turut tidak bisa dibuka, dan saat pulih
- ada error aplikasi, paling sering satu email per jam
- sisa ruang disk di bawah 15%
- tidak ada backup yang berhasil selama 26 jam

## Pemeriksaan otomatis

`.github/workflows/ci.yml` menjalankan pemeriksaan tipe, test, `cek-3d`, build, dan axe di setiap perubahan, serta mencari celah keamanan pustaka setiap Senin. Berkas ini baru berjalan setelah proyek ada di GitHub.

## Yang belum ada atau berbeda dari PRD

- **Belum diuji:** Docker, HP sungguhan, TalkBack atau NVDA, object storage dan SMTP dari penyedia sungguhan, serta `pg_dump` dan `pg_restore`.
- **Uji beban** baru dilakukan di laptop, dengan tiga proses, 1.015 murid, dan 396 ribu baris absensi. Ulangi di server asli dengan `npm run uji-beban`.
- **Batas 300 permintaan per menit** dihitung per proses, jadi dengan tiga proses batas sebenarnya bisa sampai 900.
- **Pengiriman otomatis ke staging dan produksi** belum dibuat karena servernya belum ada.
- **Masa simpan:** daftar data yang habis masa simpannya selalu dihitung langsung di menu Masa simpan dan beranda staf, bukan sebulan sekali. Penghapusan tetap dikonfirmasi staf.
- **Susunan rapor** belum dicocokkan dengan contoh rapor sekolah.
- **Letak ruang kelas, perpustakaan, dan laboratorium** di model 3D masih perkiraan.
