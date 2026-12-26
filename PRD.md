# PRD Website Sekolah Full Stack

Login, murid, guru, staf tata usaha, kepala sekolah, dan animasi 3D gedung sekolah dengan Blender

| | |
|---|---|
| Versi | 1.3. Disesuaikan dengan website yang sudah dibangun. Bedanya dicatat di README.md |
| Tanggal | 25 Desember 2026 |
| Sekolah | SMAN 1 Cikeusal, NPSN 20605228, Jl. Raya Cilayang No. 9, Desa Sukaraja, Kec. Cikeusal, Kab. Serang, Banten |
| Ukuran | 1.000 murid, 50 guru, 28 kelas [ASUMSI 1] |
| Pembaca | Developer atau AI coding agent, pembuat model 3D, kepala sekolah |

**Cara membaca dokumen ini**

- Kode seperti `AUTH-01` menandai satu kebutuhan. Kode yang sama dipakai di peta halaman, daftar API, dan tahap pengerjaan.
- Tanda [ASUMSI] dengan nomor berarti informasinya belum ada dan dipilihkan dulu. Semua asumsi dikumpulkan di bagian 13.
- "Staf" selalu berarti staf tata usaha. "Orang tua/wali" berarti orang tua murid, sedangkan "wali kelas" berarti guru yang memegang satu kelas.
- Kepala sekolah cukup membaca bagian 1, 2, 3, dan 13. Pembuat model 3D cukup membaca bagian 1 dan 7.

**Daftar isi**

1. [Ringkasan](#1-ringkasan)
2. [Ruang lingkup](#2-ruang-lingkup)
3. [Peran dan hak akses](#3-peran-dan-hak-akses)
4. [Kebutuhan fungsional](#4-kebutuhan-fungsional)
5. [Alur utama](#5-alur-utama)
6. [Peta halaman](#6-peta-halaman)
7. [Animasi 3D gedung sekolah](#7-animasi-3d-gedung-sekolah)
8. [Model data](#8-model-data)
9. [Daftar API](#9-daftar-api)
10. [Kebutuhan nonfungsional](#10-kebutuhan-nonfungsional)
11. [Arsitektur dan deployment](#11-arsitektur-dan-deployment)
12. [Tahap pengerjaan](#12-tahap-pengerjaan)
13. [Asumsi, risiko, dan pertanyaan terbuka](#13-asumsi-risiko-dan-pertanyaan-terbuka)

---

## 1. Ringkasan

### 1.1 Keadaan sekarang dan masalahnya

Sekolah sudah punya situs `sman1cikeusal.sch.id` yang berisi berita, pengumuman SPMB, galeri, dan kontak. Menu situs itu menautkan ke Dapodik, e-Rapor, SPPD, Arsip, PPID, dan Piket Guru. Yang belum ada:

- Tempat bagi murid untuk melihat jadwal, nilai, kehadiran, tugas, dan rapor dengan akunnya sendiri.
- Satu data bersama untuk guru, wali kelas, staf, dan kepala sekolah. Absensi dan nilai harian masih dicatat terpisah oleh masing-masing guru [ASUMSI 2].
- Pengajuan surat keterangan tanpa datang ke ruang tata usaha.
- Halaman yang mengenalkan gedung sekolah.

Situs lama juga punya bagian yang rusak saat diperiksa pada 25 Desember 2026: tautan "Sejarah", "Visi & Misi", dan "Struktur Organisasi" di bagian bawah halaman menuju halaman yang tidak ada, dan peta di halaman kontak menunjuk ke Monas, Jakarta.

### 1.2 Tujuan

1. Satu tempat untuk jadwal, absensi, nilai, rapor, tugas, dan surat, dengan hak akses sesuai peran.
2. Rapor yang tersusun otomatis dari nilai dan absensi harian, lalu disetujui kepala sekolah.
3. Halaman publik yang mengajak pengunjung berkeliling gedung sekolah lewat animasi 3D dan tetap ringan di HP.

### 1.3 Ukuran keberhasilan

Angka target di bawah perlu disetujui kepala sekolah [ASUMSI 3].

| Ukuran | Target | Cara mengukur |
|---|---|---|
| Akun dipakai | 100% guru dan 90% murid pernah login dalam 14 hari setelah peluncuran | Waktu login terakhir di tabel `pengguna` |
| Absensi terisi | 95% pertemuan diisi di hari yang sama | Jumlah `pertemuan` yang diisi di tanggalnya dibagi jumlah jadwal hari itu, di luar hari libur |
| Rapor tepat waktu | 100% rapor disetujui sebelum tanggal pembagian | Status `rapor` pada tanggal `semester.tanggal_rapor` |
| Surat cepat terbit | 80% surat keterangan aktif terbit dalam 1 hari kerja | Selisih waktu diajukan dan waktu terbit |
| Beranda cepat | Isi utama terlihat (LCP) dalam 2,5 detik untuk 75% kunjungan dari HP | Data kunjungan nyata lewat web-vitals |

---

## 2. Ruang lingkup

### 2.1 MVP

- Halaman publik pengganti situs lama: beranda dengan animasi 3D, profil, berita, pengumuman, galeri, kontak, dan kebijakan privasi
- Pemindahan isi situs lama dan tautan ke layanan sekolah yang sudah berjalan
- Login untuk empat peran, pengelolaan akun, serta impor dan ekspor Excel
- Data induk: tahun ajaran, kelas, mata pelajaran, pengampu, jadwal, dan hari libur
- Absensi per pertemuan, nilai, dan rapor resmi dengan persetujuan kepala sekolah
- Materi dan tugas
- Surat keterangan aktif
- Pengumuman, dashboard setiap peran, dan laporan PDF
- Persetujuan orang tua/wali, log perubahan, masa simpan data, dan backup harian

### 2.2 Fase berikutnya

| Fitur | Alasan ditunda |
|---|---|
| Login dua langkah untuk staf dan kepala sekolah | Disarankan menjadi pekerjaan pertama setelah MVP, karena akun staf bisa membuka data semua murid |
| Portal orang tua | Butuh akun baru dan pembuktian hubungan orang tua dengan murid |
| Sinkronisasi otomatis dengan Dapodik dan e-Rapor | MVP memakai ekspor Excel (NIL-05 dan DAT-06) |
| Notifikasi WhatsApp | Butuh layanan pihak ketiga dan izin orang tua |
| Aplikasi HP | Website sudah dirancang untuk layar HP |

### 2.3 Tidak dikerjakan

- Pencatatan SPP, karena pendidikan di sekolah ini gratis.
- Pendaftaran murid baru. SPMB berjalan di `spmb.bantenprov.go.id`, jadi website cukup menautkannya dan memuat pengumumannya.
- Pengganti untuk SPPD, Arsip, PPID, dan Piket Guru. Keempatnya tetap berjalan di alamatnya sekarang.
- Ujian online, chat atau kolom komentar, panggilan video, penggajian, keuangan sekolah, dan satu aplikasi untuk beberapa sekolah.

---

## 3. Peran dan hak akses

### 3.1 Daftar peran

| Peran | Jumlah | Login dengan | Tugas utama di website |
|---|---|---|---|
| Murid | 1.000 | NIS | Melihat data belajarnya, mengumpulkan tugas, mengajukan surat |
| Guru | 50 | Email | Mengisi absensi dan nilai, membagikan materi dan tugas |
| Wali kelas | 28 dari 50 guru | Akun guru yang sama | Melengkapi rapor dan mencatat surat izin untuk kelasnya |
| Staf tata usaha | 6 | Email | Mengelola akun, data induk, surat, dan isi situs |
| Kepala sekolah | 1 | Email | Menyetujui rapor dan surat, melihat ringkasan dan laporan |

Wali kelas bukan peran terpisah. Menu wali kelas muncul di akun guru yang ditunjuk pada data kelas. Satu akun hanya punya satu peran [ASUMSI 4].

### 3.2 Matriks hak akses

L = lihat, B = buat, U = ubah, H = hapus, S = setujui atau kembalikan, – = tidak ada akses. Kolom wali kelas berisi hak tambahan di luar hak guru biasa.

| Fitur | Murid | Guru | Wali kelas | Staf | Kepala sekolah |
|---|---|---|---|---|---|
| Akun pengguna | – | – | – | L B U, kecuali akun kepala sekolah | – |
| Profil dan kata sandi sendiri | L U | L U | L U | L U | L U |
| Data pokok murid (nama, NIS, kelas, foto) | L sendiri | L kelas yang diajar | L kelasnya | L B U | L |
| Data lengkap murid (tanggal lahir, agama, alamat, nomor HP, kontak orang tua/wali) | L sendiri | – | L kelasnya | L B U | L |
| NIK murid dan pegawai | L sendiri | L sendiri | L sendiri | L B U | L sendiri |
| Data pegawai | – | – | – | L B U | L |
| Tahun ajaran, kelas, mata pelajaran, pengampu, hari libur | – | L yang diajarnya | L kelasnya | L B U H | L |
| Jadwal | L sendiri | L sendiri | L kelasnya | L B U H | L |
| Absensi | L sendiri | L B U kelas yang diajar | L kelasnya | – | L |
| Surat izin dan sakit | L sendiri | L statusnya saja | L B U H kelasnya | – | L |
| Penilaian, skor, dan deskripsi pengetahuan | L sendiri, setelah terbit | L B U H kelas yang diajar | L kelasnya | – | L |
| Rapor | L sendiri, setelah disetujui | – | L U kelasnya | L setelah disetujui | L S |
| Permintaan koreksi rapor | – | L B untuk nilainya | L B untuk catatan dan kehadiran | – | L S |
| Materi dan tugas | L kelasnya | L B U H miliknya | – | – | L |
| Pengumpulan tugas | L B U sendiri | L, beri skor dan umpan balik | – | – | L |
| Surat keterangan aktif | L B sendiri, batalkan | – | – | L U, teruskan atau tolak | L S |
| Berita, pengumuman publik, galeri, profil sekolah, isi titik 3D | L | L | L | L B U H | L |
| Pengumuman portal | L sesuai sasaran | L sesuai sasaran | L sesuai sasaran | L B U H | L |
| Laporan PDF | – | – | – | L jumlah warga sekolah | L semua |
| Ekspor Excel | – | L nilai mata pelajarannya | – | L data induk | – |
| Log perubahan | – | L riwayat nilainya | – | – | L |
| Pengaturan sekolah | – | – | – | L U | – |

### 3.3 Aturan umum hak akses

- Hak akses diperiksa di server pada setiap permintaan. Menyembunyikan menu hanya untuk kenyamanan.
- Kalau tidak ada aturan yang mengizinkan, permintaan ditolak.
- Tanpa sesi: 401. Peran tidak diizinkan: 403. Data ada tetapi di luar haknya: 404, supaya keberadaan data tidak terbaca.
- Kepala sekolah bisa melihat semua data akademik, tetapi tidak bisa mengubah skor, absensi, atau catatan.
- Staf tidak bisa membuka log perubahan, supaya orang yang paling banyak mengubah data tidak mengawasi dirinya sendiri.

---

## 4. Kebutuhan fungsional

Setiap kebutuhan berisi cerita pengguna, aturan, dan kriteria penerimaan yang bisa diuji.

### 4.1 Login (AUTH)

#### AUTH-01 Login dari satu halaman

Sebagai pengguna, saya ingin login dari satu halaman supaya langsung masuk ke dashboard saya.

**Aturan**
- Kolom pertama berlabel "Email" tanpa keterangan, sesuai permintaan sekolah. Murid masuk dengan mengetik NIS atau email sekolahnya di kolom ini, peran lain memakai email. Huruf besar dan kecil pada email dianggap sama.
- Akun yang tidak ada dan kata sandi yang salah menghasilkan pesan yang sama: "Email atau kata sandi salah".
- Kalau kata sandinya benar tetapi akunnya nonaktif atau persetujuan orang tua/wali belum dicatat, pesannya "Akun belum aktif. Hubungi tata usaha."
- Tujuan setelah login: murid ke `/murid`, guru ke `/guru`, staf ke `/staf`, kepala sekolah ke `/kepsek`.

**Diterima jika**
- Akun contoh setiap peran masuk ke dashboard masing-masing.
- NIS yang tidak terdaftar dan kata sandi yang salah menghasilkan pesan dan kode HTTP yang sama.
- Murid yang membuka `/murid/nilai` sebelum login kembali ke halaman itu setelah login.

#### AUTH-02 Ganti kata sandi saat login pertama

Sebagai pengguna baru, saya ingin mengganti kata sandi awal supaya hanya saya yang mengetahuinya.

**Aturan**
- Kata sandi awal berupa 10 karakter acak tanpa karakter yang mirip (0 dan O, 1 dan l). Bukan tanggal lahir dan bukan NIS.
- Sebelum kata sandi diganti, semua halaman portal mengarah ke `/ganti-kata-sandi` dan API lain menjawab 403 `WAJIB_GANTI_SANDI`.
- Kata sandi baru minimal 8 karakter untuk murid dan 10 karakter untuk peran lain. Kata sandi ditolak kalau sama dengan NIS, email, tanggal lahir, atau kata sandi awal, atau ada di daftar 10.000 kata sandi yang paling sering dipakai.
- Setelah kata sandi diganti, sesi di perangkat lain berakhir.

**Diterima jika**
- Akun baru tidak bisa membuka data apa pun sebelum mengganti kata sandi, termasuk lewat API.
- `12345678` dan NIS sendiri ditolak dengan alasan yang jelas.

#### AUTH-03 Reset kata sandi lewat email

Sebagai guru, staf, atau kepala sekolah, saya ingin mereset kata sandi lewat email supaya tidak perlu menunggu orang lain.

**Aturan**
- Tautan reset berlaku 30 menit dan hanya bisa dipakai sekali.
- Halaman selalu menampilkan "Kalau email terdaftar, tautan sudah dikirim", baik emailnya terdaftar maupun tidak.
- Paling banyak 3 permintaan per jam untuk satu email.

**Diterima jika**
- Tautan yang sudah dipakai atau lewat 30 menit ditolak, dan pengguna diarahkan untuk meminta tautan baru.
- Semua sesi lama berakhir setelah reset.

#### AUTH-04 Reset kata sandi murid oleh staf

Sebagai staf, saya ingin mereset kata sandi murid karena murid tidak punya email di sistem.

**Aturan**
- Staf mencari murid, memeriksa kartu pelajarnya, lalu menekan "Reset kata sandi". Kata sandi awal yang baru tampil satu kali sebagai kartu akun.
- Staf juga bisa mereset satu kelas sekaligus. Hasilnya satu PDF berisi kartu akun semua murid di kelas itu.
- Murid wajib mengganti kata sandi pada login berikutnya (AUTH-02). Setiap reset tercatat di log.

**Diterima jika**
- Kata sandi dan sesi lama langsung tidak berlaku.
- Setelah halaman ditutup, kata sandi awal tidak bisa ditampilkan lagi.

#### AUTH-05 Batas percobaan login

Sebagai pemilik akun, saya ingin tebakan kata sandi dibatasi supaya akun saya aman.

**Aturan**
- Lima kali gagal dalam 15 menit untuk NIS/email yang sama mengunci login itu selama 15 menit.
- Batas per alamat IP adalah 100 kali gagal per 15 menit. Batas ini longgar karena satu lab komputer biasanya memakai satu alamat IP.
- Reset kata sandi membuka kunci.

**Diterima jika**
- Percobaan keenam ditolak dengan 429 walaupun kata sandinya benar, dan pesannya menyebut sisa waktu tunggu.
- NIS yang tidak terdaftar terkunci dengan cara yang sama.

#### AUTH-06 Sesi dan logout

Sebagai pengguna komputer bersama, saya ingin sesi berakhir sendiri supaya data saya tidak dilihat orang berikutnya.

**Aturan**
- Sesi disimpan di database, jadi bisa diputus kapan saja.
- Sesi berakhir setelah 15 menit tanpa gerakan, ketikan, atau sentuhan, untuk semua peran. Pengguna kembali ke halaman login dengan pesan "Sesi Anda telah habis." Tidak ada pilihan "Tetap masuk".
- Satu menit sebelumnya muncul peringatan dengan sisa waktu. Gerakan apa pun membatalkannya. Isian yang belum disimpan hilang kalau pengguna tidak kembali.
- Aktivitas di satu tab berlaku untuk semua tab di browser itu.
- Server menerapkan batasnya sendiri, 17 menit, supaya sesi tetap habis walaupun browser ditutup atau laptop tidur. Selisih 2 menit itu jeda laporan aktivitas dari browser.
- Sesi staf dan kepala sekolah berakhir paling lama 12 jam setelah login, walaupun terus aktif.

**Diterima jika**
- Setelah logout, tombol kembali di browser tidak menampilkan data.
- Sesi akun yang dinonaktifkan ditolak pada permintaan berikutnya.

#### AUTH-07 Hak akses diperiksa di server

Sebagai pemilik data, saya ingin hanya orang yang berhak yang bisa membuka data saya.

**Aturan**
- Setiap permintaan melewati tiga pemeriksaan berurutan: sesi, peran, lalu hubungan pengguna dengan data. Contoh hubungan: guru itu memang mengajar kelas itu pada semester itu.
- Kode jawabannya mengikuti bagian 3.3.

**Diterima jika**
- Test otomatis menjalankan setiap API di bagian 9 tanpa sesi, dengan peran yang salah, dan dengan data di luar haknya. Semuanya ditolak.
- Murid yang mengganti `id` di URL tidak pernah menerima data murid lain.

### 4.2 Kelola akun (AKN)

#### AKN-01 Buat akun satu per satu

Sebagai staf, saya ingin membuat akun bersamaan dengan data orangnya supaya tidak mengisi dua kali.

**Aturan**
- Akun dibuat otomatis saat staf menyimpan data murid atau pegawai baru.
- Akun staf pertama dan akun kepala sekolah dibuat lewat perintah di server, saat instalasi dan saat kepala sekolah berganti. Staf tidak bisa membuat, mereset, menonaktifkan, atau mengubah email akun kepala sekolah, supaya staf tidak bisa memberi dirinya hak menyetujui rapor [ASUMSI 5].
- Akun murid belum bisa dipakai login sampai persetujuan orang tua/wali dicatat (PRV-01).
- Kalau email pegawai diubah, pemberitahuan dikirim ke alamat yang lama.

**Diterima jika**
- NIS atau email yang sudah dipakai ditolak, dan pesannya menyebut kolom yang bermasalah.
- Kartu akun tampil satu kali dan memuat nama, NIS atau email, kata sandi awal, dan alamat login.

#### AKN-02 Impor akun dari Excel

Sebagai staf, saya ingin mengimpor ratusan murid sekaligus supaya awal tahun ajaran tidak habis untuk mengetik.

**Aturan**
- Ada dua template: murid dan pegawai. Paling banyak 1.500 baris atau 5 MB per file.
- Sistem memeriksa semua baris dulu dan menampilkan kesalahan per baris. Data hanya disimpan kalau tidak ada kesalahan sama sekali.
- Kolom NIS, NISN, NIP, dan NIK di template berformat teks, karena Excel menghapus angka nol di depan dan membulatkan angka panjang. NISN yang tidak 10 digit atau NIK yang tidak 16 digit ditolak dengan penjelasan itu.
- Setelah data disimpan, browser langsung mengunduh PDF kartu akun per kelas. PDF ini tidak disimpan di server. Kalau unduhannya gagal, staf memakai reset satu kelas (AUTH-04).

| Template | Kolom wajib | Kolom opsional |
|---|---|---|
| Murid | `nis`, `nama_lengkap`, `jenis_kelamin` (L/P), `tanggal_lahir`, `kelas`, `nama_wali`, `telepon_wali` | `nisn`, `nik`, `tempat_lahir`, `agama`, `alamat`, `no_hp`, `tanggal_persetujuan_wali` |
| Pegawai | `nama_lengkap`, `email`, `peran` (guru atau staf) | `nip`, `nuptk`, `nik`, `agama`, `jenis_kelamin`, `telepon`, `jabatan` |

**Diterima jika**
- File berisi 1.000 murid selesai disimpan dalam 90 detik di server produksi.
- File dengan satu baris salah tidak menyimpan apa pun. Pesannya menyebut nomor baris, kolom, dan alasannya.

#### AKN-03 Nonaktifkan akun

Sebagai staf, saya ingin menonaktifkan akun orang yang sudah tidak di sekolah.

**Aturan**
- Akun tidak dihapus supaya riwayat nilai dan log tetap punya nama.
- Staf tidak bisa menonaktifkan akunnya sendiri atau akun staf terakhir yang masih aktif.
- Murid berstatus pindah atau keluar langsung tidak bisa login. Murid yang lulus masih bisa login selama 90 hari untuk mengunduh rapor [ASUMSI 6].

**Diterima jika**
- Sesi akun berakhir pada permintaan berikutnya setelah akun dinonaktifkan.
- Murid yang lulus 91 hari lalu tidak bisa login.

### 4.3 Data induk (DAT)

#### DAT-01 Tahun ajaran, semester, dan hari libur

Sebagai staf, saya ingin mengatur kalender sekolah supaya jadwal dan nilai masuk ke semester yang benar.

**Aturan**
- Hanya satu tahun ajaran dan satu semester yang aktif.
- Setiap semester menyimpan bobot nilai. Bobot awal: tugas 30%, ulangan 30%, tengah semester 20%, akhir semester 20%. Totalnya harus 100% [ASUMSI 7].
- Bobot tidak bisa diubah setelah ada rapor yang diajukan di semester itu.
- Semester yang sudah lewat hanya bisa dibaca, kecuali lewat koreksi rapor (RPR-05).
- Hari libur tidak menghasilkan daftar absensi.

**Diterima jika**
- Bobot dengan total 95% ditolak.
- Mengaktifkan semester baru tidak mengubah data semester lama.

#### DAT-02 Kelas dan anggotanya

Sebagai staf, saya ingin mengatur kelas, wali kelas, dan muridnya.

**Aturan**
- Kelas reguler tingkat X, XI, dan XII terbagi menjadi jurusan IPA dan IPS, misalnya X IPA 1 dan X IPS 1. Jurusan wajib diisi saat kelas dibuat.
- Ada dua jenis kelas. Kelas reguler seperti X IPA 1, dan kelas pilihan untuk mata pelajaran pilihan di tingkat XI dan XII yang anggotanya bisa berasal dari beberapa kelas reguler [ASUMSI 8].
- Seorang murid punya tepat satu kelas reguler pada satu waktu dan boleh ikut beberapa kelas pilihan.
- Kelas reguler punya satu wali kelas. Seorang guru hanya bisa menjadi wali satu kelas per tahun ajaran.
- Nomor absen diisi otomatis menurut abjad dan bisa diubah staf.
- Pindah kelas di tengah tahun dicatat dengan tanggal mulai. Riwayat di kelas lama tetap ada.

**Diterima jika**
- Murid kelas X-1 tidak bisa dimasukkan ke X-2 tanpa proses pindah kelas.
- Murid kelas XI-1 dan XI-2 bisa berada di kelas pilihan yang sama.

#### DAT-03 Mata pelajaran dan pengampu

Sebagai staf, saya ingin menentukan guru setiap mata pelajaran supaya hak mengisi nilai dan absensi mengikuti otomatis.

**Aturan**
- Setiap jurusan punya 15 mata pelajaran. Sembilan sama untuk semua: Pendidikan Agama dan Budi Pekerti, PPKn, Bahasa Indonesia, Matematika Wajib, Sejarah Indonesia, Bahasa Inggris, Seni Budaya, PJOK, dan PKWU. IPA ditambah Matematika Peminatan, Biologi, Fisika, dan Kimia. IPS ditambah Geografi, Sejarah Peminatan, Sosiologi, dan Ekonomi. Keduanya ditambah Bahasa Inggris Lintas Minat dan Bahasa Arab. Daftarnya terisi saat pemasangan dan bisa diubah staf.
- Satu pengampu berarti satu guru untuk satu mata pelajaran di satu kelas pada satu semester.
- Setiap mata pelajaran punya batas tuntas. Nilai awalnya 75 [ASUMSI 7].
- Kalau guru diganti di tengah semester, guru baru melihat semua nilai dan absensi yang sudah ada. Guru lama kehilangan akses.

**Diterima jika**
- Satu kelas tidak bisa punya dua pengampu untuk mata pelajaran yang sama pada semester yang sama.
- Guru lama mendapat 404 saat membuka nilai kelas itu.

#### DAT-04 Data murid dan pegawai

Sebagai staf, saya ingin mencari dan memperbarui data orang dengan cepat.

**Aturan**
- Pencarian memakai nama, NIS, atau NIP, dengan penyaring kelas dan status.
- Status murid: aktif, lulus, pindah, atau keluar, masing-masing dengan tanggalnya.
- NIS juga menjadi nama login murid. Mengubah NIS mengubah keduanya dalam satu kali simpan.
- Email murid tidak disimpan, tetapi dibentuk dari NIS: `{nis}@student.smansal.sch.id`. Website tidak mengirim email ke alamat ini.
- NIK hanya terlihat oleh pemiliknya dan staf. Nilainya tidak ditulis di log perubahan.
- Di data kepala sekolah, staf hanya bisa mengisi NIK, agama, dan nomor HP.
- Wali kelas bisa melihat data lengkap dan kontak orang tua/wali murid di kelasnya, tanpa tombol ubah.
- Setiap perubahan tercatat di log.

**Diterima jika**
- Hasil pencarian dari 1.000 murid tampil dalam 1 detik.
- Setelah NIS diubah, murid login dengan NIS baru dan NIS lama ditolak.

#### DAT-05 Naik kelas massal

Sebagai staf, saya ingin memindahkan satu kelas sekaligus di awal tahun ajaran.

**Aturan**
- Staf memilih kelas asal. Sistem menampilkan keputusan wali kelas untuk setiap murid (naik, tinggal, atau lulus), lalu staf memilih kelas tujuannya.
- Proses ini hanya bisa dijalankan kalau semua rapor semester genap kelas itu sudah disetujui.

**Diterima jika**
- Kelas berisi 36 murid selesai dipindahkan dalam satu kali simpan.
- Murid dengan keputusan lulus berubah status menjadi lulus dan tidak masuk kelas baru.

#### DAT-06 Ekspor Excel

Sebagai staf, saya ingin mengekspor data untuk keperluan laporan ke luar sekolah.

**Aturan**
- Data yang bisa diekspor: murid, pegawai, kelas, dan jadwal.
- Setiap ekspor tercatat di log karena berisi data pribadi.

**Diterima jika**
- NISN yang diawali angka nol tetap utuh saat file dibuka di Excel.
- Log mencatat siapa yang mengekspor, kapan, dan berapa baris.

### 4.4 Jadwal (JDW)

#### JDW-01 Susun jadwal

Sebagai staf, saya ingin menyusun jadwal tanpa bentrok.

**Aturan**
- Satu jadwal berisi hari, jam mulai, jam selesai, pengampu, dan ruang.
- Sekolah masuk Senin sampai Jumat. Jadwal di luar jam masuk atau yang melewati istirahat ditolak.
- Jam sekolah diatur staf di `/staf/jam-sekolah`, terpisah untuk Senin–Kamis dan Jumat, dan berlaku mulai hari Senin yang dipilih. Jadwal semua kelas ikut bergeser dengan urutan yang sama. Jadwal dan absensi sebelum tanggal itu tidak berubah. Kalau jumlah jam masuk di satu hari berubah, jadwal hari itu tidak digeser dan ditandai "Di luar jam sekolah" bila perlu diatur.
- Jam sekolah awal:

  | Hari | Masuk | Istirahat |
  |---|---|---|
  | Senin–Kamis | 07.30–09.30, 10.00–12.00, 13.00–15.00 | 09.30–10.00, 12.00–13.00 |
  | Jumat | 07.30–10.00, 10.30–11.45 | 10.00–10.30 |

- Sistem menolak jadwal yang bentrok untuk kelas, guru, atau ruang yang sama. Untuk kelas pilihan, sistem juga memeriksa bentrok dengan jadwal kelas reguler para anggotanya.
- Perubahan jadwal berlaku mulai tanggal yang dipilih. Absensi yang sudah terisi tidak berubah.

**Diterima jika**
- Guru yang mengajar X-1 pukul 07.30–08.30 tidak bisa dijadwalkan di X-2 pukul 08.00–09.00, dan pesannya menyebut jadwal yang bentrok.
- Jadwal 07.30–08.30 dan 08.30–09.30 tidak dianggap bentrok.

#### JDW-02 Lihat jadwal

Sebagai murid atau guru, saya ingin melihat jadwal hari ini dari HP.

**Aturan**
- Murid melihat jadwal kelas reguler dan kelas pilihannya dalam satu tampilan. Guru melihat jadwal mengajarnya.
- Kalender mingguan menampilkan Senin sampai Jumat, pukul 07 sampai 16, dengan jam istirahat yang diarsir dan ditulis.
- Tampilan daftar (List View) memuat kode jadwal 10 angka di setiap pelajaran: dua angka tahun, satu angka semester, dan tujuh angka nomor pelajaran. Kode ini bisa dicari.
- Di HP, satu layar menampilkan satu hari dan hari ini terbuka lebih dulu.

**Diterima jika**
- Murid dengan dua kelas pilihan melihat semua pelajarannya urut jam.
- Hari libur tampil dengan keterangannya.

### 4.5 Absensi (ABS)

#### ABS-01 Isi absensi per pertemuan

Sebagai guru, saya ingin mengisi absensi dari HP di awal pelajaran supaya tidak perlu merekap ulang.

**Aturan**
- Daftar pertemuan hari ini dibuat dari jadwal. Semua murid awalnya berstatus hadir, jadi guru hanya mengubah yang tidak hadir.
- Status: hadir, sakit, izin, alpa.
- Murid yang punya surat di tanggal itu (ABS-03) langsung terisi sakit atau izin.
- Absensi bisa diisi mulai 15 menit sebelum pelajaran sampai semester berakhir. Murid yang rapornya sudah diajukan dilewati, dan murid lain di kelas itu tetap dicatat. Pengisian setelah hari pelajaran diberi label "diisi terlambat".
- Guru bisa menandai pertemuan "tidak terlaksana", misalnya karena acara sekolah. Pertemuan ini tidak dihitung di rekap kehadiran.

**Diterima jika**
- Kalau semua murid hadir, guru selesai dalam dua ketukan dari dashboard: buka pertemuan, lalu Simpan.
- Kalau koneksi putus saat menyimpan, pilihan guru tetap ada di layar dan bisa dikirim ulang.
- Guru tidak bisa membuka absensi kelas yang tidak diajarnya.

#### ABS-02 Koreksi absensi

Sebagai guru, saya ingin memperbaiki absensi yang salah.

**Aturan**
- Guru bisa mengubah absensi pertemuannya sendiri selama rapor murid itu masih draf atau dikembalikan.
- Setiap perubahan mencatat status lama, status baru, siapa yang mengubah, dan kapan.

**Diterima jika**
- Perubahan setelah rapor diajukan ditolak dengan 409 `ABSENSI_TERKUNCI`.
- Perubahan alpa menjadi hadir terlihat di log.

#### ABS-03 Catat surat izin dan sakit

Sebagai wali kelas, saya ingin mencatat surat izin atau surat dokter supaya murid tidak tercatat alpa [ASUMSI 9].

**Aturan**
- Wali kelas mengisi nama murid, jenis (sakit atau izin), tanggal mulai dan selesai, keterangan, dan foto surat kalau ada.
- Surat mengubah status alpa menjadi sakit atau izin untuk semua pertemuan pada rentang tanggal itu. Catatan asli guru tidak diubah. Status akhirnya dihitung saat ditampilkan.
- Kalau guru sudah mencatat hadir, statusnya tetap hadir.
- Surat tidak bisa ditambah, diubah, atau dihapus setelah rapor murid itu diajukan.
- Foto surat hanya bisa dibuka murid itu, wali kelasnya, dan kepala sekolah, karena bisa memuat data kesehatan.

**Diterima jika**
- Surat sakit tiga hari yang dicatat belakangan mengubah semua alpa pada tiga hari itu menjadi sakit di rekap.
- Kalau surat dihapus, status kembali ke catatan asli guru.
- Guru mata pelajaran melihat status "Sakit" tanpa bisa membuka foto suratnya.

#### ABS-04 Rekap kehadiran

Sebagai murid, wali kelas, atau kepala sekolah, saya ingin melihat rekap kehadiran tanpa menghitung sendiri.

**Aturan**
- Persentase kehadiran = jumlah pertemuan hadir ÷ jumlah pertemuan yang sudah diisi × 100, dengan satu angka di belakang koma.
- Untuk rapor, satu hari dihitung tidak hadir kalau murid tidak hadir di semua pertemuan yang terisi hari itu. Kalau statusnya campuran, yang dipakai adalah sakit, lalu izin, lalu alpa [ASUMSI 10].
- Murid yang hadir di sebagian pertemuan dihitung hadir di rapor, tetapi pelajaran yang terlewat tetap tampil di rekap wali kelas.

**Diterima jika**
- Murid dengan 19 kali hadir dari 20 pertemuan tampil 95,0%.
- Murid yang alpa di 2 dari 5 pertemuan pada satu hari tidak menambah hari alpa di rapor.
- Angka di halaman murid, halaman wali kelas, dan rapor sama.

#### ABS-05 RPS dan jurnal pertemuan

Sebagai guru dan murid, kami ingin melihat rencana pelajaran dan catatan setiap pertemuan di satu tempat.

**Aturan**
- RPS berisi materi (capaian pembelajaran, materi, serta metode penyampaian dan alokasi waktu yang boleh dikosongkan), evaluasi aspek, dan referensi. Hanya guru pengampu yang mengubahnya. RPS bisa disalin ke kelas lain dengan mata pelajaran yang sama.
- Di jurnal, guru menekan status setiap murid: hadir, izin, sakit, atau tanpa alasan. Setiap klik langsung tersimpan dan terlihat di akun murid dalam beberapa detik. Aturan tanggal, surat, dan rapor terkunci sama dengan ABS-01 dan ABS-02.
- Setelah semua murid diabsen, satu murid di kelas itu mengetik topik yang dibahas, memilih materi dari RPS, lalu memvalidasi pertemuannya. Topik dan RPS materi wajib diisi, jadi pertemuan yang RPS-nya belum dibuat guru tidak bisa divalidasi. Validasi tidak mengubah absensi dan tidak bisa dibatalkan. Siapa yang memvalidasi tercatat di log, tetapi tidak ditampilkan di jurnal.
- Guru boleh mengisi topik lebih dulu, dan bisa memperbaikinya kapan saja. Murid tidak bisa mengubah topik setelah pertemuan divalidasi.
- Peserta dan rekap jurnal hanya menghitung pertemuan yang sudah divalidasi. Hanya guru yang diberi tahu pertemuan mana yang belum divalidasi, dan guru tetap bisa mengabsen pertemuan lain. Rekap wali kelas dan rapor tetap memakai semua absensi guru, supaya tidak bergantung pada validasi murid.
- Guru bisa mengabsen dengan QR dari tab Peserta. QR baru muncul setelah guru menekan tombolnya, dan selama itu saja murid melihat tombol Scan QR absensi. Memindainya mencatat murid itu hadir.
- Kode QR berganti setiap 15 detik, hanya berlaku untuk murid kelas itu, dan mati saat guru menutupnya atau paling lama 20 detik setelah halamannya tertutup. Status yang sudah diisi guru tidak diganti QR. Kamera browser hanya bisa dipakai di alamat https.
- Guru bisa menulis keterangan untuk setiap murid di jurnal, setelah statusnya dipilih.
- Peserta dan jurnal hanya menampilkan nama, tanpa NIS, untuk murid dan guru. Di jurnal ditambah status dan keterangannya. NIS teman sekelas tidak pernah dikirim ke akun murid. Di Rekap jurnal, hanya guru yang melihat NIS. Surat izin tidak pernah tampil ke teman sekelas.

**Diterima jika**
- Murid tidak bisa mengubah absensi, dan murid kelas lain mendapat 404.
- Dua klik yang bersamaan sama-sama tersimpan.

### 4.6 Nilai (NIL)

#### NIL-01 Penilaian dan skor

Sebagai guru, saya ingin mencatat skor setiap penilaian di satu tabel.

**Aturan**
- Penilaian berisi judul, kategori (tugas, ulangan, tengah semester, akhir semester), tanggal, dan pilihan dihitung ke nilai akhir atau tidak.
- Yang dihitung ke nilai akhir hanya penilaian sumatif. Latihan dan tugas formatif ditandai tidak dihitung.
- Skor 0–100 dengan paling banyak dua angka di belakang koma. Skor kosong berbeda dari 0.
- Murid yang tidak wajib ikut, misalnya murid pindahan, ditandai "dikecualikan".
- Guru bisa menempel satu kolom skor dari Excel. Sistem menampilkan pasangan nama dan skor dulu sebelum menyimpan.
- Murid belum bisa melihat skor sampai guru menekan "Terbitkan".

**Diterima jika**
- Skor 101, -1, dan 80,123 ditolak tanpa menghapus isian lain.
- Menempel 36 skor mengisi 36 murid sesuai urutan nomor absen.
- Skor yang belum diterbitkan tidak ada di jawaban API untuk murid.

#### NIL-02 Nilai akhir dihitung otomatis

Sebagai guru, saya ingin nilai akhir dihitung sistem supaya tidak ada salah rumus.

**Aturan**
- Rata-rata setiap kategori dikalikan bobotnya, dijumlahkan, lalu dibagi total bobot kategori yang punya skor. Penilaian yang tidak dihitung dan skor yang dikecualikan tidak ikut.
- Hasilnya dibulatkan ke bilangan bulat terdekat. Pecahan 0,5 dibulatkan ke atas. Perhitungan memakai tipe desimal, bukan floating point, supaya 77,5 selalu menjadi 78.
- Guru tidak bisa mengetik nilai akhir langsung.

Contoh dengan bobot 30/30/20/20: rata-rata tugas 80, ulangan 75, tengah semester 70, akhir semester 85. Hasilnya 24 + 22,5 + 14 + 17 = 77,5, dibulatkan menjadi 78.

**Diterima jika**
- Contoh di atas menghasilkan 78 di layar guru, rapor, dan ekspor.
- Mengubah satu skor langsung memperbarui nilai akhir sementara di layar guru.

#### NIL-03 Riwayat perubahan nilai

Sebagai kepala sekolah, saya ingin setiap perubahan nilai tercatat supaya bisa ditelusuri.

**Aturan**
- Setiap perubahan menyimpan skor lama, skor baru, siapa yang mengubah, dan kapan.
- Setelah penilaian diterbitkan, alasan perubahan wajib diisi.
- Riwayat bisa dilihat guru pengampu dan kepala sekolah. Tidak ada yang bisa mengubah atau menghapusnya.

**Diterima jika**
- Mengubah skor 70 menjadi 75 pada penilaian yang sudah terbit tanpa alasan ditolak.
- Riwayat menampilkan semua perubahan urut waktu.

#### NIL-04 Murid melihat nilai

Sebagai murid, saya ingin melihat nilai setiap mata pelajaran.

**Aturan**
- Menu Nilai hanya berisi mata pelajaran, guru, nilai akhir, dan nilai rata-rata semester. Skor per tugas dan ulangan tidak ditampilkan di menu ini. Semesternya mengikuti menu semester di bilah atas.
- Nilai akhir tampil setelah rapor disetujui.
- Riwayat akademik di profil murid berurutan dari semester pertama. Nilai per mata pelajaran diambil dari rapor versi terbaru, dan nilai rata-rata semester dibulatkan satu angka di belakang koma.
- Beranda murid menampilkan grafik tren indeks nilai, yaitu nilai rata-rata setiap semester yang rapornya sudah disetujui.
- Tidak ada peringkat atau perbandingan dengan murid lain.

**Diterima jika**
- Sebelum rapor disetujui, kolom nilai akhir berisi "Menunggu rapor".
- Murid tidak bisa menemukan nama atau skor murid lain di jawaban API.

#### NIL-05 Ekspor nilai untuk e-Rapor

Sebagai guru, saya ingin mengunduh nilai akhir ke Excel supaya e-Rapor tetap terisi tanpa mengetik ulang.

Rapor resmi untuk murid diterbitkan dari website ini. e-Rapor tetap diisi karena sekolah yang memakainya untuk PDSS mendapat tambahan kuota SNBP 5% dari kuota dasarnya [ASUMSI 11].

**Aturan**
- File berisi NISN, nama, nilai pengetahuan, nilai praktik, dan deskripsi keduanya untuk satu mata pelajaran di satu kelas.
- Susunan kolom mengikuti template e-Rapor yang dipakai sekolah (pertanyaan terbuka 1).

**Diterima jika**
- Jumlah baris sama dengan jumlah murid aktif di kelas itu.
- Nilai akhir di file sama dengan nilai akhir di layar guru.

### 4.7 Rapor (RPR)

#### RPR-01 Guru menandai nilai selesai

Sebagai guru, saya ingin memberi tahu wali kelas bahwa nilai mata pelajaran saya sudah lengkap.

**Aturan**
- Tombol "Tandai selesai" aktif kalau tiga syarat terpenuhi: setiap kategori yang berbobot punya minimal satu penilaian yang dihitung, ada minimal satu penilaian praktik yang dihitung, dan setiap murid punya skor atau tanda dikecualikan.
- Nilai pengetahuan memakai bobot semester. Nilai praktik adalah rata-rata penilaian berkategori praktik dan tidak masuk nilai pengetahuan. Beranda, tren, dan riwayat akademik memakai nilai pengetahuan.
- Predikat: A 90–100, B 83–89, C dari KKM sampai 82, D di bawah KKM. Deskripsi terisi kalimat baku sesuai predikat. Guru boleh mengganti deskripsi pengetahuan murid tertentu (20–300 karakter).
- Yang belum lengkap ditampilkan sebagai daftar nama murid dan penilaiannya.
- Selama rapor seorang murid masih draf atau dikembalikan, skornya masih bisa diubah.

**Diterima jika**
- Satu skor kosong membuat tombol tidak aktif dan nama muridnya muncul di daftar.
- Wali kelas melihat status selesai atau belum untuk setiap mata pelajaran yang diikuti murid di kelasnya, termasuk mata pelajaran pilihan.

#### RPR-02 Wali kelas melengkapi dan mengajukan rapor

Sebagai wali kelas, saya ingin melengkapi catatan lalu mengajukan rapor satu kelas sekaligus.

**Aturan**
- Nilai, predikat, deskripsi, prestasi di semester itu, dan jumlah hari tidak hadir terisi otomatis.
- Wali kelas mengisi sikap spiritual dan sikap sosial (predikat A–D dan deskripsi 20–500 karakter, dengan kalimat baku yang bisa diubah), ekstrakurikuler (0–3 kegiatan dengan nilai A–D dan deskripsi), catatan (20–500 karakter), dan pada semester genap keputusan naik, tinggal, atau lulus [ASUMSI 12].
- Rapor bisa diajukan satu kelas sekaligus atau per murid. Rapor yang belum lengkap tidak ikut terkirim dan alasannya ditampilkan.
- Kalau masih ada pertemuan yang belum diisi absensinya, sistem menampilkan jumlahnya sebelum rapor diajukan.
- Setelah diajukan, skor, absensi, dan catatan murid itu terkunci.

**Diterima jika**
- Rapor murid yang masih punya mata pelajaran belum selesai tidak bisa diajukan, dan sistem menyebut mata pelajarannya.
- Mengubah skor murid yang rapornya sudah diajukan ditolak dengan 409 `NILAI_TERKUNCI`.

#### RPR-03 Kepala sekolah menyetujui atau mengembalikan rapor

Sebagai kepala sekolah, saya ingin memeriksa dan menyetujui rapor per kelas.

**Aturan**
- Persetujuan dilakukan per kelas, karena menyetujui 1.000 rapor satu per satu tidak masuk akal. Kepala sekolah tetap bisa membuka rapor setiap murid dan mengembalikan murid tertentu dengan alasan.
- Saat disetujui, sistem menyimpan salinan lengkap isi rapor sebagai versi 1, termasuk nama wali kelas dan kepala sekolah saat itu. Salinan ini tidak berubah walaupun data lain diperbarui.

**Diterima jika**
- Menyetujui 36 rapor selesai dalam 10 detik. Kalau satu gagal, semuanya batal.
- Mengembalikan rapor tanpa alasan ditolak.
- Nama murid yang diperbaiki bulan berikutnya tidak mengubah isi PDF versi 1.

#### RPR-04 Murid melihat dan mengunduh rapor

Sebagai murid, saya ingin mengunduh rapor saya.

**Aturan**
- Murid hanya melihat rapor yang sudah disetujui, yaitu versi terbarunya.
- Susunan PDF mengikuti rapor cetak sekolah, empat halaman A4 per semester: B Pengetahuan dan Keterampilan dalam kelompok A, B, dan C beserta tabel interval predikat; deskripsi; lalu C Ekstrakurikuler, D Prestasi, E Ketidakhadiran, F Catatan Wali Kelas, G Tanggapan Orang Tua, dan tanda tangan; terakhir A Sikap. Nomor halaman melanjutkan buku rapor, mulai halaman 5 di kelas X semester ganjil [ASUMSI].
- Rapor ini adalah rapor resmi sekolah. Setiap PDF memuat identitas sekolah dan murid, NISN, isi RPR-02, tempat dan tanggal, serta ruang tanda tangan orang tua/wali, wali kelas, dan kepala sekolah.
- Staf mencetak rapor untuk ditandatangani dan dicap. Unduhan murid berupa salinan digital dengan isi yang sama.
- PDF berukuran A4 dengan nama `Rapor_{NIS}_{tahun}_{semester}_v{versi}.pdf`.
- Staf bisa membuka dan mencetak rapor yang sudah disetujui, per murid atau satu kelas sekaligus, tetapi tidak bisa melihat skor per penilaian [ASUMSI 13].

**Diterima jika**
- Sebelum disetujui, halaman rapor menampilkan "Rapor belum terbit" tanpa angka apa pun.
- Susunan rapor sudah disetujui kepala sekolah dan sesuai panduan kementerian yang berlaku sebelum rapor pertama terbit.
- PDF satu murid siap dalam 3 detik, dan PDF satu kelas siap dalam 30 detik.

#### RPR-05 Koreksi setelah rapor terkunci

Sebagai guru, saya ingin memperbaiki nilai yang salah walaupun rapor sudah disetujui.

**Aturan**
- Guru mata pelajaran mengajukan koreksi untuk nilainya. Wali kelas mengajukan koreksi untuk catatan dan kehadiran. Alasannya wajib diisi.
- Kalau kepala sekolah menyetujui, hanya rapor murid itu yang dibuka, dan hanya bagian yang diminta yang bisa diubah.
- Setelah diperbaiki, wali kelas mengajukan ulang dan kepala sekolah menyetujui lagi. Hasilnya versi 2. Versi 1 tetap disimpan dengan tanda "digantikan versi 2".
- Selama proses koreksi, murid tetap melihat versi 1.
- Koreksi juga bisa diajukan untuk semester yang sudah lewat.

**Diterima jika**
- Koreksi Matematika untuk satu murid tidak membuka mata pelajaran lain atau murid lain.
- Setelah versi 2 terbit, murid melihat keterangan "Diperbarui pada" beserta tanggalnya.

### 4.8 Materi dan tugas (TGS)

#### TGS-01 Bagikan materi

Sebagai guru, saya ingin membagikan materi ke kelas yang saya ajar.

**Aturan**
- Satu materi berisi judul, deskripsi, dan satu file atau satu tautan `https`.
- File yang diterima: PDF, DOCX, PPTX, XLSX, JPG, dan PNG, paling besar 20 MB.

**Diterima jika**
- Murid hanya melihat materi dari kelas reguler dan kelas pilihannya.
- File `.exe` yang diganti namanya menjadi `.pdf` ditolak, karena yang diperiksa adalah isi filenya.

#### TGS-02 Buat tugas

Sebagai guru, saya ingin memberi tugas dengan batas waktu yang jelas.

**Aturan**
- Tugas berisi judul, instruksi, lampiran opsional, batas waktu, pilihan menerima pengumpulan terlambat, dan pilihan dihitung ke nilai akhir.
- Setiap tugas otomatis menjadi satu penilaian kategori tugas, jadi skornya hanya disimpan di satu tempat.
- Tugas yang sudah punya pengumpulan tidak bisa dihapus.

**Diterima jika**
- Tugas baru langsung muncul di dashboard murid kelas itu.
- Batas waktu di masa lalu ditolak.

#### TGS-03 Kumpulkan tugas

Sebagai murid, saya ingin mengumpulkan tugas dari HP, termasuk foto pekerjaan tulis tangan.

**Aturan**
- Murid mengunggah 1–5 file (PDF, DOCX, JPG, atau PNG, paling besar 10 MB per file) dan catatan opsional.
- Murid bisa mengganti isinya sampai batas waktu, selama belum diberi skor.
- Waktu pengumpulan memakai jam server. Pengumpulan setelah batas waktu diberi label "Terlambat" atau ditolak, sesuai pilihan guru.

**Diterima jika**
- Kalau satu dari lima file gagal terunggah, murid cukup mengulang file itu.
- Tugas dengan batas 23.59 ditolak pada pukul 00.00 kalau guru tidak menerima keterlambatan.

#### TGS-04 Nilai tugas

Sebagai guru, saya ingin memberi skor dan umpan balik dari satu halaman.

**Aturan**
- Guru melihat siapa yang sudah, terlambat, dan belum mengumpulkan.
- Skor mengikuti aturan NIL-01 dan NIL-03. Umpan balik paling panjang 1.000 karakter.

**Diterima jika**
- Skor tugas langsung muncul di tabel nilai tanpa diketik ulang.
- Murid melihat skor dan umpan balik setelah guru menerbitkannya.

### 4.9 Surat keterangan aktif (SRT)

#### SRT-01 Murid mengajukan surat

Sebagai murid, saya ingin mengajukan surat keterangan aktif tanpa datang ke ruang tata usaha.

**Aturan**
- Murid mengisi keperluan surat (10–200 karakter), misalnya "Syarat beasiswa".
- Hanya boleh ada satu pengajuan yang sedang diproses per murid. Pengajuan bisa dibatalkan selama staf belum meneruskannya.

**Diterima jika**
- Pengajuan kedua ditolak selama pengajuan pertama belum selesai.
- Murid melihat status dan alasan penolakan kalau ada.

#### SRT-02 Staf memproses pengajuan

Sebagai staf, saya ingin memeriksa pengajuan lalu meneruskannya ke kepala sekolah.

**Aturan**
- Staf melihat data murid dan statusnya, memperbaiki kalimat keperluan kalau perlu, lalu memilih "Teruskan" atau "Tolak" dengan alasan.
- Surat hanya bisa diteruskan untuk murid berstatus aktif.

**Diterima jika**
- Menolak tanpa alasan tidak bisa dilakukan.
- Pengajuan yang menunggu lebih dari 1 hari kerja tampil paling atas dengan tanda "Lewat waktu".

#### SRT-03 Kepala sekolah menyetujui surat

Sebagai kepala sekolah, saya ingin menyetujui surat dari HP atau laptop.

**Aturan**
- Pilihannya "Setujui" atau "Kembalikan ke staf" dengan alasan.
- Saat disetujui, sistem memberi nomor surat berurutan per tahun, membuat PDF, dan menambahkan kode QR untuk memeriksa keasliannya. Nomor yang sudah dipakai tidak dipakai lagi.
- Kode QR ini bukan tanda tangan elektronik tersertifikasi. Kalau penerima surat meminta tanda tangan basah, staf mencetak suratnya lalu memintakan tanda tangan dan cap [ASUMSI 14].

**Diterima jika**
- Dua surat yang disetujui bersamaan mendapat nomor yang berbeda.
- PDF memuat nomor, nama, NIS, kelas, keperluan, tanggal, nama kepala sekolah, dan kode QR.

#### SRT-04 Periksa keaslian surat

Sebagai penerima surat, saya ingin memastikan surat ini benar dari sekolah.

**Aturan**
- Kode QR membuka `/verifikasi/{kode}` tanpa login. Kodenya acak minimal 128 bit, jadi tidak bisa ditebak.
- Halaman menampilkan nomor surat, nama murid, jenis surat, tanggal terbit, dan status. Halaman ini tidak masuk mesin pencari.

**Diterima jika**
- Kode yang salah menampilkan "Surat tidak ditemukan".
- Halaman tidak menampilkan NIS, alamat, atau tanggal lahir.

### 4.10 Konten situs dan pengumuman (KNT)

#### KNT-01 Berita

Sebagai staf, saya ingin menerbitkan berita sekolah di halaman publik.

**Aturan**
- Berita berisi judul, ringkasan, isi, dan gambar utama dengan teks alternatif. Statusnya draf atau terbit.
- Kalau ada murid yang wajahnya terlihat jelas, staf harus mencentang bahwa orang tua/walinya sudah mengizinkan foto dipublikasikan (PRV-01).

**Diterima jika**
- Draf tidak bisa dibuka publik walaupun alamatnya diketahui.
- Berita tanpa teks alternatif gambar tidak bisa diterbitkan.

#### KNT-02 Pengumuman

Sebagai staf, saya ingin mengirim pengumuman hanya ke orang yang perlu.

**Aturan**
- Sasaran: publik, semua pengguna portal, peran tertentu, atau kelas tertentu. Pengumuman publik, misalnya SPMB, tampil di `/pengumuman` tanpa login. Pengumuman punya tanggal mulai dan tanggal selesai.

**Diterima jika**
- Pengumuman untuk kelas X-1 tidak terlihat oleh murid X-2.
- Pengumuman hilang dari dashboard sehari setelah tanggal selesainya.

#### KNT-03 Profil, galeri, kontak, dan isi titik 3D

Sebagai staf, saya ingin mengubah isi situs tanpa bantuan developer.

**Aturan**
- Staf bisa mengubah sejarah, visi dan misi, kontak, foto galeri, serta nama, deskripsi (paling panjang 200 karakter), dan foto keempat area di animasi 3D.

**Diterima jika**
- Perubahan tampil di halaman publik dalam 1 menit.
- Mengganti foto perpustakaan tidak membutuhkan ekspor ulang dari Blender.

#### KNT-05 Prestasi murid

Sebagai staf, saya ingin mencatat prestasi murid supaya semua murid melihatnya.

**Aturan**
- Setiap catatan berisi murid, peringkat, lomba atau kegiatan, tingkat (sekolah sampai internasional), dan tanggal.
- Prestasi tampil di beranda murid, dari yang terbaru, dengan nama, sebutan siswa atau siswi, dan kelas. NIS tidak ikut tampil.
- Nama murid hanya tampil selama persetujuan orang tua/wali berlaku. Prestasi tidak tampil di halaman publik.
- Setiap perubahan tercatat di log.

#### KNT-04 Pindahan dari situs lama

Sebagai staf, saya ingin isi situs lama ikut pindah supaya tautan yang sudah tersebar tetap berfungsi.

**Aturan**
- Berita, pengumuman, agenda, foto galeri, sejarah, serta visi dan misi dipindahkan beserta tanggal aslinya. Agenda lama menjadi pengumuman.
- Alamat lama seperti `berita-detail.php?slug=...` diarahkan permanen ke halaman barunya.
- Beranda dan bagian bawah halaman menautkan ke SPMB Banten dan PPID. Tautan ke Piket Guru, Arsip, SPPD, Dapodik, dan e-Rapor dipindahkan ke dashboard guru dan staf, karena hanya dipakai pegawai. Dapodik dan e-Rapor sekarang dibuka lewat alamat IP tanpa HTTPS, jadi keduanya perlu dipasangi HTTPS.
- Alamat setiap tautan bisa diubah staf di `/staf/situs`.
- Subdomain layanan yang sudah ada tidak diubah saat situs baru diluncurkan.

**Diterima jika**
- Semua alamat berita dan pengumuman lama membuka isi yang benar di situs baru.
- Tidak ada tautan rusak di menu dan bagian bawah halaman, dan peta di halaman kontak menunjuk ke sekolah.

### 4.11 Dashboard dan laporan (LAP)

#### LAP-01 Dashboard setiap peran

Sebagai pengguna, saya ingin melihat hal yang perlu saya kerjakan begitu login.

**Aturan**

| Peran | Isi dashboard, berurutan dari atas |
|---|---|
| Murid | Pengumuman di kiri dan prestasi siswa dan siswi di kanan, lalu tren indeks nilai. Prestasi dan pengumuman yang panjang digulir di dalam bagiannya. Jadwal, tugas, dan skor tidak ditampilkan di beranda |
| Guru | Pertemuan hari ini dengan status absensi, pertemuan lama yang belum diisi, tugas yang belum dinilai, rapor yang dikembalikan (khusus wali kelas), pengumuman |
| Staf | Surat yang menunggu, akun tanpa persetujuan orang tua/wali, draf berita |
| Kepala sekolah | Yang menunggu persetujuan (rapor, koreksi, surat), ringkasan LAP-02, pengumuman |

**Diterima jika**
- Setiap angka di dashboard bisa diklik dan membuka daftar yang jumlahnya sama.
- Bagian yang kosong menampilkan kalimat yang jelas, misalnya "Tidak ada tugas yang perlu dikumpulkan".

#### LAP-02 Ringkasan kepala sekolah

Sebagai kepala sekolah, saya ingin melihat keadaan sekolah tanpa meminta rekap.

**Aturan**

| Angka | Cara menghitung |
|---|---|
| Kehadiran hari ini | Status hadir ÷ semua catatan absensi hari ini × 100 |
| Tren kehadiran | Persentase kehadiran per hari untuk 30 hari terakhir, tanpa hari libur |
| Kelas dengan kehadiran terendah | Lima kelas reguler terbawah dalam 30 hari terakhir |
| Pertemuan belum diisi | Jadwal yang sudah lewat tanpa absensi, dikelompokkan per guru |
| Rata-rata nilai | Rata-rata nilai akhir sementara per mata pelajaran dan tingkat |
| Murid di bawah batas tuntas | Jumlah murid dengan nilai akhir di bawah batas tuntas, per mata pelajaran |
| Jumlah warga sekolah | Murid aktif per tingkat, guru aktif, dan staf aktif |

**Diterima jika**
- Ringkasan tampil dalam 2 detik dengan data satu tahun ajaran penuh.
- Kepala sekolah bisa membuka rincian sampai ke satu murid, tanpa tombol ubah.

#### LAP-03 Laporan PDF

Sebagai kepala sekolah, saya ingin mengunduh laporan untuk rapat dan arsip.

**Aturan**
- Tiga laporan: rekap kehadiran per kelas per bulan, rekap nilai per kelas per semester, dan jumlah warga sekolah.
- Setiap laporan mencantumkan nama sekolah, periode, waktu dibuat, dan nama pengunduh.
- Staf hanya bisa mengunduh laporan jumlah warga sekolah.

**Diterima jika**
- Laporan satu kelas siap dalam 10 detik.
- Angka di laporan sama dengan angka di layar pada saat yang sama.

### 4.12 Privasi data (PRV)

Dasar hukumnya dijelaskan di bagian 10.2.

#### PRV-01 Persetujuan orang tua/wali

Sebagai sekolah, saya ingin punya bukti persetujuan orang tua/wali sebelum data anak dipakai di website.

**Aturan**
- Staf mencatat tanggal persetujuan dan mengunggah pindaian formulir yang ditandatangani. Izin memakai foto anak di halaman publik dicatat terpisah.
- Akun murid tidak bisa dipakai login sebelum persetujuan dicatat.
- Persetujuan bisa ditarik. Akun lalu nonaktif, dan sekolah menindaklanjuti datanya sesuai PRV-04.

**Diterima jika**
- Dashboard staf menampilkan jumlah murid yang persetujuannya belum dicatat.
- Bukti persetujuan bisa ditemukan dari halaman murid.

#### PRV-02 Log perubahan

Sebagai kepala sekolah, saya ingin tahu siapa mengubah atau mengunduh data apa.

**Aturan**
- Yang dicatat: login berhasil dan gagal, perubahan skor, absensi, status rapor, data murid dan pegawai, akun, serta ekspor dan unduhan data pribadi.
- Log hanya bisa ditambah. Akun database yang dipakai aplikasi tidak punya hak mengubah atau menghapus isinya.

**Diterima jika**
- Kepala sekolah bisa menyaring log berdasarkan orang, jenis data, dan tanggal.
- Perintah ubah atau hapus pada tabel log dari aplikasi ditolak database.

#### PRV-03 Salinan dan perbaikan data

Sebagai orang tua/wali atau murid, saya ingin meminta salinan atau perbaikan data.

**Aturan**
- Permintaan diajukan ke tata usaha. Staf memeriksa identitas pemohon, lalu mengunduh salinan data murid itu dalam satu file ZIP berisi Excel dan PDF rapor.
- Permintaan dan tanggapannya dicatat dengan tanggal.

**Diterima jika**
- Salinan memuat data pokok, kehadiran, nilai, rapor, dan surat murid itu saja.

#### PRV-04 Masa simpan dan penghapusan

Sebagai sekolah, saya ingin data tidak disimpan lebih lama dari yang diperlukan.

**Aturan**
- Masa simpan setiap jenis data ada di bagian 10.2.
- Setiap bulan sistem membuat daftar data yang masa simpannya habis. Staf memeriksa daftarnya, lalu mengonfirmasi penghapusan.
- Data yang dihapus juga hilang dari backup setelah masa simpan backup habis.

**Diterima jika**
- File tugas yang melewati masa simpan muncul di daftar dan benar-benar hilang dari penyimpanan setelah dikonfirmasi.
- Log mencatat jenis dan jumlah data yang dihapus, tanpa isi datanya.

### 4.13 Animasi 3D (A3D)

Kebutuhan A3D-01 sampai A3D-06 ada di bagian 7.3, bersama spesifikasi aset Blender.

---

## 5. Alur utama

### 5.1 Login

```mermaid
flowchart TD
    A[Buka halaman login] --> B[Isi NIS atau email dan kata sandi]
    B --> C{Login sedang terkunci?}
    C -- Ya --> D[Tampilkan sisa waktu tunggu]
    C -- Tidak --> E{NIS/email dan kata sandi benar?}
    E -- Tidak --> F[Catat percobaan gagal dan tampilkan pesan umum]
    F --> B
    E -- Ya --> G{Akun aktif dan persetujuan tercatat?}
    G -- Tidak --> H[Minta pengguna menghubungi tata usaha]
    G -- Ya --> I{Masih memakai kata sandi awal?}
    I -- Ya --> J[Wajib ganti kata sandi]
    J --> K[Dashboard sesuai peran]
    I -- Tidak --> K
```

| Yang bisa gagal | Yang terjadi |
|---|---|
| Murid lupa kata sandi | Halaman login menjelaskan bahwa murid meminta reset ke tata usaha (AUTH-04) |
| Email reset tidak sampai | Pengguna bisa meminta ulang, paling banyak 3 kali per jam |
| Pengguna diam 15 menit | Keluar otomatis ke halaman login. Isian yang belum disimpan hilang, dan peringatannya muncul satu menit sebelumnya |
| Sesi diputus dari tempat lain saat mengisi formulir | Muncul jendela login di atas halaman. Isian tidak hilang |

### 5.2 Absensi

1. Guru membuka dashboard dan memilih pertemuan hari ini.
2. Daftar murid tampil dengan status hadir. Murid yang punya surat langsung terisi sakit atau izin.
3. Guru mengubah status murid yang tidak hadir, lalu menekan Simpan.
4. Rekap murid, wali kelas, dan kepala sekolah langsung diperbarui.

| Yang bisa gagal | Yang terjadi |
|---|---|
| Koneksi putus saat menyimpan | Pilihan tetap di layar dan tombol "Kirim ulang" muncul |
| Guru lupa mengisi | Pertemuan masuk daftar "Belum diisi" di dashboard guru dan kepala sekolah |
| Kelas kosong karena acara sekolah | Guru menandai pertemuan "tidak terlaksana" |
| Surat dokter datang belakangan | Wali kelas mencatatnya, lalu alpa berubah menjadi sakit di rekap (ABS-03) |
| Murid pindah kelas | Namanya muncul di kelas baru mulai tanggal pindah |

### 5.3 Nilai sampai rapor terbit

1. Guru membuat penilaian, mengisi skor, dan menerbitkannya sepanjang semester.
2. Di akhir semester, guru melengkapi nilai pengetahuan dan praktik, lalu menandainya selesai.
3. Wali kelas mengisi catatan, lalu mengajukan rapor.
4. Kepala sekolah menyetujui rapor per kelas atau mengembalikan murid tertentu.
5. Murid melihat dan mengunduh rapornya.

```mermaid
stateDiagram-v2
    [*] --> Draf
    Draf --> Diajukan: wali kelas mengajukan
    Diajukan --> Disetujui: kepala sekolah menyetujui dan versi baru terbit
    Diajukan --> Dikembalikan: kepala sekolah mengembalikan dengan alasan
    Dikembalikan --> Diajukan: wali kelas mengajukan ulang
    Disetujui --> Dikembalikan: permintaan koreksi disetujui
```

| Status rapor | Skor, absensi, dan catatan | Yang dilihat murid |
|---|---|---|
| Draf | Bisa diubah | "Rapor belum terbit" |
| Diajukan | Terkunci | "Rapor belum terbit", atau versi lama kalau sedang dikoreksi |
| Dikembalikan | Bisa diubah. Kalau dibuka lewat koreksi, hanya bagian yang diminta | Sama seperti Diajukan |
| Disetujui | Terkunci | Versi terbaru |

| Yang bisa gagal | Yang terjadi |
|---|---|
| Satu guru belum selesai | Wali kelas melihat nama mata pelajaran dan gurunya. Rapor murid lain yang sudah lengkap tetap bisa diajukan |
| Dua orang mengubah skor yang sama | Simpanan kedua ditolak dengan 409 `DATA_BERUBAH`, lalu halaman menampilkan data terbaru |
| Murid pindah kelas di tengah semester | Nilai di kelas lama tetap tersimpan dan bisa dilihat guru kelas baru. Guru itu mengisi skor yang setara atau memilih "dikecualikan" |
| Kesalahan ditemukan setelah rapor terbit | Koreksi lewat RPR-05 menghasilkan versi baru |

### 5.4 Surat keterangan aktif

```mermaid
stateDiagram-v2
    [*] --> Diajukan: murid mengajukan
    Diajukan --> Dibatalkan: murid membatalkan
    Diajukan --> Ditolak: staf menolak dengan alasan
    Diajukan --> MenungguPersetujuan: staf meneruskan
    MenungguPersetujuan --> Dikembalikan: kepala sekolah mengembalikan ke staf
    Dikembalikan --> MenungguPersetujuan: staf memperbaiki dan meneruskan lagi
    Dikembalikan --> Ditolak: staf menolak dengan alasan
    MenungguPersetujuan --> Terbit: kepala sekolah menyetujui
```

| Yang bisa gagal | Yang terjadi |
|---|---|
| Murid sudah pindah atau lulus | Surat tidak bisa diteruskan. Staf menolak dengan alasan |
| Kepala sekolah lama tidak merespons | Pengajuan tampil di urutan pertama dashboard kepala sekolah dengan jumlah hari menunggu |
| PDF gagal dibuat | Nomor surat tetap tersimpan. PDF dibuat ulang saat dibuka, dengan isi yang sama |

---

## 6. Peta halaman

Kolom "Kebutuhan" menunjuk ke kode di bagian 4 dan 7.

### 6.1 Halaman publik

| URL | Isi | Kebutuhan |
|---|---|---|
| `/` | Animasi 3D gedung, sambutan singkat, empat area sekolah, tiga berita dan pengumuman terbaru, tautan layanan sekolah, kontak | A3D-01 sampai A3D-05, KNT-01, KNT-02, KNT-03, KNT-04 |
| `/profil` | Sejarah, visi dan misi, kepala sekolah, fasilitas | KNT-03 |
| `/berita` | Daftar berita, 9 per halaman | KNT-01 |
| `/berita/[slug]` | Isi satu berita | KNT-01 |
| `/pengumuman` | Pengumuman publik, termasuk SPMB | KNT-02 |
| `/galeri` | Foto kegiatan dan gedung | KNT-03 |
| `/kontak` | Alamat, tautan peta, telepon, email, jam layanan | KNT-03 |
| `/privasi` | Data yang dikumpulkan, tujuannya, masa simpan, dan cara meminta salinan atau perbaikan | PRV-01, PRV-03 |
| `/verifikasi/[kode]` | Pemeriksaan keaslian surat | SRT-04 |
| `/login` | Formulir login untuk semua peran | AUTH-01, AUTH-05 |
| `/lupa-kata-sandi` | Permintaan tautan reset, serta petunjuk khusus untuk murid | AUTH-03, AUTH-04 |
| `/reset-kata-sandi/[token]` | Kata sandi baru dari tautan email | AUTH-03 |

### 6.2 Semua peran setelah login

| URL | Isi | Kebutuhan |
|---|---|---|
| `/ganti-kata-sandi` | Ganti kata sandi awal | AUTH-02 |
| `/semester` | Semua semester sebagai kartu dengan tombol Aktifkan. Pilihannya hanya berlaku untuk tampilan pengguna itu; semester yang berjalan di sekolah tetap diatur staf di `/staf/akademik` | NIL-04 |
| `/akun` | Profil sendiri (perubahan data lewat staf), dan ganti kata sandi. Murid juga melihat riwayat akademik: mata pelajaran, nilai akhir, dan nilai rata-rata setiap semester | AUTH-06, NIL-04 |

### 6.3 Murid

| URL | Isi | Kebutuhan |
|---|---|---|
| `/murid` | Dashboard | LAP-01, KNT-02 |
| `/murid/jadwal` | Jadwal mingguan, sebagai kalender atau daftar pelajaran | JDW-02 |
| `/murid/jadwal/[id]` | Detail satu pelajaran: RPS dan bahan ajar, peserta, jurnal pertemuan dengan tombol validasi, dan rekap jurnal | JDW-02, ABS-05 |
| `/murid/nilai` | Nilai akhir per mata pelajaran dan nilai rata-rata semester | NIL-04 |
| `/murid/rapor` | Daftar rapor yang sudah terbit dan tombol unduh | RPR-04 |
| `/murid/materi` | Materi per mata pelajaran | TGS-01 |
| `/murid/tugas` | Daftar tugas: belum, sudah, dan sudah dinilai | TGS-03 |
| `/murid/tugas/[id]` | Instruksi, unggah pekerjaan, skor, dan umpan balik | TGS-03, TGS-04 |
| `/murid/surat` | Ajukan surat, lihat status, unduh PDF | SRT-01 |

### 6.4 Guru dan wali kelas

| URL | Isi | Kebutuhan |
|---|---|---|
| `/guru` | Dashboard | LAP-01, KNT-02 |
| `/guru/jadwal` | Jadwal mengajar, sebagai kalender atau daftar pelajaran | JDW-02 |
| `/guru/jadwal/[id]` | Detail satu pelajaran: mengisi RPS, mengabsen di jurnal pertemuan, peserta, dan rekap jurnal | JDW-02, ABS-04, ABS-05 |
| `/guru/absensi` | Daftar pertemuan per tanggal, termasuk yang belum diisi | ABS-01, ABS-02 |
| `/guru/absensi/[jadwalId]/[tanggal]` | Daftar murid dan statusnya | ABS-01, ABS-02 |
| `/guru/nilai` | Daftar kelas dan mata pelajaran yang diajar | NIL-01 |
| `/guru/nilai/[pengajaranId]` | Tabel skor, nilai pengetahuan dan praktik, deskripsi pengetahuan, riwayat, ekspor, tanda selesai | NIL-01, NIL-02, NIL-03, NIL-05, RPR-01 |
| `/guru/materi` | Kelola materi | TGS-01 |
| `/guru/tugas` | Kelola tugas | TGS-02 |
| `/guru/tugas/[id]` | Pengumpulan, skor, dan umpan balik | TGS-04 |
| `/guru/koreksi` | Ajukan dan pantau koreksi rapor | RPR-05 |
| `/guru/wali-kelas` | Rekap kehadiran dan nilai kelasnya, khusus wali kelas | ABS-04, RPR-01 |
| `/guru/wali-kelas/murid/[id]` | Data lengkap dan kontak orang tua/wali satu murid, khusus wali kelas | DAT-04 |
| `/guru/wali-kelas/izin` | Catat surat izin dan sakit, khusus wali kelas | ABS-03 |
| `/guru/wali-kelas/rapor` | Status rapor satu kelas dan tombol ajukan, khusus wali kelas | RPR-02 |
| `/guru/wali-kelas/rapor/[raporId]` | Isi rapor satu murid dan catatan wali kelas | RPR-02 |

### 6.5 Staf tata usaha

| URL | Isi | Kebutuhan |
|---|---|---|
| `/staf` | Dashboard | LAP-01 |
| `/staf/murid` | Cari, tambah, ekspor | DAT-04, DAT-06, AKN-01 |
| `/staf/murid/[id]` | Data lengkap, status, akun, persetujuan orang tua/wali, salinan data | DAT-04, AUTH-04, AKN-03, PRV-01, PRV-03 |
| `/staf/pegawai` | Cari, tambah, ekspor | DAT-04, DAT-06, AKN-01 |
| `/staf/pegawai/[id]` | Data lengkap dan akun | DAT-04, AKN-03 |
| `/staf/impor` | Unduh template, periksa file, simpan | AKN-02 |
| `/staf/akademik` | Tahun ajaran, semester, bobot nilai, hari libur | DAT-01 |
| `/staf/kelas` | Daftar kelas reguler dan pilihan | DAT-02 |
| `/staf/kelas/[id]` | Anggota, wali kelas, pengampu, reset kata sandi satu kelas | DAT-02, DAT-03, AUTH-04 |
| `/staf/mapel` | Daftar mata pelajaran dan batas tuntas | DAT-03 |
| `/staf/jadwal` | Susun jadwal per kelas | JDW-01 |
| `/staf/jam-sekolah` | Ubah jam masuk dan istirahat | JDW-01 |
| `/staf/naik-kelas` | Naik kelas massal | DAT-05 |
| `/staf/rapor` | Cetak rapor yang sudah disetujui | RPR-04 |
| `/staf/surat` | Daftar pengajuan urut lama menunggu | SRT-02 |
| `/staf/surat/[id]` | Periksa, teruskan, atau tolak | SRT-02 |
| `/staf/laporan` | Laporan jumlah warga sekolah | LAP-03 |
| `/staf/berita` | Kelola berita | KNT-01 |
| `/staf/pengumuman` | Kelola pengumuman | KNT-02 |
| `/staf/prestasi` | Catat, ubah, dan hapus prestasi murid | KNT-05 |
| `/staf/situs` | Profil, galeri, kontak, isi titik 3D, dan tautan layanan sekolah | KNT-03, KNT-04 |
| `/staf/masa-simpan` | Daftar data yang masa simpannya habis | PRV-04 |
| `/staf/pengaturan` | Nama sekolah, logo, zona waktu, format nomor surat | SRT-03 |

### 6.6 Kepala sekolah

| URL | Isi | Kebutuhan |
|---|---|---|
| `/kepsek` | Yang menunggu persetujuan, ringkasan sekolah, dan pengumuman | LAP-01, LAP-02, KNT-02 |
| `/kepsek/rapor` | Daftar kelas dan status rapornya | RPR-03 |
| `/kepsek/rapor/[kelasId]` | Rapor satu kelas, setujui semua, atau kembalikan murid tertentu | RPR-03 |
| `/kepsek/koreksi` | Permintaan koreksi rapor | RPR-05 |
| `/kepsek/surat` | Surat yang menunggu persetujuan | SRT-03 |
| `/kepsek/akademik` | Telusuri murid, pegawai, kelas, jadwal, kehadiran, nilai, materi, dan tugas, tanpa tombol ubah | LAP-02, ABS-03, ABS-04, NIL-03 |
| `/kepsek/laporan` | Tiga laporan PDF | LAP-03 |
| `/kepsek/log` | Log perubahan | PRV-02 |

### 6.7 Arah tampilan

- Halaman murid dan absensi guru dirancang untuk HP dulu, mulai lebar 360 piksel. Halaman staf dan tabel nilai dirancang untuk laptop dan tetap bisa dipakai di HP.
- Warna sekolah adalah biru muda dan putih:

| Warna | Kode | Dipakai untuk |
|---|---|---|
| Biru muda | `#14AEC2`, sama dengan situs lama | Bidang besar, garis, ikon, dan ilustrasi. Tulisan di atasnya memakai biru gelap |
| Biru muda pucat | `#E6F7FA` | Latar bagian dan kartu |
| Biru tua | `#0B7285` | Tombol dan tautan, dengan tulisan putih |
| Biru gelap | `#16323A` | Tulisan |
| Putih | `#FFFFFF` | Latar utama |

- Tulisan putih di atas biru muda `#14AEC2` hanya mencapai kontras 2,7:1, di bawah batas 4,5:1. Karena itu tombol memakai biru tua, yang mencapai 5,6:1.
- Logo sekolah: perisai biru muda dengan pena, buku, dan gerbang. Minta file aslinya dalam format vektor.
- Status selalu memakai teks, tidak hanya warna.
- Semester di bilah atas adalah menu pilihan. Setiap baris berisi kode dan nama, misalnya 20261 - 2026/2027 Ganjil, dan yang sedang dilihat bertanda centang. Pilihannya berlaku di halaman Nilai, Cetak rapor, dan Ringkasan sekolah, lalu diingat sampai browser ditutup. Memilih semester di halaman lain membuka halaman yang pertama dari daftar itu. Murid hanya melihat semester dari tahun ajaran yang diikutinya.
- Setelah login, susunan halaman mengikuti referensi portal akademik dari sekolah: bilah atas berisi semester, peran, dan menu akun; menu kiri yang bisa dilipat; jejak halaman; dan tabel bernomor dengan NIS di bawah nama murid.
- Halaman login dan kata sandi memakai kartu kaca di atas gambar gedung sekolah.
- Gaya portal adalah kaca: menu kiri bergradasi biru tua dengan menu aktif yang menyatu ke panel isi, dan kartu tembus pandang di atas latar biru muda. Tulisan tetap memenuhi kontras 4,5:1. Efek blur hanya dipakai di bilah atas, bilah simpan, dan latar jendela supaya ringan di HP. Pengguna yang mematikan efek tembus pandang di perangkatnya mendapat kartu putih penuh.
- Murid tidak melihat daftar atau kehadiran teman sekelasnya, walaupun referensinya menampilkan itu.
- Setiap daftar punya tampilan memuat, kosong, dan gagal. Tampilan gagal menyediakan tombol coba lagi.
- Tombol menyebut tindakannya, misalnya "Setujui 34 rapor", bukan "OK".

---

## 7. Animasi 3D gedung sekolah

Bagian ini dibaca oleh pembuat model 3D dan developer. Nama objek dan nama animasi di sini adalah kesepakatan bersama: yang ditulis di Blender harus persis sama dengan yang dipakai di kode.

### 7.1 Konsep adegan

- Modelnya mengikuti gedung asli SMAN 1 Cikeusal: enam blok gedung di sekitar satu lapangan olahraga, dengan halaman depan di tepi Jl. Raya Cilayang.
- Denah resmi tidak ditemukan di web. Denah perkiraan di bawah digambar dari citra satelit Esri/Vantor tanggal 19 Desember 2023 dan foto di Google Maps. Ukurannya bisa meleset beberapa meter [ASUMSI 15].

![Denah perkiraan SMAN 1 Cikeusal](denah-perkiraan.svg)

| Bagian | Ukuran perkiraan | Keterangan |
|---|---|---|
| Blok A | 33 × 9 m | Sisi utara halaman depan |
| Blok B | 40 × 13 m | Di belakang Blok A |
| Blok C | 31 × 14 m | Sisi timur laut lapangan |
| Blok D | 33 × 11 m | Paling timur, atap merah |
| Blok E | 67 × 11 m | Blok terpanjang, dari jalan sampai belakang lapangan |
| Blok F | 37 × 13 m | Sisi tenggara lapangan |
| Kanopi G dan H | 30 × 11 m dan 19 × 11 m | Atap putih |
| Lapangan olahraga | 27 × 19 m | Lantai hijau, biru, kuning, dan merah tua, dengan ring basket dan gawang |

- Ciri yang terlihat di foto: dinding putih dengan tiang, pagar balkon, dan lisplang biru, atap pelana gelap di Blok A, B, C, dan E serta genting merah di Blok D dan F, selasar terbuka di depan kelas, Blok C berlantai dua, atap limasan di pintu masuk dengan papan nama sekolah, pohon tinggi berbentuk kerucut di tepi lapangan, dan tiang bendera putih.
- Foto tahun 2022 masih menampilkan dinding hijau, sedangkan foto yang lebih baru menampilkan biru dan putih. Model memakai biru dan putih.
- Foto di Google Maps milik pengunggahnya, jadi hanya dipakai sebagai acuan bentuk. Foto yang tampil di website harus diambil sendiri oleh sekolah.
- Gayanya low-poly yang bersih dengan bayangan lembut. Tampilan fotorealistis tidak dipakai karena terlalu berat untuk HP.
- Ruang kelas, perpustakaan, dan laboratorium punya panel dinding depan. Panel bergeser terbuka saat kamera datang, jadi isi ruangan terlihat dari luar seperti rumah boneka.

### 7.2 Urutan di beranda

| Saat | Yang terlihat | Animasi yang berjalan |
|---|---|---|
| Halaman baru dibuka | Gambar diam gedung, nama sekolah, dan menu | Tidak ada |
| Model selesai dimuat | Kamera mendekati gedung dan gerbang terbuka, selama 5 detik | `KameraPembuka`, `GerbangBuka`, `BenderaKibar` |
| Gulir 15–30% | Ruang kelas | `KameraKeliling`, `PanelKelasBuka` |
| Gulir 40–55% | Perpustakaan | `KameraKeliling`, `PanelPerpustakaanBuka` |
| Gulir 65–80% | Laboratorium | `KameraKeliling`, `PanelLabBuka` |
| Gulir 90–100% | Lapangan dengan gedung di belakangnya | `KameraKeliling` |
| Setelah bagian 3D | Berita terbaru dan kontak | Tidak ada |

Bagian 3D setinggi lima layar. Kanvas menempel di layar selama bagian itu digulir. Gulirannya adalah gulir halaman biasa, tidak ditahan dan tidak diperlambat.

### 7.3 Kebutuhan

#### A3D-01 Gambar diam lebih dulu

Sebagai pengunjung, saya ingin beranda langsung terbaca tanpa menunggu animasi.

**Aturan**
- Gambar diam dirender di Blender dari frame 0 `KameraPembuka`, jadi pergantian ke model 3D tidak melompat.
- Kode dan model 3D dimuat setelah gambar diam dan teks tampil.

**Diterima jika**
- LCP beranda paling lama 2,5 detik di Lighthouse mode mobile.
- Kalau file GLB diblokir, teks, menu, dan tombol login tetap berfungsi.

#### A3D-02 Adegan pembuka

Sebagai pengunjung, saya ingin disambut gerakan singkat menuju gedung sekolah.

**Aturan**
- Diputar sekali per kunjungan. Kalau beranda dibuka lagi di tab yang sama, kamera langsung berada di posisi akhir.
- Kalau pengunjung menggulir atau menekan "Lewati", kamera berpindah halus ke posisi gulir dalam 0,5 detik.
- Bendera berkibar selama kanvas terlihat dan berhenti saat kanvas keluar dari layar, supaya baterai HP tidak terkuras.

**Diterima jika**
- Adegan pembuka berdurasi 5 detik dengan selisih paling banyak 0,2 detik.
- Tidak ada lompatan gambar antara gambar diam, adegan pembuka, dan awal keliling.

#### A3D-03 Keliling saat digulir

Sebagai calon murid, saya ingin berkeliling sekolah dengan menggulir halaman.

**Aturan**
- Waktu `KameraKeliling` = posisi gulir (0–100%) × 20 detik. Menggulir ke atas memutar gerakannya mundur.
- Panel ruangan terbuka saat gulir masuk rentang area di 7.2 dan tertutup saat keluar.
- Di layar potret, kode memperlebar sudut pandang supaya lebar pandang horizontal minimal 45 derajat.

**Diterima jika**
- Rata-rata minimal 30 fps di HP acuan (Android RAM 4 GB, misalnya Samsung Galaxy A14) dan 55 fps di laptop dengan grafis terintegrasi [ASUMSI 16].
- Gulir sentuh, roda mouse, dan tombol Page Down semuanya menggerakkan kamera.

#### A3D-04 Titik info

Sebagai pengunjung, saya ingin mengklik ruangan untuk melihat foto dan penjelasannya.

**Aturan**
- Ada empat titik: ruang kelas, perpustakaan, laboratorium, dan lapangan. Posisinya dibaca dari objek `Titik...` di file 3D. Isinya diambil dari KNT-03.
- Titik berupa tombol HTML di atas kanvas dengan ukuran minimal 44 × 44 piksel. Titik hanya tampil saat areanya aktif.

**Diterima jika**
- Mengubah deskripsi di `/staf/situs` mengubah panel info tanpa mengganti file GLB.
- Semua titik bisa dibuka dengan Tab dan Enter, lalu ditutup dengan Esc.

#### A3D-05 Mode ringan

Sebagai pengunjung dengan HP lama, saya ingin beranda tetap nyaman dibuka.

**Aturan**
- Mode ringan menampilkan gambar diam dan empat kartu area berisi foto, nama, dan deskripsi.
- Mode ringan dipakai kalau salah satu syarat ini terpenuhi: WebGL 2 tidak tersedia, pengguna memilih kurangi gerakan (`prefers-reduced-motion`), mode hemat data aktif, browser melaporkan memori 2 GB atau kurang, model gagal dimuat, atau model belum siap setelah 15 detik.
- Kalau rata-rata di bawah 30 fps selama 2 detik, resolusi kanvas diturunkan ke 1×. Kalau 2 detik berikutnya masih di bawah 20 fps, beranda pindah ke mode ringan dan mengingatnya selama 7 hari.
- Tombol "Matikan animasi" dan kotak sambutan di atas animasi tidak ditampilkan, sesuai permintaan sekolah. Animasi tetap mati sendiri kalau perangkat pengunjung diatur mengurangi gerakan. Catatan: tanpa tombol itu, bendera yang bergerak lebih dari 5 detik tidak memenuhi WCAG 2.2.2.
- Nama dan deskripsi keempat area selalu ada di HTML, jadi terbaca oleh pembaca layar dan mesin pencari di kedua mode.

**Diterima jika**
- Setiap syarat diuji satu per satu dan menghasilkan mode ringan tanpa pesan error.
- Saat syaratnya sudah diketahui sejak awal, misalnya kurangi gerakan, file GLB dan kode 3D tidak diunduh.

#### A3D-06 Pemeriksaan nama aset

Sebagai developer, saya ingin nama di file 3D diperiksa otomatis supaya animasi tidak rusak tanpa ketahuan.

**Aturan**
- Perintah `npm run cek-3d` membaca `sekolah.glb` dan memeriksa semua nama di 7.4 dan 7.5, durasi animasi (selisih paling banyak 0,1 detik), ukuran file, jumlah segitiga, dan ukuran tekstur.
- Pemeriksaan berjalan di CI. Perubahan tidak bisa digabung kalau gagal.

**Diterima jika**
- File tanpa `TitikLab` membuat pemeriksaan gagal dan pesannya menyebut nama itu.

### 7.4 Daftar objek

| Nama objek | Jenis | Isi | Batas segitiga |
|---|---|---|---|
| `GedungUtama` | Mesh | Blok A sampai F, kanopi G dan H, selasar, papan nama | 30.000 |
| `Lingkungan` | Mesh | Halaman depan, lapangan olahraga berwarna, Jl. Raya Cilayang, pagar | 10.000 |
| `Pohon` | Mesh | Semua pohon dan semak, digabung menjadi satu | 12.000 |
| `InteriorKelas` | Mesh | Meja, kursi, papan tulis | 10.000 |
| `InteriorPerpustakaan` | Mesh | Rak buku, meja baca | 14.000 |
| `InteriorLab` | Mesh | Meja lab, lemari, alat | 12.000 |
| `Gerbang` | Mesh | Gerbang geser | 3.000 |
| `PanelKelas`, `PanelPerpustakaan`, `PanelLab` | Mesh | Dinding depan yang bergeser terbuka | 1.500 untuk ketiganya |
| `TiangBendera` | Mesh | Tiang dan alasnya | 500 |
| `Bendera` | Mesh dengan skin | Merah Putih, perbandingan sisi 2:3 | 400 |
| `RigBendera` | Armature | Enam tulang, `Bendera01` sampai `Bendera06` | – |
| `KameraUtama` | Camera | Satu kamera untuk semua gerakan | – |
| `TitikKelas`, `TitikPerpustakaan`, `TitikLab`, `TitikLapangan` | Empty | Posisi titik info | – |
| **Jumlah** | | | **93.400 dari batas 100.000** |

Aturan pembuatan:

- Nama hanya memakai huruf, angka, dan garis bawah. Three.js menghapus titik dan tanda baca serta mengganti spasi, jadi `Kursi.001` berubah menjadi `Kursi001`.
- 1 satuan Blender = 1 meter. Titik pusat (0, 0, 0) ada di permukaan tanah, di tengah gerbang. Putar denah supaya sisi Jl. Raya Cilayang menghadap ke arah -Y.
- Terapkan rotasi dan skala setiap objek (Ctrl+A) sebelum membuat animasi.
- Kaca jendela memakai warna solid, bukan transparan, supaya ringan.

### 7.5 Daftar animasi

Semua animasi memakai 30 frame per detik.

| Nama action | Objek | Frame | Durasi | Cara diputar | Pemicu di kode |
|---|---|---|---|---|---|
| `KameraPembuka` | `KameraUtama` | 0–150 | 5 detik | Sekali | Model selesai dimuat |
| `GerbangBuka` | `Gerbang` | 0–60 | 2 detik | Sekali, lalu tetap terbuka | Detik 1,5 pada `KameraPembuka` |
| `BenderaKibar` | `RigBendera` | 0–60 | 2 detik | Berulang | Kanvas terlihat di layar |
| `KameraKeliling` | `KameraUtama` | 0–600 | 20 detik | Mengikuti posisi gulir | Pengunjung menggulir |
| `PanelKelasBuka` | `PanelKelas` | 0–30 | 1 detik | Maju saat masuk area, mundur saat keluar | Gulir 15–30% |
| `PanelPerpustakaanBuka` | `PanelPerpustakaan` | 0–30 | 1 detik | Sama | Gulir 40–55% |
| `PanelLabBuka` | `PanelLab` | 0–30 | 1 detik | Sama | Gulir 65–80% |

Posisi kamera pada `KameraKeliling`:

| Frame | Gulir | Posisi kamera |
|---|---|---|
| 0 | 0% | Sama persis dengan frame 150 `KameraPembuka` |
| 120–150 | 20–25% | Diam di depan ruang kelas |
| 270–300 | 45–50% | Diam di depan perpustakaan |
| 420–450 | 70–75% | Diam di depan laboratorium |
| 570–600 | 95–100% | Diam di atas lapangan olahraga, dengan Blok C dan F di belakangnya |

Aturan pembuatan:

- Satu action hanya untuk satu objek. `KameraUtama` punya dua action, jadi simpan keduanya dengan tombol Stash atau Push Down di Action Editor. Action yang tidak aktif dan tidak di-stash tidak ikut terekspor.
- Gerakkan posisi dan rotasi kamera saja. Animasi focal length tidak ikut terekspor dengan pengaturan di 7.8.
- Kalau kamera memakai constraint seperti Follow Path atau Track To, jalankan Bake Action dengan Visual Keying dulu.
- Pose `BenderaKibar` di frame 60 harus sama dengan frame 0 supaya putarannya tidak terlihat patah.
- Periksa komposisi pada layar 16:9 dan layar potret 9:19,5. Objek penting berada di tengah gambar.

### 7.6 Yang harus di-bake

Ekspor glTF hanya membawa posisi, rotasi, dan skala objek, gerakan tulang, dan shape key. Simulasi fisika dan material prosedural tidak ikut.

| Yang dipakai di Blender | Yang harus dilakukan | Hasil |
|---|---|---|
| Cahaya matahari, bayangan, dan ambient occlusion | Bake dengan Cycles | Tekstur `T_Gedung`, `T_Interior`, `T_Lingkungan` |
| Material prosedural (Noise, Brick, Voronoi, Color Ramp) | Bake ke tekstur yang sama | Tekstur gambar biasa |
| Kain bendera | Jangan memakai simulasi Cloth. Gerakkan enam tulang `RigBendera` membentuk gelombang | Action `BenderaKibar` |
| Pohon yang disebar dengan Geometry Nodes | Realize Instances, lalu gabungkan | Mesh `Pohon` |
| Modifier seperti Array, Mirror, dan Bevel | Tidak perlu di-bake | Diterapkan otomatis saat ekspor |

Material dan cahaya:

- Yang di-bake ke tekstur hanya cahaya dan bayangan. Warna objek disimpan sebagai warna titik (COLOR_0), supaya garis lapangan tetap tajam.
- Objek yang sudah di-bake memakai material tanpa cahaya (shadeless). Caranya ada di manual Blender pada bagian "Exporting a Shadeless (Unlit) Material".
- `Bendera` memakai Principled BSDF biasa supaya lipatannya terlihat. Cahayanya satu lampu arah yang dibuat di kode.
- Matikan tone mapping di kode untuk material hasil bake, dan pakai View Transform "Standard" di Blender saat merender gambar diam. Tanpa ini, warna gambar diam dan model 3D akan berbeda.

### 7.7 Batas ukuran

| Bagian | Batas |
|---|---|
| Tiga tekstur WebP, masing-masing 2048 × 2048 piksel | 3 MB |
| Geometri dan animasi | 2 MB |
| **Total `sekolah.glb`** | **5 MB** |
| Jumlah segitiga | 100.000 |
| Panggilan gambar (draw call) | 40 |
| Kode JavaScript 3D, dimuat terpisah dari halaman | 300 KB setelah gzip |
| Gambar diam 1920 × 1080 dan 1080 × 1350, format WebP | 200 KB per file |

Batas kode 3D realistis: React Three Fiber 9.8, Drei 10.7, dan Three.js 0.188 terukur 274 KB setelah gzip dengan kode adegan minimal.

### 7.8 Ekspor dari Blender

Nama pengaturan mengikuti manual Blender 5.3.

| Bagian | Pengaturan |
|---|---|
| Format | glTF Binary (.glb) |
| Include | Active Collection dan Include Nested Collections aktif, dengan collection `EKSPOR` yang dipilih. Cameras aktif. Punctual Lights dan Custom Properties mati |
| Transform | Y Up aktif |
| Mesh | Apply Modifiers, UVs, dan Normals aktif |
| Material | Export, dengan tekstur tetap PNG |
| Shape Keys | Mati |
| Skinning | Aktif, Bone Influences 4 |
| Compression | Draco dan Meshopt mati, karena kompresi dilakukan di langkah berikutnya |
| Animation mode | Actions |
| Rest & Ranges | Limit to Playback Range mati, Set all glTF Animation starting at 0 aktif |
| Sampling | Aktif, Sampling Rate 1 |

### 7.9 Kompresi

```bash
npx @gltf-transform/cli optimize sekolah-mentah.glb sekolah.glb --texture-compress webp --prune false --join false --flatten false --instance false --simplify false --palette false
```

Opsi `false` di perintah ini wajib dipakai. Dengan pengaturan bawaan, `optimize` menghapus keempat objek `Titik...` karena dianggap kosong, dan menggabungkan `Lingkungan`, `Pohon`, dan `InteriorKelas` ke `GedungUtama`. Ini sudah diuji dengan gltf-transform 4.5.1 memakai model uji kecil. Dengan opsi di atas, semua nama dan durasi animasinya tetap utuh.

File hasilnya memakai kompresi Meshopt, yang sudah didukung `useGLTF` dari Drei. Matikan dukungan Draco (`useGLTF(url, false, true)`) supaya halaman tidak memuat decoder dari server Google.

### 7.10 Urutan kerja dan serah terima

```mermaid
flowchart TD
    A[Versi kotak dengan nama dan animasi lengkap] --> B[Model jadi]
    B --> C[Bake tekstur]
    C --> D[Ekspor sekolah-mentah.glb]
    D --> E[Kompresi menjadi sekolah.glb]
    E --> F[npm run cek-3d]
    F --> G[Tampil di beranda]
    A -.-> H[Developer mulai menulis kode beranda]
```

Kirim versi kotak-kotak lebih dulu, dengan semua nama dan animasi yang sudah benar. Developer bisa menyelesaikan kode beranda tanpa menunggu modelnya jadi.

| File | Lokasi di repositori |
|---|---|
| `gedung-sekolah.blend` dengan tekstur di dalamnya | `aset-3d/`, disimpan dengan Git LFS |
| `sekolah-mentah.glb` | `aset-3d/`, disimpan dengan Git LFS |
| `sekolah.glb` | `public/3d/` |
| `gedung-lanskap.webp` (1920 × 1080) dan `gedung-potret.webp` (1080 × 1350) | `public/3d/` |

---

## 8. Model data

### 8.1 Aturan umum

- Database PostgreSQL. Nama tabel dan kolom memakai `snake_case`.
- Setiap tabel punya `id` uuid sebagai kunci utama, `dibuat_at` timestamptz, dan `diubah_at` timestamptz. Ketiganya tidak ditulis ulang di bawah.
- Kolom wajib diisi kecuali diberi tanda "null". Kolom berakhiran `_id` atau `_oleh` bertipe uuid dan menunjuk ke tabel lain.
- Waktu disimpan dalam UTC dan ditampilkan dalam zona waktu sekolah. Nilai awalnya `Asia/Jakarta` (WIB).
- Skor disimpan sebagai `numeric(5,2)`.

### 8.2 Diagram relasi

Akun, kelas, jadwal, dan absensi:

```mermaid
erDiagram
    pengguna ||--o| murid : "adalah"
    pengguna ||--o| pegawai : "adalah"
    pengguna ||--o{ sesi_login : "punya"
    murid ||--o{ persetujuan_wali : "punya"
    tahun_ajaran ||--|{ semester : "terdiri dari"
    tahun_ajaran ||--o{ kelas : "punya"
    pegawai |o--o{ kelas : "menjadi wali"
    kelas ||--o{ anggota_kelas : "berisi"
    murid ||--o{ anggota_kelas : "terdaftar di"
    semester ||--o{ pengajaran : "punya"
    kelas ||--o{ pengajaran : "menerima"
    mata_pelajaran ||--o{ pengajaran : "diajarkan di"
    pegawai ||--o{ pengajaran : "mengampu"
    pengajaran ||--o{ jadwal : "dijadwalkan"
    jadwal ||--o{ pertemuan : "menghasilkan"
    pertemuan ||--o{ absensi : "mencatat"
    murid ||--o{ absensi : "punya"
    murid ||--o{ izin_murid : "punya"
```

Nilai, rapor, materi, dan tugas:

```mermaid
erDiagram
    pengajaran ||--o{ penilaian : "punya"
    penilaian ||--o{ nilai : "berisi"
    murid ||--o{ nilai : "menerima"
    pengajaran ||--o{ capaian : "punya"
    murid ||--o{ capaian : "menerima"
    murid ||--o{ rapor : "punya"
    semester ||--o{ rapor : "punya"
    rapor ||--o{ rapor_versi : "terbit sebagai"
    rapor ||--o{ koreksi_rapor : "dikoreksi lewat"
    pengajaran ||--o{ materi : "punya"
    pengajaran ||--o{ tugas : "punya"
    tugas ||--|| penilaian : "dinilai lewat"
    tugas ||--o{ pengumpulan : "menerima"
    murid ||--o{ pengumpulan : "mengirim"
    pengumpulan ||--|{ pengumpulan_file : "berisi"
    file ||--o{ pengumpulan_file : "dipakai di"
```

Surat dan situs:

```mermaid
erDiagram
    murid ||--o{ surat : "mengajukan"
    kelas |o--o{ pengumuman : "menjadi sasaran"
    pengguna ||--o{ berita : "menulis"
    pengguna |o--o{ log_perubahan : "tercatat di"
    file ||--o{ galeri : "tampil di"
    file |o--o{ area_sekolah : "menjadi foto"
```

### 8.3 Akun dan orang

| Tabel | Kolom | Relasi dan aturan |
|---|---|---|
| `pengguna` | `peran` enum(murid, guru, staf, kepala_sekolah), `nama` text, `login_id` text, `hash_sandi` text, `wajib_ganti_sandi` boolean, `aktif` boolean, `login_terakhir_at` timestamptz null | `login_id` unik: NIS untuk murid, email huruf kecil untuk peran lain. Hanya satu akun `kepala_sekolah` yang aktif |
| `sesi_login` | `pengguna_id`, `hash_token` text, `aktif_terakhir_at` timestamptz, `kedaluwarsa_at` timestamptz, `ip` inet, `perangkat` text | Milik `pengguna`. `hash_token` unik |
| `token_reset` | `pengguna_id`, `hash_token` text, `kedaluwarsa_at` timestamptz, `dipakai_at` timestamptz null | Milik `pengguna` |
| `percobaan_login` | `login_id` text, `ip` inet, `berhasil` boolean | Index pada `login_id` dan `ip` bersama waktu |
| `murid` | `pengguna_id`, `nis` text, `nisn` text null, `nik` text null, `jenis_kelamin` enum(L, P), `tempat_lahir` text null, `tanggal_lahir` date, `agama` text null, `alamat` text null, `no_hp` text null, `nama_wali` text, `telepon_wali` text, `foto_file_id` null, `status` enum(aktif, lulus, pindah, keluar), `tanggal_status` date | Satu ke satu dengan `pengguna`. `nis` unik dan selalu sama dengan `pengguna.login_id`. `nisn` unik, 10 digit. `nik` unik, 16 digit |
| `prestasi` | `murid_id`, `peringkat` text, `kegiatan` text, `tingkat` enum(sekolah, kecamatan, kabupaten, provinsi, nasional, internasional), `tanggal` date | Milik `murid`. Index pada `tanggal` |
| `rps_materi`, `rps_evaluasi`, `rps_referensi` | `pengajaran_id`, `urutan`, dan isi masing-masing bagian | Milik `pengajaran`, ikut terhapus. `pertemuan.rps_materi_id` menunjuk ke `rps_materi` |
| `persetujuan_wali` | `murid_id`, `tanggal` date, `file_id` null, `foto_publik` boolean, `ditarik_at` timestamptz null, `dicatat_oleh` | Berlaku selama `ditarik_at` kosong |
| `pegawai` | `pengguna_id`, `nip` text null, `nuptk` text null, `nik` text null, `agama` text null, `jenis_kelamin` enum(L, P) null, `telepon` text null, `jabatan` text null | Satu ke satu dengan `pengguna`. Berisi guru, staf, dan kepala sekolah |
| `permintaan_data` | `murid_id`, `pemohon` text, `jenis` enum(salinan, perbaikan, penarikan), `catatan` text, `selesai_at` timestamptz null, `ditangani_oleh` | Catatan permintaan orang tua/wali atau murid (PRV-03) |

### 8.4 Kelas, jadwal, dan absensi

| Tabel | Kolom | Relasi dan aturan |
|---|---|---|
| `tahun_ajaran` | `nama` text, `mulai` date, `selesai` date, `aktif` boolean | `nama` unik, misalnya 2026/2027. Hanya satu yang aktif |
| `semester` | `tahun_ajaran_id`, `jenis` enum(ganjil, genap), `mulai` date, `selesai` date, `tanggal_rapor` date null, `bobot_tugas` smallint, `bobot_ulangan` smallint, `bobot_tengah` smallint, `bobot_akhir` smallint, `aktif` boolean | Jumlah keempat bobot harus 100. Hanya satu yang aktif |
| `hari_libur` | `tanggal` date, `keterangan` text | `tanggal` unik |
| `kelas` | `tahun_ajaran_id`, `nama` text, `tingkat` smallint, `jenis` enum(reguler, pilihan), `jurusan` enum(IPA, IPS) null, `wali_kelas_id` null | `wali_kelas_id` menunjuk ke `pegawai`. Nama unik per tahun ajaran. Satu guru paling banyak menjadi wali satu kelas per tahun ajaran |
| `anggota_kelas` | `kelas_id`, `murid_id`, `nomor_absen` smallint, `mulai` date, `selesai` date null | Satu murid hanya punya satu keanggotaan kelas reguler yang masih berjalan. Diperiksa dalam transaksi yang sama saat menyimpan |
| `mata_pelajaran` | `kode` text, `nama` text, `batas_tuntas` smallint, `urutan_rapor` smallint, `aktif` boolean | `kode` unik |
| `pengajaran` | `nomor` serial, `semester_id`, `kelas_id`, `mata_pelajaran_id`, `guru_id`, `selesai_at` timestamptz null | `guru_id` menunjuk ke `pegawai`. Unik per semester, kelas, dan mata pelajaran. `selesai_at` diisi saat nilai ditandai selesai (RPR-01) |
| `jam_sekolah` | `berlaku_mulai` date, `jam` jsonb, `dibuat_oleh` | `berlaku_mulai` unik. Berlaku sampai baris berikutnya |
| `jadwal` | `pengajaran_id`, `hari` smallint (1 = Senin sampai 5 = Jumat), `jam_mulai` time, `jam_selesai` time, `ruang` text, `berlaku_mulai` date, `berlaku_selesai` date null | Mengubah jadwal berarti menutup baris lama dan membuat baris baru, supaya riwayatnya utuh |
| `pertemuan` | `jadwal_id`, `pengajaran_id`, `tanggal` date, `jam_mulai` time, `jam_selesai` time, `terlaksana` boolean, `diisi_oleh`, `diisi_at` timestamptz, `lengkap` boolean, `topik` text null, `rps_materi_id` null, `divalidasi_oleh` null, `divalidasi_at` timestamptz null | Unik per jadwal dan tanggal. Barisnya dibuat saat guru menyimpan absensi |
| `absensi` | `pertemuan_id`, `murid_id`, `status` enum(hadir, sakit, izin, alpa), `catatan` text null | Unik per pertemuan dan murid. Berisi catatan asli guru |
| `izin_murid` | `murid_id`, `jenis` enum(sakit, izin), `mulai` date, `selesai` date, `keterangan` text, `file_id` null, `dicatat_oleh` | `selesai` tidak boleh sebelum `mulai`. Mengubah tampilan status alpa (ABS-03), bukan isi `absensi` |

### 8.5 Nilai dan rapor

| Tabel | Kolom | Relasi dan aturan |
|---|---|---|
| `penilaian` | `pengajaran_id`, `judul` text, `kategori` enum(tugas, ulangan, tengah_semester, akhir_semester), `tanggal` date, `dihitung` boolean, `terbit_at` timestamptz null | Murid hanya menerima penilaian yang `terbit_at`-nya terisi |
| `nilai` | `penilaian_id`, `murid_id`, `skor` numeric(5,2) null, `dikecualikan` boolean | Unik per penilaian dan murid. `skor` 0–100. Kalau `dikecualikan` bernilai benar, `skor` harus kosong |
| `capaian` | `pengajaran_id`, `murid_id`, `deskripsi` text | Unik per pengajaran dan murid |
| `rapor` | `murid_id`, `semester_id`, `kelas_id`, `status` enum(draf, diajukan, dikembalikan, disetujui), `catatan_wali` text null, `spiritual_predikat`, `spiritual_deskripsi`, `sosial_predikat`, `sosial_deskripsi`, `ekstrakurikuler` jsonb, `keputusan` enum(naik, tinggal, lulus) null, `alasan_kembali` text null, `diajukan_at` timestamptz null | Unik per murid dan semester. Kalau barisnya belum ada, statusnya dianggap draf |
| `rapor_versi` | `rapor_id`, `versi` smallint, `isi` jsonb, `disetujui_oleh`, `disetujui_at` timestamptz | Unik per rapor dan versi. Tidak pernah diubah. PDF dibuat dari kolom `isi`, jadi hasilnya selalu sama |
| `koreksi_rapor` | `rapor_id`, `pengajaran_id` null, `diajukan_oleh`, `alasan` text, `status` enum(menunggu, disetujui, ditolak, selesai), `catatan_keputusan` text null, `diputuskan_oleh` null, `diputuskan_at` timestamptz null | `pengajaran_id` kosong berarti koreksi catatan dan kehadiran. Hanya satu koreksi yang masih berjalan per rapor |

### 8.6 Materi, tugas, dan file

| Tabel | Kolom | Relasi dan aturan |
|---|---|---|
| `file` | `kunci` text, `nama_asli` text, `tipe` text, `ukuran` integer, `pengunggah_id`, `tujuan` text | Isi file ada di object storage. `kunci` unik dan acak |
| `materi` | `pengajaran_id`, `judul` text, `deskripsi` text null, `file_id` null, `tautan` text null | Tepat satu dari `file_id` atau `tautan` terisi |
| `tugas` | `pengajaran_id`, `penilaian_id`, `judul` text, `instruksi` text, `file_id` null, `batas_waktu` timestamptz, `terima_terlambat` boolean | `penilaian_id` unik |
| `pengumpulan` | `tugas_id`, `murid_id`, `dikumpulkan_at` timestamptz, `terlambat` boolean, `catatan` text null, `umpan_balik` text null | Unik per tugas dan murid. Skornya ada di tabel `nilai` |
| `pengumpulan_file` | `pengumpulan_id`, `file_id` | Paling banyak 5 file per pengumpulan |

### 8.7 Surat

| Tabel | Kolom | Relasi dan aturan |
|---|---|---|
| `surat` | `murid_id`, `jenis` enum(keterangan_aktif), `keperluan` text, `status` enum(diajukan, menunggu_persetujuan, dikembalikan, terbit, ditolak, dibatalkan), `alasan` text null, `tahun` smallint null, `urutan` integer null, `nomor` text null, `isi` jsonb null, `kode_verifikasi` text null, `diproses_oleh` null, `disetujui_oleh` null, `terbit_at` timestamptz null | `nomor` dan `kode_verifikasi` unik. Pasangan `tahun` dan `urutan` unik. `isi` adalah salinan data saat surat terbit |

### 8.8 Situs dan sistem

| Tabel | Kolom | Relasi dan aturan |
|---|---|---|
| `berita` | `judul` text, `slug` text, `ringkasan` text, `isi` text, `gambar_file_id` null, `teks_alternatif` text null, `izin_foto` boolean, `status` enum(draf, terbit), `terbit_at` timestamptz null, `penulis_id` | `slug` unik. Berita pindahan memakai slug lama |
| `pengumuman` | `judul` text, `isi` text, `sasaran` enum(publik, semua, peran, kelas), `peran` text null, `kelas_id` null, `mulai` date, `selesai` date, `pembuat_id` | `peran` atau `kelas_id` terisi sesuai `sasaran` |
| `galeri` | `file_id`, `keterangan` text, `teks_alternatif` text, `urutan` smallint | – |
| `area_sekolah` | `kode` enum(Kelas, Perpustakaan, Lab, Lapangan), `nama` text, `deskripsi` text, `foto_file_id` null | `kode` unik dan cocok dengan objek `Titik{kode}` di file 3D |
| `pengaturan_sekolah` | `nama` text, `npsn` text, `alamat` text, `telepon` text, `email` text, `logo_file_id` null, `tautan_layanan` jsonb, `zona_waktu` text, `format_nomor_surat` text, `sejarah` text, `visi` text, `misi` text | Hanya satu baris |
| `impor` | `jenis` enum(murid, pegawai), `file_id`, `status` enum(diperiksa, tersimpan), `jumlah_baris` integer, `kesalahan` jsonb, `pengunggah_id` | File unggahan dihapus setelah disimpan, atau setelah 24 jam |
| `log_perubahan` | `pengguna_id` null, `aksi` text, `tabel` text, `baris_id` uuid null, `sebelum` jsonb null, `sesudah` jsonb null, `alasan` text null, `ip` inet null | Database menolak perubahan, dan menolak penghapusan sebelum baris berumur 5 tahun. Tidak punya `diubah_at` |
| `kejadian` | `jenis` text, `keterangan` text | Error aplikasi dan hasil backup untuk pemantau server (bagian 11.5), tanpa data pribadi. Dihapus setelah 90 hari |

### 8.9 Data contoh

Perintah `npm run seed` membuat satu sekolah kecil untuk pengujian. Kata sandi semua akun contoh dibaca dari variabel `SEED_PASSWORD`. Perintah ini menolak berjalan di produksi.

| Akun contoh | Keadaan yang bisa diuji |
|---|---|
| Staf A dan staf B | Semua tugas staf, dan aturan staf terakhir tidak bisa dinonaktifkan |
| Kepala sekolah | Ada rapor, koreksi, dan surat yang menunggu persetujuan |
| Guru Matematika, wali kelas X-1 | Absensi hari ini belum diisi, satu rapor dikembalikan, menu wali kelas tampil |
| Guru Fisika, bukan wali kelas | Mengajar X-1 dan satu kelas pilihan tingkat XI. Menu wali kelas tidak tampil |
| Guru Bahasa Indonesia, hanya mengajar XI-1 | Mendapat 404 saat membuka nilai X-1 |
| Murid X-1 pertama | Rapor versi 2, surat sudah terbit |
| Murid X-1 kedua | Rapor dikembalikan, surat sakit tiga hari |
| Murid XI-1 dan murid XI-2 | Berada di kelas pilihan Fisika yang sama |
| Murid tanpa persetujuan orang tua/wali | Tidak bisa login |
| Murid yang lulus 91 hari lalu | Tidak bisa login |
| Murid dengan kata sandi awal | Diarahkan ke halaman ganti kata sandi |

---

## 9. Daftar API

### 9.1 Aturan umum

- Semua alamat diawali `/api` dan memakai JSON, kecuali unggah dan unduh file.
- Pengguna dikenali dari cookie sesi. Permintaan selain GET harus berasal dari alamat situs sendiri, diperiksa lewat header `Origin`.
- "Murid sendiri", "guru pengampu", dan "wali kelas" berarti server memeriksa hubungan pengguna dengan datanya. Wali kelas hanya menerima baris murid di kelasnya, termasuk saat membuka nilai kelas pilihan.
- Daftar memakai `halaman` dan `per_halaman` (awalnya 25, paling banyak 100), lalu menjawab `data` dan `total`.
- PUT dan PATCH menyertakan `diubah_at` terakhir yang diketahui halaman. Kalau datanya sudah diubah orang lain, server menjawab `DATA_BERUBAH`.

Bentuk jawaban error:

```json
{ "kode": "NILAI_TERKUNCI", "pesan": "Rapor murid ini sudah diajukan.", "rincian": [] }
```

Error yang berlaku untuk semua API:

| HTTP | Kode | Arti |
|---|---|---|
| 401 | `BELUM_LOGIN` | Sesi tidak ada atau sudah berakhir |
| 403 | `TIDAK_DIIZINKAN` | Peran ini tidak boleh memakai API tersebut |
| 403 | `WAJIB_GANTI_SANDI` | Kata sandi awal belum diganti |
| 404 | `TIDAK_DITEMUKAN` | Data tidak ada atau di luar hak pengguna |
| 409 | `DATA_BERUBAH` | Data sudah diubah orang lain sejak halaman dibuka |
| 409 | `STATUS_TIDAK_SESUAI` | Tindakan tidak cocok dengan status saat ini |
| 413 | `FILE_TERLALU_BESAR` | File melewati batas ukuran |
| 415 | `JENIS_FILE_DITOLAK` | Isi file tidak sesuai jenis yang diterima |
| 422 | `ISIAN_TIDAK_VALID` | Ada isian yang salah. `rincian` menyebut kolom dan alasannya |
| 429 | `TERLALU_SERING` | Batas jumlah permintaan terlampaui |

Kolom "Error khusus" di bawah hanya berisi error tambahan di luar daftar ini.

### 9.2 Login dan akun

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| POST `/api/auth/login` | Publik | `login_id`, `kata_sandi` | `peran`, `wajib_ganti_sandi`, cookie sesi | 401 `LOGIN_GAGAL`, 403 `AKUN_BELUM_AKTIF`, 429 `LOGIN_TERKUNCI` |
| POST `/api/auth/logout` | Semua peran | – | 204 | – |
| GET `/api/auth/saya` | Semua peran | – | Profil, peran, kelas yang diwalikan | – |
| POST `/api/auth/aktif` | Semua peran | – | 204, dan batas waktu sesi diperpanjang | 401 `BELUM_LOGIN` |
| POST `/api/auth/ganti-sandi` | Semua peran | `sandi_lama`, `sandi_baru` | 204 | 422 `SANDI_DITOLAK` |
| POST `/api/auth/lupa-sandi` | Publik | `email` | 202, jawabannya selalu sama | – |
| POST `/api/auth/reset-sandi` | Publik | `token`, `sandi_baru` | 204 | 410 `TAUTAN_KEDALUWARSA`, 422 `SANDI_DITOLAK` |
| POST `/api/murid/{id}/reset-sandi` | Staf | – | Kartu akun, tampil sekali | – |
| POST `/api/kelas/{id}/reset-sandi` | Staf | – | PDF kartu akun satu kelas | – |
| POST `/api/akun/{id}/nonaktifkan` | Staf | `alasan` | Status akun | 403 `AKUN_DILINDUNGI`, 409 `STAF_TERAKHIR` |
| POST `/api/akun/{id}/aktifkan` | Staf | – | Status akun | 403 `AKUN_DILINDUNGI`, 409 `PERSETUJUAN_BELUM_ADA` |

### 9.3 Data induk

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/murid` | Staf, kepala sekolah | `cari`, `kelas_id`, `status` | Daftar murid | – |
| POST `/api/murid` | Staf | Data murid, `kelas_id` | Data murid dan kartu akun | 409 `NIS_SUDAH_ADA` |
| GET `/api/murid/{id}` | Murid sendiri, wali kelas, staf, kepala sekolah | – | Data lengkap murid | – |
| PATCH `/api/murid/{id}` | Staf | Kolom yang diubah | Data murid | 409 `NIS_SUDAH_ADA` |
| PUT `/api/murid/{id}/persetujuan` | Staf | `tanggal`, `file_id`, `foto_publik`, `ditarik` | Status persetujuan | – |
| GET `/api/murid/{id}/salinan-data` | Staf | – | File ZIP | – |
| GET, POST `/api/permintaan-data` | Staf | `murid_id`, `pemohon`, `jenis`, `catatan` | Daftar atau catatan baru | – |
| PATCH `/api/permintaan-data/{id}` | Staf | `catatan`, `selesai` | Catatan permintaan | – |
| GET `/api/pegawai` | Staf, kepala sekolah | `cari`, `peran` | Daftar pegawai | – |
| POST `/api/pegawai` | Staf | Data pegawai dengan peran guru atau staf | Data pegawai dan kartu akun | 403 `AKUN_DILINDUNGI`, 409 `EMAIL_SUDAH_ADA` |
| PATCH `/api/pegawai/{id}` | Staf | Kolom yang diubah | Data pegawai | 403 `AKUN_DILINDUNGI`, 409 `EMAIL_SUDAH_ADA` |
| GET `/api/impor/template/{jenis}` | Staf | `murid` atau `pegawai` | File `.xlsx` | – |
| POST `/api/impor/periksa` | Staf | File `.xlsx`, `jenis` | `impor_id`, jumlah baris, daftar kesalahan | – |
| POST `/api/impor/{id}/simpan` | Staf | – | PDF kartu akun | 409 `MASIH_ADA_KESALAHAN`, 410 `IMPOR_KEDALUWARSA` |
| GET `/api/ekspor/{jenis}` | Staf | `murid`, `pegawai`, `kelas`, atau `jadwal` | File `.xlsx` | – |
| GET, POST `/api/tahun-ajaran` | Staf. GET juga kepala sekolah | `nama`, `mulai`, `selesai` | Tahun ajaran | – |
| GET, POST `/api/semester` | Staf. GET juga kepala sekolah | Tanggal dan empat bobot | Semester | 422 `BOBOT_BUKAN_100` |
| PATCH `/api/semester/{id}` | Staf | Tanggal, bobot, `aktif` | Semester | 409 `BOBOT_TERKUNCI`, 422 `BOBOT_BUKAN_100` |
| GET, POST `/api/hari-libur` | Staf. GET juga kepala sekolah | `tanggal`, `keterangan` | Hari libur | – |
| DELETE `/api/hari-libur/{id}` | Staf | – | 204 | – |
| GET, POST `/api/kelas` | Staf. GET juga kepala sekolah | `nama`, `tingkat`, `jenis`, `jurusan`, `wali_kelas_id` | Kelas | 409 `WALI_SUDAH_DIPAKAI` |
| GET, PATCH `/api/kelas/{id}` | Staf. GET juga wali kelas dan kepala sekolah | Kolom yang diubah | Kelas dan anggotanya | 409 `WALI_SUDAH_DIPAKAI` |
| POST `/api/kelas/{id}/anggota` | Staf | `murid_id`, `mulai` | Keanggotaan | 409 `SUDAH_PUNYA_KELAS` |
| PATCH `/api/anggota-kelas/{id}` | Staf | `nomor_absen` | Keanggotaan | – |
| POST `/api/anggota-kelas/{id}/pindah` | Staf | `kelas_tujuan_id`, `mulai` | Keanggotaan baru | – |
| GET, POST `/api/mapel` | Staf. GET juga kepala sekolah | `kode`, `nama`, `batas_tuntas` | Mata pelajaran | – |
| PATCH `/api/mapel/{id}` | Staf | Kolom yang diubah | Mata pelajaran | – |
| GET `/api/pengajaran` | Guru (miliknya), staf, kepala sekolah | `semester_id`, `kelas_id` | Daftar pengampu | – |
| POST `/api/pengajaran` | Staf | `semester_id`, `kelas_id`, `mata_pelajaran_id`, `guru_id` | Pengampu | 409 `PENGAMPU_SUDAH_ADA` |
| PATCH `/api/pengajaran/{id}` | Staf | `guru_id` | Pengampu | – |
| POST `/api/naik-kelas` | Staf | `kelas_asal_id`, daftar `murid_id` dan `kelas_tujuan_id` | Jumlah murid yang dipindahkan | 409 `RAPOR_BELUM_DISETUJUI` |

### 9.4 Jadwal dan absensi

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/jadwal` | Semua peran, sesuai haknya | `kelas_id`, `minggu` | Jadwal dan hari libur | – |
| GET, PUT `/api/jam-sekolah` | Staf | `berlaku_mulai`, `biasa`, `jumat` | Jam sekolah, atau jumlah jadwal yang digeser | 409 `ABSENSI_SUDAH_TERISI` |
| GET `/api/pelajaran/{id}`, `/rekap`, `/jurnal`, `/rps` | Murid di kelas itu, guru pengampu | – | Rincian pelajaran, rekap kehadiran, daftar pertemuan, dan RPS | 404 |
| PUT `/api/pelajaran/{id}/rps`, POST `/api/pelajaran/{id}/rps/salin` | Guru pengampu | `materi`, `evaluasi`, `referensi`, atau `dari` | – | 409 `RPS_SUDAH_ADA` |
| GET, PATCH `/api/jurnal/{jadwalId}/{tanggal}` | Baca: murid di kelas itu dan guru pengampu. Ubah: guru pengampu | `murid`, `topik`, `rps_materi_id` | Satu pertemuan | 409 `ABSENSI_TERKUNCI`, 422 `TANGGAL_TIDAK_SESUAI` |
| POST, DELETE `/api/jurnal/{jadwalId}/{tanggal}/qr` | Guru pengampu | `mulai` | Kode QR, jumlah hadir, dan murid yang belum diabsen | 409 `QR_DITUTUP` |
| GET, POST `/api/pelajaran/{id}/qr` | Murid di kelas itu | `kode` | Apakah QR sedang tampil, atau tercatat hadir | 409 `QR_DITUTUP`, `SUDAH_DIABSEN`, 422 `QR_TIDAK_BERLAKU` |
| POST `/api/jurnal/{jadwalId}/{tanggal}/validasi` | Murid di kelas itu | `topik`, `rps_materi_id` | – | 409 `ABSENSI_BELUM_LENGKAP`, `SUDAH_DIVALIDASI` |
| POST `/api/jadwal` | Staf | Pengampu, hari, jam, ruang, `berlaku_mulai` | Jadwal | 409 `JADWAL_BENTROK` |
| PATCH, DELETE `/api/jadwal/{id}` | Staf | Kolom yang diubah, `berlaku_mulai` | Jadwal | 409 `JADWAL_BENTROK` |
| GET `/api/absensi` | Guru | `tanggal` atau `belum_diisi` | Daftar pertemuan dan statusnya | – |
| GET `/api/absensi/{jadwalId}/{tanggal}` | Guru pengampu, wali kelas, kepala sekolah | – | Daftar murid dan status | – |
| PUT `/api/absensi/{jadwalId}/{tanggal}` | Guru pengampu | `terlaksana`, daftar `murid_id`, `status`, `catatan` | Pertemuan | 409 `ABSENSI_TERKUNCI`, 422 `TANGGAL_TIDAK_SESUAI` |
| GET `/api/kehadiran` | Murid sendiri, wali kelas, kepala sekolah | `murid_id` atau `kelas_id`, `semester_id` | Persentase dan rincian | – |
| GET `/api/izin` | Murid sendiri, wali kelas, kepala sekolah | `murid_id`, `kelas_id` | Daftar surat | – |
| POST `/api/izin` | Wali kelas | `murid_id`, `jenis`, `mulai`, `selesai`, `keterangan`, `file_id` | Surat | 409 `ABSENSI_TERKUNCI` |
| PATCH, DELETE `/api/izin/{id}` | Wali kelas | Kolom yang diubah | Surat | 409 `ABSENSI_TERKUNCI` |

### 9.5 Nilai

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/pengajaran/{id}/nilai` | Guru pengampu, wali kelas, kepala sekolah | – | Penilaian, skor, nilai akhir sementara, capaian, status rapor per murid | – |
| POST `/api/pengajaran/{id}/penilaian` | Guru pengampu | `judul`, `kategori`, `tanggal`, `dihitung` | Penilaian | – |
| PATCH, DELETE `/api/penilaian/{id}` | Guru pengampu | Kolom yang diubah | Penilaian | 409 `NILAI_TERKUNCI`, 409 `SUDAH_ADA_SKOR` |
| POST `/api/penilaian/{id}/terbitkan` | Guru pengampu | – | Waktu terbit | – |
| PUT `/api/penilaian/{id}/skor` | Guru pengampu | Daftar `murid_id`, `skor` atau `dikecualikan`, `alasan` | Skor dan nilai akhir sementara | 409 `NILAI_TERKUNCI`, 422 `ALASAN_WAJIB` |
| PUT `/api/pengajaran/{id}/capaian` | Guru pengampu | Daftar `murid_id`, `deskripsi` | Capaian | 409 `NILAI_TERKUNCI` |
| POST `/api/pengajaran/{id}/selesai` | Guru pengampu | – | Waktu selesai | 409 `NILAI_BELUM_LENGKAP`, dengan daftar yang kurang |
| GET `/api/pengajaran/{id}/ekspor` | Guru pengampu | – | File `.xlsx` | – |
| GET `/api/nilai/{id}/riwayat` | Guru pengampu, kepala sekolah | – | Daftar perubahan | – |
| GET `/api/nilai-saya` | Murid | `semester_id` | Nilai akhir, nilai rata-rata semester, dan skor yang sudah terbit | – |
| GET `/api/riwayat-akademik` | Murid | – | Mata pelajaran, nilai akhir, dan nilai rata-rata per semester dari rapor yang sudah disetujui | – |

### 9.6 Rapor

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/rapor-saya` | Murid | – | Daftar rapor yang sudah terbit | – |
| GET `/api/kelas/{id}/rapor` | Wali kelas, kepala sekolah. Staf hanya yang disetujui | `semester_id` | Daftar rapor dan kelengkapannya | – |
| GET `/api/rapor/{id}` | Wali kelas, kepala sekolah. Murid sendiri dan staf hanya versi terbit | `versi` | Isi rapor | – |
| GET `/api/rapor/{id}/pdf` | Murid sendiri, wali kelas, staf, kepala sekolah | `versi` | PDF versi terbit | – |
| GET `/api/kelas/{id}/rapor/pdf` | Wali kelas, staf, kepala sekolah | `semester_id` | Satu PDF berisi semua rapor yang sudah disetujui di kelas itu | – |
| PATCH `/api/rapor/{id}` | Wali kelas | `spiritual_predikat`, `spiritual_deskripsi`, `sosial_predikat`, `sosial_deskripsi`, `catatan_wali`, `ekstrakurikuler`, `keputusan` | Rapor | 409 `RAPOR_TERKUNCI` |
| POST `/api/kelas/{id}/rapor/ajukan` | Wali kelas | Daftar `rapor_id` | Rapor yang terkirim, dan yang belum lengkap beserta alasannya | – |
| POST `/api/kelas/{id}/rapor/setujui` | Kepala sekolah | Daftar `rapor_id` | Versi yang terbit | – |
| POST `/api/rapor/{id}/kembalikan` | Kepala sekolah | `alasan` | Rapor | – |
| GET `/api/koreksi` | Guru dan wali kelas (miliknya), kepala sekolah | `status` | Daftar koreksi | – |
| POST `/api/koreksi` | Guru pengampu, wali kelas | `rapor_id`, `pengajaran_id`, `alasan` | Koreksi | 409 `KOREKSI_MASIH_BERJALAN` |
| POST `/api/koreksi/{id}/putuskan` | Kepala sekolah | `disetujui`, `catatan` | Koreksi | – |

### 9.7 Materi, tugas, dan file

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/materi` | Murid (kelasnya), guru (miliknya), kepala sekolah | `pengajaran_id` | Daftar materi | – |
| POST `/api/materi` | Guru pengampu | `pengajaran_id`, `judul`, `deskripsi`, `file_id` atau `tautan` | Materi | – |
| PATCH, DELETE `/api/materi/{id}` | Guru pengampu | Kolom yang diubah | Materi | – |
| GET `/api/tugas` | Murid (kelasnya), guru (miliknya), kepala sekolah | `pengajaran_id`, `status` | Daftar tugas | – |
| GET `/api/tugas/{id}` | Murid (kelasnya), guru pengampu, kepala sekolah | – | Tugas. Untuk murid, beserta pengumpulannya | – |
| POST `/api/tugas` | Guru pengampu | Isi tugas, `batas_waktu`, `terima_terlambat`, `dihitung` | Tugas dan penilaiannya | – |
| PATCH, DELETE `/api/tugas/{id}` | Guru pengampu | Kolom yang diubah | Tugas | 409 `SUDAH_ADA_PENGUMPULAN` |
| PUT `/api/tugas/{id}/pengumpulan` | Murid | 1–5 `file_id`, `catatan` | Pengumpulan dan label terlambat | 409 `BATAS_WAKTU_LEWAT`, 409 `SUDAH_DINILAI` |
| GET `/api/tugas/{id}/pengumpulan` | Guru pengampu, kepala sekolah | – | Daftar murid dan status pengumpulan | – |
| PATCH `/api/pengumpulan/{id}` | Guru pengampu | `skor`, `umpan_balik`, `alasan` | Pengumpulan dan skor | 409 `NILAI_TERKUNCI`, 422 `ALASAN_WAJIB` |
| POST `/api/file` | Semua peran | File, `tujuan` | `file_id` | – |
| GET `/api/file/{id}` | Mengikuti hak atas data yang memakai file itu | – | Dialihkan ke tautan yang berlaku 5 menit | – |

### 9.8 Surat

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/surat` | Murid sendiri, staf, kepala sekolah | `status` | Daftar pengajuan | – |
| GET `/api/surat/{id}` | Murid sendiri, staf, kepala sekolah | – | Isi dan status surat | – |
| POST `/api/surat` | Murid | `keperluan` | Pengajuan | 409 `PENGAJUAN_MASIH_BERJALAN` |
| POST `/api/surat/{id}/batalkan` | Murid sendiri | – | Pengajuan | – |
| POST `/api/surat/{id}/teruskan` | Staf | `keperluan` | Pengajuan | 409 `MURID_TIDAK_AKTIF` |
| POST `/api/surat/{id}/tolak` | Staf | `alasan` | Pengajuan | – |
| POST `/api/surat/{id}/setujui` | Kepala sekolah | – | Nomor surat | – |
| POST `/api/surat/{id}/kembalikan` | Kepala sekolah | `alasan` | Pengajuan | – |
| GET `/api/surat/{id}/pdf` | Murid sendiri, staf, kepala sekolah | – | PDF surat yang sudah terbit | – |
| GET `/api/verifikasi/{kode}` | Publik | – | Nomor, nama, jenis, tanggal terbit, status | – |

### 9.9 Situs, dashboard, dan laporan

| Method dan path | Peran | Input | Output | Error khusus |
|---|---|---|---|---|
| GET `/api/publik/situs` | Publik | – | Profil, kontak, tautan layanan, dan empat area sekolah | – |
| GET `/api/publik/berita` | Publik | `halaman` | Berita yang sudah terbit | – |
| GET `/api/publik/berita/{slug}` | Publik | – | Isi berita | – |
| GET `/api/publik/pengumuman` | Publik | `halaman` | Pengumuman dengan sasaran publik | – |
| GET `/api/publik/galeri` | Publik | – | Foto galeri | – |
| GET, POST `/api/berita` | Staf | Isi berita | Berita, termasuk draf | – |
| PATCH, DELETE `/api/berita/{id}` | Staf | Kolom yang diubah, `status` | Berita | – |
| POST `/api/galeri` | Staf | `file_id`, `keterangan`, `teks_alternatif` | Foto galeri | – |
| PATCH, DELETE `/api/galeri/{id}` | Staf | Kolom yang diubah | Foto galeri | – |
| PATCH `/api/situs` | Staf | Sejarah, visi, misi, kontak, `tautan_layanan` | Profil sekolah | – |
| PATCH `/api/area/{kode}` | Staf | `nama`, `deskripsi`, `foto_file_id` | Area sekolah | – |
| GET `/api/pengumuman` | Semua peran, sesuai sasaran | – | Pengumuman yang masih berlaku | – |
| POST `/api/pengumuman` | Staf | Isi, sasaran, `mulai`, `selesai` | Pengumuman | – |
| PATCH, DELETE `/api/pengumuman/{id}` | Staf | Kolom yang diubah | Pengumuman | – |
| GET, PATCH `/api/pengaturan` | Staf | Nama, logo, zona waktu, format nomor surat | Pengaturan | – |
| GET, POST `/api/prestasi`; PATCH, DELETE `/api/prestasi/{id}` | Staf | `murid_id`, `peringkat`, `kegiatan`, `tingkat`, `tanggal` | Prestasi | 409 `PERSETUJUAN_BELUM_ADA` |
| GET `/api/dashboard` | Semua peran | – | Isi dashboard sesuai LAP-01 | – |
| GET `/api/ringkasan` | Kepala sekolah | `semester_id` | Angka sesuai LAP-02 | – |
| GET `/api/laporan/{jenis}` | Kepala sekolah. Staf hanya `warga-sekolah` | `kehadiran`, `nilai`, atau `warga-sekolah`, beserta periodenya | PDF | – |
| GET `/api/log` | Kepala sekolah | `pengguna_id`, `tabel`, rentang tanggal | Daftar log | – |
| GET `/api/sehat` | Publik | – | Website dan database hidup | 503 `TIDAK_SEHAT` |
| GET `/api/masa-simpan` | Staf | – | Data yang masa simpannya habis | – |
| POST `/api/masa-simpan/hapus` | Staf | `jenis`, `konfirmasi` | Jumlah data yang dihapus | – |

---

## 10. Kebutuhan nonfungsional

### 10.1 Keamanan

- Seluruh situs memakai HTTPS dan HSTS.
- Kata sandi disimpan sebagai hash Argon2id dengan memori minimal 19 MiB, 2 iterasi, dan paralelisme 1.
- Token sesi berupa 256 bit acak. Yang disimpan di database hanya hash-nya. Cookie memakai `HttpOnly`, `Secure`, dan `SameSite=Lax`.
- Semua isian diperiksa di server. Query database lewat Prisma, tidak pernah dengan menyambung teks SQL.
- Content Security Policy hanya mengizinkan skrip dari domain sendiri yang membawa nonce permintaan itu.
- Jenis file diperiksa dari isinya, bukan dari namanya. File pribadi disimpan di bucket tertutup dan dibuka lewat tautan yang berlaku 5 menit.
- Satu sesi dibatasi 300 permintaan per menit.
- Staging hanya memakai data contoh, tidak pernah data murid asli.
- Pemeriksaan celah keamanan pustaka berjalan otomatis setiap minggu. Celah tingkat tinggi diperbaiki dalam 7 hari.

### 10.2 Privasi dan perlindungan data

| Aturan | Pengaruhnya ke website ini |
|---|---|
| UU 27/2022 tentang Pelindungan Data Pribadi, Pasal 4, 25, dan 46 | Data anak termasuk data pribadi spesifik. Pemrosesannya membutuhkan persetujuan orang tua/wali. Kebocoran data wajib diberitahukan secara tertulis paling lambat 3 × 24 jam |
| PP 33/2026, berlaku mulai 16 Januari 2027 | Aturan pelaksana UU di atas. Persetujuan orang tua/wali harus diverifikasi dan bisa dibuktikan. Pemrosesan berisiko tinggi membutuhkan penilaian dampak. Pemrosesan untuk pelayanan publik mewajibkan penunjukan pejabat pelindungan data pribadi. Sebagai sekolah negeri, sekolah ini kemungkinan termasuk |
| PP 17/2025 (PP Tunas) dan Permenkomdigi 9/2026 | Mengatur layanan digital yang bisa diakses anak. Belum jelas apakah website sekolah termasuk. MVP sengaja tidak punya chat, komentar, atau iklan |
| PP 71/2019 | Penyelenggara sistem elektronik lingkup publik wajib menyimpan data di Indonesia. Sekolah negeri kemungkinan termasuk, jadi server dan backup ditempatkan di Indonesia |

Isi PP 33/2026 di atas berasal dari berita dan ulasan firma hukum, bukan dari naskah resminya. Minta orang yang paham hukum memeriksanya sebelum peluncuran (pertanyaan terbuka 6).

**Masa simpan data** [ASUMSI 17]

| Data | Disimpan sampai |
|---|---|
| Data pokok murid dan rapor yang sudah disetujui | Seterusnya, sebagai pengganti buku induk |
| Skor per penilaian, absensi, dan surat keterangan | 3 tahun setelah murid lulus atau keluar |
| Foto murid, alamat, nomor HP murid, dan kontak orang tua/wali | 1 tahun setelah murid lulus atau keluar |
| Foto surat izin dan surat dokter | Akhir tahun ajaran |
| File tugas murid | 1 tahun setelah tahun ajaran berakhir |
| Log perubahan | 5 tahun |
| Percobaan login dan sesi | 90 hari |
| Backup | 30 hari |

**Kalau data bocor**

1. Putus akses yang terdampak: cabut semua sesi dan ganti kunci yang mungkin diketahui orang lain.
2. Kepala sekolah menunjuk satu penanggung jawab. Catat waktu kejadian diketahui.
3. Tentukan dari log data siapa saja yang terbuka.
4. Paling lambat 3 × 24 jam, kirim pemberitahuan tertulis kepada orang tua/wali yang terdampak dan lembaga yang berwenang. Isinya: data yang terbuka, kapan dan bagaimana terjadinya, serta langkah pemulihannya.

### 10.3 Performa dan kapasitas

| Hal | Target |
|---|---|
| LCP beranda | 2,5 detik untuk 75% kunjungan dari HP |
| Jawaban API untuk membaca data | 500 milidetik untuk 95% permintaan |
| Jawaban API untuk menyimpan data | 800 milidetik untuk 95% permintaan |
| Pengguna aktif bersamaan | 350 orang dengan kedua target di atas tetap terpenuhi |
| Beban puncak | 1.000 murid membuka rapor dalam 10 menit tanpa error |

Perkiraan data dalam satu tahun ajaran, dipakai untuk menentukan ukuran server:

| Data | Hitungan | Jumlah |
|---|---|---|
| Akun | 1.000 murid + 50 guru + 6 staf + 1 kepala sekolah | 1.057 akun |
| Absensi | 1.000 murid × 22 pertemuan per minggu × 36 minggu | 792.000 baris |
| Skor | 1.000 murid × 14 mata pelajaran × 8 penilaian × 2 semester | 224.000 baris |
| File tugas | 1.000 murid × 2 tugas per minggu × 2 MB × 36 minggu | Sekitar 144 GB |

Jumlah pertemuan, penilaian, dan ukuran file adalah perkiraan. Ganti dengan angka nyata setelah satu bulan pemakaian.

### 10.4 Aksesibilitas

- Memenuhi WCAG 2.2 tingkat AA.
- Kontras teks minimal 4,5:1. Ukuran teks isi minimal 16 piksel di HP. Halaman tetap bisa dipakai pada pembesaran 200%.
- Semua fungsi bisa dipakai dengan papan ketik, dengan penanda fokus yang terlihat.
- Setiap isian punya label. Pesan kesalahan muncul di dekat isiannya dan menjelaskan cara memperbaikinya.
- Pemeriksaan otomatis dengan axe berjalan di CI. Login, jadwal, absensi, dan rapor juga diuji manual dengan TalkBack di Android dan NVDA di Windows.

### 10.5 Keandalan dan backup

- Ketersediaan 99,5% per bulan, atau paling lama mati sekitar 3,6 jam. Perawatan dilakukan di luar jam sekolah.
- Database dan file dibackup setiap hari pukul 01.00, dienkripsi, dan disimpan 30 hari di penyedia lain yang juga berada di Indonesia.
- Kalau server rusak, data yang hilang paling banyak 24 jam dan layanan pulih dalam 4 jam.
- Pemulihan dari backup diuji sekali setiap semester dan hasilnya dicatat.

### 10.6 Kompatibilitas, bahasa, dan format

- Dua versi terakhir Chrome, Safari, Firefox, dan Edge. Lebar layar mulai 360 piksel.
- Bahasa Indonesia. Format tanggal "25 Desember 2026", jam "07.00", persentase "95,0%".
- Halaman portal dan verifikasi surat tidak masuk mesin pencari.

---

## 11. Arsitektur dan deployment

### 11.1 Gambaran

```mermaid
flowchart TD
    P[Browser pengunjung dan pengguna] --> C[CDN]
    C --> G[File 3D dan gambar publik]
    C --> W[Caddy untuk HTTPS]
    W --> N[Aplikasi Next.js berisi halaman dan API]
    N --> D[(PostgreSQL)]
    N --> S[(Object storage untuk file)]
    N --> M[Server email SMTP]
    D --> B[(Backup harian di penyedia lain)]
    S --> B
```

Halaman dan API berada dalam satu aplikasi. Sekolah dengan 1.057 akun tidak membutuhkan layanan terpisah atau sistem antrean. PDF dibuat saat diminta dari salinan data yang tidak berubah.

### 11.2 Teknologi

Teknologi yang diminta tidak perlu diganti. Versi di bawah adalah versi stabil di npm per 25 Desember 2026.

| Kebutuhan | Pilihan | Catatan |
|---|---|---|
| Runtime | Node.js 24 | Versi 24.11 ke atas |
| Aplikasi | Next.js 16.5 dengan App Router, React 19.3, TypeScript | – |
| Tampilan | Tailwind CSS 4.3 | – |
| Layanan online | Vercel (hosting), Supabase (database dan file), Cloudflare (DNS), Sentry (error), PostHog (statistik) | Data murid tidak dikirim ke Sentry dan PostHog. Rinciannya di README |
| Database | PostgreSQL 17 atau lebih baru, Prisma 7.10 | Paket klien Prisma di npm masih versi 7.10, jadi seluruh Prisma memakai versi itu |
| 3D | Three.js 0.188, React Three Fiber 9.8, Drei 10.7 | React Three Fiber 9.8 belum mendukung React 19.4. Tahan React di 19.3 sampai ada versi barunya |
| Validasi isian | Zod 4.6 | Skema yang sama dipakai di formulir dan API |
| Hash kata sandi | `@node-rs/argon2` 2.2 | – |
| PDF | `@react-pdf/renderer` 4.9 | Tidak membutuhkan browser di server |
| Excel | Diputuskan di Tahap 1 | ExcelJS 4.4 mencukupi, tetapi rilis stabil terakhirnya Oktober 2023. Bandingkan dengan pilihan lain dulu |
| Login | Modul sendiri di atas tabel `sesi_login`, atau pustaka yang memenuhi semua aturan AUTH | Kalau memakai pustaka, pastikan akun murid bisa dibuat tanpa email |
| Test | Vitest dan Playwright | – |

### 11.3 Struktur repositori

```text
src/
  app/(publik)/      halaman publik
  app/(portal)/      halaman setelah login, dikelompokkan per peran
  app/api/           API sesuai bagian 9
  fitur/             aturan bisnis per modul: auth, absensi, nilai, rapor, surat
  komponen/          komponen tampilan bersama
  tiga-dimensi/      kode animasi beranda, dimuat terpisah
prisma/              skema, migrasi, dan data contoh
aset-3d/             file Blender dan GLB mentah
public/3d/           sekolah.glb dan gambar diam
skrip/               cek-3d, pembuatan akun awal, dan backup
```

Hak akses, nilai akhir, dan jumlah hari tidak hadir masing-masing hanya dihitung oleh satu fungsi di `fitur/`. Halaman, API, PDF, dan ekspor memakai fungsi yang sama, supaya angkanya tidak pernah berbeda.

### 11.4 Server

Rancangan awal memakai satu server [ASUMSI 18]:

- Satu VPS di Jakarta dengan 4 vCPU, RAM 8 GB, dan SSD 100 GB. Isinya Caddy, tiga proses aplikasi, pemantau, dan PostgreSQL dengan Docker Compose.
- Object storage 350 GB di Indonesia. Ukuran ini cukup untuk file tugas dua tahun ajaran, yaitu sekitar 288 GB.
- Domain `sman1cikeusal.sch.id` yang sudah dimiliki sekolah. Situs baru dicoba dulu di `baru.sman1cikeusal.sch.id`. Saat peluncuran, hanya domain utama yang dipindahkan. Subdomain `ppid`, `piket`, `arsip`, dan `sppd` tetap di server lamanya.
- Situs lama disimpan sebagai arsip selama 90 hari setelah pindah, supaya bisa dikembalikan kalau ada masalah.

| Lingkungan | Dipakai untuk | Data |
|---|---|---|
| Lokal | Pengembangan | Data contoh |
| Staging | Uji sebelum rilis dan pelatihan staf | Data contoh |
| Produksi | Dipakai sekolah | Data asli |

Variabel lingkungan: `DATABASE_URL`, `APP_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `BACKUP_S3_*` dengan susunan yang sama, `BACKUP_KUNCI`, `SMTP_URL`, `EMAIL_PENGIRIM`, `EMAIL_PENANGGUNG_JAWAB`, dan `SEED_PASSWORD` (tidak dipakai di produksi).

### 11.5 Rilis dan pemantauan

- Setiap perubahan menjalankan pemeriksaan kode, test, `cek-3d`, dan build di CI.
- Perubahan yang digabung ke `main` langsung masuk staging. Rilis ke produksi disetujui manual.
- Backup diambil sebelum setiap migrasi database. Versi sebelumnya bisa dikembalikan dalam 10 menit.
- Yang dipantau: situs hidup atau mati setiap menit, error aplikasi, sisa ruang disk, dan keberhasilan backup. Peringatan dikirim ke email penanggung jawab.

---

## 12. Tahap pengerjaan

Setiap tahap menghasilkan sesuatu yang bisa dicoba di staging. Model 3D dikerjakan bersamaan mulai Tahap 1, jadi tidak menahan tahap lain. Dashboard setiap peran dibuat sederhana sejak Tahap 1, diisi bertahap, lalu dilengkapi di Tahap 7.

| Tahap | Isi | Selesai jika |
|---|---|---|
| 0. Persiapan | Jawaban pertanyaan terbuka 1–6, pemeriksaan denah dan foto gedung, akses ke situs lama, file Excel murid dan guru, formulir persetujuan orang tua/wali, penilaian dampak data pribadi | Data murid dan guru sudah disalin ke template impor, dan formulir persetujuan mulai dibagikan |
| 1. Fondasi | AUTH-01 sampai AUTH-07, AKN-01 sampai AKN-03, DAT-01 sampai DAT-04, PRV-01, PRV-02 | Keempat peran bisa login, impor 1.000 murid contoh selesai dalam 90 detik, dan test hak akses lulus |
| 2. Situs publik | KNT-01 sampai KNT-04, A3D-01, A3D-05 | Situs baru bisa menggantikan situs lama dengan gambar diam, tanpa menunggu model 3D |
| 3. Jadwal dan absensi | JDW-01, JDW-02, ABS-01 sampai ABS-04 | Guru mengisi absensi dari HP, dan rekapnya sama di semua halaman |
| 4. Nilai dan rapor | NIL-01 sampai NIL-05, RPR-01 sampai RPR-05, DAT-05 | Satu kelas contoh melewati alur 5.3 sampai rapor versi 2 terbit |
| 5. Materi dan tugas | TGS-01 sampai TGS-04 | Skor tugas masuk ke nilai akhir tanpa diketik ulang |
| 6. Surat dan ekspor | SRT-01 sampai SRT-04, DAT-06 | Surat terbit dengan QR yang bisa diperiksa, dan NISN di file ekspor tetap utuh |
| 7. Dashboard dan laporan | LAP-01 sampai LAP-03 | Angka di dashboard, layar rincian, dan PDF sama |
| 8. Animasi 3D | A3D-02, A3D-03, A3D-04, A3D-06 | Beranda mencapai 30 fps di HP acuan dan `cek-3d` lulus |
| 9. Uji coba dan peluncuran | PRV-03, PRV-04, uji beban, uji pemulihan backup, pelatihan, uji coba dengan dua kelas | Target bagian 10.3 terpenuhi, dan dua kelas memakai website selama dua minggu tanpa masalah yang menghentikan pekerjaan |

Waktu peluncuran yang paling pas adalah awal semester atau awal tahun ajaran, karena kelas dan jadwal memang disusun ulang saat itu. Awal tahun ajaran 2027/2028 jatuh sekitar Juli 2027. Lama pengerjaan belum bisa diperkirakan karena jumlah orang yang mengerjakan belum diketahui (pertanyaan terbuka 7).

---

## 13. Asumsi, risiko, dan pertanyaan terbuka

### 13.1 Asumsi

| No | Asumsi | Kalau salah, yang berubah |
|---|---|---|
| 1 | Jumlah murid, guru, dan kelas berasal dari sekolah. Yang diasumsikan: ke-28 kelas adalah kelas reguler, dan ada 6 staf | Jumlah wali kelas dan akun |
| 2 | Absensi dan nilai harian dicatat terpisah oleh setiap guru, lalu nilai akhirnya dimasukkan ke e-Rapor | Bagian 1.1 dan cara memindahkan data lama |
| 3 | Target ukuran keberhasilan di bagian 1.3 | Hanya angkanya |
| 4 | Satu akun hanya punya satu peran, dan kepala sekolah tidak mengajar | AUTH-01 dan matriks hak akses |
| 5 | Akun kepala sekolah dibuat lewat perintah di server. Ini pengecualian dari aturan bahwa staf membuat semua akun | AKN-01. Kalau staf boleh membuatnya, staf juga bisa menyetujui rapor sendiri |
| 6 | Murid yang lulus masih bisa login selama 90 hari | AKN-03 |
| 7 | Bobot nilai 30/30/20/20 dan batas tuntas 75 | Cukup diubah di pengaturan, tanpa mengubah kode |
| 8 | Tingkat XI dan XII memakai mata pelajaran pilihan, jadi dibutuhkan kelas pilihan | DAT-02 menjadi lebih sederhana kalau tidak dipakai |
| 9 | Wali kelas yang mencatat surat izin dan surat dokter | ABS-03 |
| 10 | Satu hari dihitung tidak hadir kalau murid absen di semua pertemuan hari itu | ABS-04 dan jumlah hari di rapor |
| 11 | Rapor resmi terbit dari website, dan nilai akhirnya tetap disalin ke e-Rapor | Kalau e-Rapor tidak diisi lagi, NIL-05 tidak diperlukan, tetapi sekolah kehilangan tambahan kuota SNBP 5% |
| 12 | Isi rapor mengikuti contoh rapor cetak tahun 2022/2023 dari sekolah, ditambah keputusan kenaikan di semester genap | RPR-02 dan susunan PDF |
| 13 | Staf boleh mencetak rapor yang sudah disetujui, tetapi tidak melihat skor per penilaian | RPR-04 dan matriks hak akses |
| 14 | Kode QR cukup sebagai bukti keaslian surat | SRT-03. Tanda tangan elektronik tersertifikasi butuh penyedia resmi |
| 15 | Denah perkiraan dari citra satelit, dan letak ruang kelas, perpustakaan, laboratorium, serta gerbang di setiap blok | Bagian 7.1 dan susunan model 3D |
| 16 | HP acuan adalah Android RAM 4 GB seperti Samsung Galaxy A14 | Batas segitiga dan tekstur di bagian 7 |
| 17 | Masa simpan data di bagian 10.2 | PRV-04 |
| 18 | Satu VPS mencukupi, dan anggaran untuk database terkelola belum ada | Bagian 11.4 |

### 13.2 Risiko

| Risiko | Dampak | Pencegahan |
|---|---|---|
| Akun staf dibobol | Data semua murid terbuka | Batas percobaan login, sesi pendek, log yang diawasi kepala sekolah, dan login dua langkah sebagai pekerjaan pertama setelah MVP |
| Animasi 3D terlalu berat di HP murid | Beranda ditinggalkan pengunjung | Batas ukuran di 7.7, mode ringan otomatis, dan uji di HP acuan sejak versi kotak-kotak |
| Model 3D terlambat jadi | Peluncuran tertunda | Situs publik diluncurkan dengan gambar diam di Tahap 2 |
| Nama objek 3D berubah tanpa pemberitahuan | Animasi atau titik info hilang | Pemeriksaan `cek-3d` di CI |
| Data Excel lama tidak rapi | Impor gagal di awal tahun ajaran | Template dibagikan di Tahap 0, dan setiap kesalahan ditunjukkan per baris |
| Nilai di website dan e-Rapor berbeda | Rapor resmi tidak cocok dengan data untuk SNBP | Nilai hanya diketik di website. e-Rapor diisi dari ekspor NIL-05 setelah rapor disetujui |
| Format rapor website tidak sesuai panduan kementerian | Rapor resmi harus dicetak ulang | Contoh PDF diperiksa kepala sekolah di Tahap 4 sebelum dipakai |
| Situs lama terputus saat pindah | Pengumuman dan tautan SPMB tidak bisa dibuka | Pengalihan alamat KNT-04, uji di alamat percobaan, dan arsip situs lama 90 hari |
| Persetujuan orang tua/wali belum terkumpul saat peluncuran | Banyak murid tidak bisa login | Formulir dibagikan sejak Tahap 0, dan dashboard staf menampilkan sisanya |
| Penjurusan SMA berubah. Usulan empat rumpun untuk tahun ajaran 2027/2028 belum ditetapkan per November 2026 | Susunan kelas XI berubah | Kelas pilihan bisa menampung kelompok apa pun tanpa mengubah kode |
| Server mati saat pembagian rapor | Murid tidak bisa mengunduh rapor | Uji beban di Tahap 9, dan staf mengunduh PDF rapor semua kelas sehari sebelumnya |

### 13.3 Pertanyaan terbuka

Pertanyaan 1 sampai 6 dijawab di Tahap 0.

| No | Pertanyaan | Yang menjawab | Jawaban sementara di PRD ini |
|---|---|---|---|
| 1 | Bisakah sekolah memberi contoh rapor terakhir dan template impor e-Rapor? Apakah e-Rapor tetap diisi supaya tambahan kuota SNBP 5% tidak hilang? | Kepala sekolah | Rapor resmi dari website, dan e-Rapor tetap diisi lewat ekspor |
| 2 | Apakah denah perkiraan di 7.1 benar? Blok mana yang berisi ruang kelas, perpustakaan, dan laboratorium, dan di mana gerbangnya? Bisakah sekolah memotret keempat area itu? | Staf | Denah dari citra satelit |
| 3 | Siapa yang memegang akses ke situs, server, dan domain sekarang? | Staf | Belum diketahui. Isi publik situs lama bisa disalin, tetapi memindahkan domain membutuhkan akses |
| 4 | Berapa nomor telepon resmi sekolah, dan bisakah logo dikirim dalam format vektor? | Staf | Nomor telepon dikosongkan. Situs lama tidak mencantumkannya, sedangkan Google Maps menampilkan (0254) 7075229 |
| 5 | Berapa bobot nilai dan batas tuntasnya? Apakah kelas XI dan XII memakai mata pelajaran pilihan? | Wakil kepala sekolah bidang kurikulum | 30/30/20/20, batas tuntas 75, dan memakai mata pelajaran pilihan |
| 6 | Apakah sekolah wajib menunjuk pejabat pelindungan data pribadi, membuat penilaian dampak, atau mendaftarkan sistem elektronik? | Kepala sekolah bersama ahli hukum | Penilaian dampak dibuat di Tahap 0, dan kepala sekolah menunjuk satu penanggung jawab data |
| 7 | Siapa yang mengerjakan, berapa orang, dan berapa anggaran server per bulan? | Kepala sekolah | Belum ada jadwal. Server memakai rancangan 11.4 |
| 8 | Seperti apa format nomor surat, dan apakah penerima biasa menerima surat dengan QR? | Staf | `001/SKA/XII/2026` dengan QR |

### 13.4 Rujukan

- [UU 27/2022 tentang Pelindungan Data Pribadi](https://jdih.komdigi.go.id/produk_hukum/view/id/832/t/undang-undang-nomor-27-tahun-2022), JDIH Komdigi
- PP 33/2026: [ulasan Katadata tentang data anak](https://katadata.co.id/finansial/makro/6a9979b7c5745/pp-pelindungan-data-pribadi-berlaku-januari-2027-ini-aturan-baru-data-anak), [ulasan Veritask](https://veritask.ai/id/artikel/pengaturan-teknis-pelindungan-data-pribadi-dan-kewajiban-pengendali-serta-prosesor-akhirnya-terbit-lewat-pp-33-2026), dan [tanggal berlaku di Meridian Hukum](https://meridianhukum.com/peraturan/pp-no-33-tahun-2026)
- [Permenkomdigi 9/2026](https://peraturan.bpk.go.id/Details/346040/permenkomdigi-no-9-tahun-2026), pelaksana PP 17/2025
- [PP 71/2019](https://jdih.kemenkeu.go.id/dok/pp-71-tahun-2019/view) dan [penjelasan Katadata tentang lokasi penyimpanan data](https://katadata.co.id/amp/berita/nasional/5e9a4c5729494/mastel-soroti-masalah-aturan-tak-batasi-data-disimpan-di-luar-negeri)
- [Surat pemberitahuan e-Rapor SMA untuk SNPMB 2026](https://files.snpmb.id/web2026/SE%20Dinas_3188_Pemberitahuan%20e_rapor%20untuk%20SNPMB%202026.pdf)
- Situs sekolah: [beranda](https://sman1cikeusal.sch.id/), [kontak](https://sman1cikeusal.sch.id/kontak.php), dan [PPID](https://ppid.sman1cikeusal.sch.id/)
- [Data sekolah di Kemendikdasmen](https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/20605228) dan [ringkasannya di Sekolahloka](https://sekolahloka.com/data/sman-1-cikeusal/)
- [Foto SMAN 1 Cikeusal di Google Maps](https://www.google.com/maps/search/?api=1&query=SMA+Negeri+1+Cikeusal) dan [citra satelit Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)
- [Cara mengolah nilai rapor](https://mamikos.com/info/cara-menghitung-nilai-raport-kurikulum-merdeka-pljr/?halaman=all), Mamikos, mengutip Panduan Pembelajaran dan Asesmen 2025
- [Usulan penjurusan empat rumpun SMA](https://news.republika.co.id/berita/tp5o0k487/penjurusan-sma-dimulai-kelas-xi-ada-empat-rumpun-program-studi-dan-bukan-lagi-ipaipsbahasa), Republika, November 2026
- [Manual Blender 5.3, bagian glTF 2.0](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)
- [Dokumentasi glTF Transform CLI](https://gltf-transform.dev/cli)
