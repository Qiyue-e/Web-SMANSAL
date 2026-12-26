-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('murid', 'guru', 'staf', 'kepala_sekolah');

-- CreateEnum
CREATE TYPE "JenisKelamin" AS ENUM ('L', 'P');

-- CreateEnum
CREATE TYPE "StatusMurid" AS ENUM ('aktif', 'lulus', 'pindah', 'keluar');

-- CreateEnum
CREATE TYPE "JenisPermintaan" AS ENUM ('salinan', 'perbaikan', 'penarikan');

-- CreateEnum
CREATE TYPE "JenisSemester" AS ENUM ('ganjil', 'genap');

-- CreateEnum
CREATE TYPE "JenisKelas" AS ENUM ('reguler', 'pilihan');

-- CreateEnum
CREATE TYPE "StatusHadir" AS ENUM ('hadir', 'sakit', 'izin', 'alpa');

-- CreateEnum
CREATE TYPE "JenisIzin" AS ENUM ('sakit', 'izin');

-- CreateEnum
CREATE TYPE "Kategori" AS ENUM ('tugas', 'ulangan', 'tengah_semester', 'akhir_semester');

-- CreateEnum
CREATE TYPE "StatusRapor" AS ENUM ('draf', 'diajukan', 'dikembalikan', 'disetujui');

-- CreateEnum
CREATE TYPE "Keputusan" AS ENUM ('naik', 'tinggal', 'lulus');

-- CreateEnum
CREATE TYPE "StatusKoreksi" AS ENUM ('menunggu', 'disetujui', 'ditolak', 'selesai');

-- CreateEnum
CREATE TYPE "StatusSurat" AS ENUM ('diajukan', 'menunggu_persetujuan', 'dikembalikan', 'terbit', 'ditolak', 'dibatalkan');

-- CreateEnum
CREATE TYPE "StatusBerita" AS ENUM ('draf', 'terbit');

-- CreateEnum
CREATE TYPE "Sasaran" AS ENUM ('publik', 'semua', 'peran', 'kelas');

-- CreateTable
CREATE TABLE "pengguna" (
    "id" UUID NOT NULL,
    "peran" "Peran" NOT NULL,
    "nama" TEXT NOT NULL,
    "login_id" TEXT NOT NULL,
    "hash_sandi" TEXT NOT NULL,
    "wajib_ganti_sandi" BOOLEAN NOT NULL DEFAULT true,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "login_terakhir_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi_login" (
    "id" UUID NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "hash_token" TEXT NOT NULL,
    "tetap_masuk" BOOLEAN NOT NULL DEFAULT false,
    "aktif_terakhir_at" TIMESTAMPTZ NOT NULL,
    "kedaluwarsa_at" TIMESTAMPTZ NOT NULL,
    "ip" TEXT NOT NULL,
    "perangkat" TEXT NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesi_login_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_reset" (
    "id" UUID NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "hash_token" TEXT NOT NULL,
    "kedaluwarsa_at" TIMESTAMPTZ NOT NULL,
    "dipakai_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_reset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "percobaan_login" (
    "id" UUID NOT NULL,
    "login_id" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "berhasil" BOOLEAN NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "percobaan_login_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "murid" (
    "id" UUID NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "nis" TEXT NOT NULL,
    "nisn" TEXT,
    "jenis_kelamin" "JenisKelamin" NOT NULL,
    "tempat_lahir" TEXT,
    "tanggal_lahir" DATE NOT NULL,
    "alamat" TEXT,
    "nama_wali" TEXT NOT NULL,
    "telepon_wali" TEXT NOT NULL,
    "foto_file_id" UUID,
    "status" "StatusMurid" NOT NULL DEFAULT 'aktif',
    "tanggal_status" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "murid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persetujuan_wali" (
    "id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "file_id" UUID,
    "foto_publik" BOOLEAN NOT NULL DEFAULT false,
    "ditarik_at" TIMESTAMPTZ,
    "dicatat_oleh" UUID NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "persetujuan_wali_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pegawai" (
    "id" UUID NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "nip" TEXT,
    "nuptk" TEXT,
    "jenis_kelamin" "JenisKelamin",
    "telepon" TEXT,
    "jabatan" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permintaan_data" (
    "id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "pemohon" TEXT NOT NULL,
    "jenis" "JenisPermintaan" NOT NULL,
    "catatan" TEXT NOT NULL,
    "selesai_at" TIMESTAMPTZ,
    "ditangani_oleh" UUID NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permintaan_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tahun_ajaran" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "tahun_ajaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "semester" (
    "id" UUID NOT NULL,
    "tahun_ajaran_id" UUID NOT NULL,
    "jenis" "JenisSemester" NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE NOT NULL,
    "tanggal_rapor" DATE,
    "bobot_tugas" SMALLINT NOT NULL DEFAULT 30,
    "bobot_ulangan" SMALLINT NOT NULL DEFAULT 30,
    "bobot_tengah" SMALLINT NOT NULL DEFAULT 20,
    "bobot_akhir" SMALLINT NOT NULL DEFAULT 20,
    "aktif" BOOLEAN NOT NULL DEFAULT false,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "semester_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hari_libur" (
    "id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "keterangan" TEXT NOT NULL,

    CONSTRAINT "hari_libur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kelas" (
    "id" UUID NOT NULL,
    "tahun_ajaran_id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "tingkat" SMALLINT NOT NULL,
    "jenis" "JenisKelas" NOT NULL DEFAULT 'reguler',
    "wali_kelas_id" UUID,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "kelas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anggota_kelas" (
    "id" UUID NOT NULL,
    "kelas_id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "nomor_absen" SMALLINT NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE,

    CONSTRAINT "anggota_kelas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mata_pelajaran" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "batas_tuntas" SMALLINT NOT NULL DEFAULT 75,
    "urutan_rapor" SMALLINT NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "mata_pelajaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengajaran" (
    "id" UUID NOT NULL,
    "semester_id" UUID NOT NULL,
    "kelas_id" UUID NOT NULL,
    "mata_pelajaran_id" UUID NOT NULL,
    "guru_id" UUID NOT NULL,
    "selesai_at" TIMESTAMPTZ,

    CONSTRAINT "pengajaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jadwal" (
    "id" UUID NOT NULL,
    "pengajaran_id" UUID NOT NULL,
    "hari" SMALLINT NOT NULL,
    "jam_mulai" VARCHAR(5) NOT NULL,
    "jam_selesai" VARCHAR(5) NOT NULL,
    "ruang" TEXT NOT NULL,
    "berlaku_mulai" DATE NOT NULL,
    "berlaku_selesai" DATE,

    CONSTRAINT "jadwal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pertemuan" (
    "id" UUID NOT NULL,
    "jadwal_id" UUID NOT NULL,
    "pengajaran_id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" VARCHAR(5) NOT NULL,
    "jam_selesai" VARCHAR(5) NOT NULL,
    "terlaksana" BOOLEAN NOT NULL DEFAULT true,
    "diisi_oleh" UUID NOT NULL,
    "diisi_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pertemuan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "absensi" (
    "id" UUID NOT NULL,
    "pertemuan_id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "status" "StatusHadir" NOT NULL,
    "catatan" TEXT,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "absensi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "izin_murid" (
    "id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "jenis" "JenisIzin" NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE NOT NULL,
    "keterangan" TEXT NOT NULL,
    "file_id" UUID,
    "dicatat_oleh" UUID NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "izin_murid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penilaian" (
    "id" UUID NOT NULL,
    "pengajaran_id" UUID NOT NULL,
    "judul" TEXT NOT NULL,
    "kategori" "Kategori" NOT NULL,
    "tanggal" DATE NOT NULL,
    "dihitung" BOOLEAN NOT NULL DEFAULT true,
    "terbit_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penilaian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nilai" (
    "id" UUID NOT NULL,
    "penilaian_id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "skor" DECIMAL(5,2),
    "dikecualikan" BOOLEAN NOT NULL DEFAULT false,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "nilai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capaian" (
    "id" UUID NOT NULL,
    "pengajaran_id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "deskripsi" TEXT NOT NULL,

    CONSTRAINT "capaian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rapor" (
    "id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "semester_id" UUID NOT NULL,
    "kelas_id" UUID NOT NULL,
    "status" "StatusRapor" NOT NULL DEFAULT 'draf',
    "catatan_wali" TEXT,
    "kokurikuler" TEXT,
    "ekstrakurikuler" JSONB NOT NULL DEFAULT '[]',
    "keputusan" "Keputusan",
    "alasan_kembali" TEXT,
    "diajukan_at" TIMESTAMPTZ,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "rapor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rapor_versi" (
    "id" UUID NOT NULL,
    "rapor_id" UUID NOT NULL,
    "versi" SMALLINT NOT NULL,
    "isi" JSONB NOT NULL,
    "disetujui_oleh" UUID NOT NULL,
    "disetujui_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rapor_versi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "koreksi_rapor" (
    "id" UUID NOT NULL,
    "rapor_id" UUID NOT NULL,
    "pengajaran_id" UUID,
    "diajukan_oleh" UUID NOT NULL,
    "alasan" TEXT NOT NULL,
    "status" "StatusKoreksi" NOT NULL DEFAULT 'menunggu',
    "catatan_keputusan" TEXT,
    "diputuskan_oleh" UUID,
    "diputuskan_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "koreksi_rapor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file" (
    "id" UUID NOT NULL,
    "kunci" TEXT NOT NULL,
    "nama_asli" TEXT NOT NULL,
    "tipe" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "pengunggah_id" UUID,
    "tujuan" TEXT NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materi" (
    "id" UUID NOT NULL,
    "pengajaran_id" UUID NOT NULL,
    "judul" TEXT NOT NULL,
    "deskripsi" TEXT,
    "file_id" UUID,
    "tautan" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "materi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tugas" (
    "id" UUID NOT NULL,
    "pengajaran_id" UUID NOT NULL,
    "penilaian_id" UUID NOT NULL,
    "judul" TEXT NOT NULL,
    "instruksi" TEXT NOT NULL,
    "file_id" UUID,
    "batas_waktu" TIMESTAMPTZ NOT NULL,
    "terima_terlambat" BOOLEAN NOT NULL DEFAULT false,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tugas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengumpulan" (
    "id" UUID NOT NULL,
    "tugas_id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "dikumpulkan_at" TIMESTAMPTZ NOT NULL,
    "terlambat" BOOLEAN NOT NULL,
    "catatan" TEXT,
    "umpan_balik" TEXT,

    CONSTRAINT "pengumpulan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengumpulan_file" (
    "pengumpulan_id" UUID NOT NULL,
    "file_id" UUID NOT NULL,

    CONSTRAINT "pengumpulan_file_pkey" PRIMARY KEY ("pengumpulan_id","file_id")
);

-- CreateTable
CREATE TABLE "surat" (
    "id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL DEFAULT 'keterangan_aktif',
    "keperluan" TEXT NOT NULL,
    "status" "StatusSurat" NOT NULL DEFAULT 'diajukan',
    "alasan" TEXT,
    "tahun" SMALLINT,
    "urutan" INTEGER,
    "nomor" TEXT,
    "isi" JSONB,
    "kode_verifikasi" TEXT,
    "diproses_oleh" UUID,
    "disetujui_oleh" UUID,
    "terbit_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "surat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "berita" (
    "id" UUID NOT NULL,
    "judul" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ringkasan" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "gambar_file_id" UUID,
    "teks_alternatif" TEXT,
    "izin_foto" BOOLEAN NOT NULL DEFAULT false,
    "status" "StatusBerita" NOT NULL DEFAULT 'draf',
    "terbit_at" TIMESTAMPTZ,
    "penulis_id" UUID,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "berita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengumuman" (
    "id" UUID NOT NULL,
    "judul" TEXT NOT NULL,
    "slug" TEXT,
    "isi" TEXT NOT NULL,
    "sasaran" "Sasaran" NOT NULL,
    "peran" "Peran",
    "kelas_id" UUID,
    "mulai" DATE NOT NULL,
    "selesai" DATE NOT NULL,
    "pembuat_id" UUID,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengumuman_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "galeri" (
    "id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "keterangan" TEXT NOT NULL,
    "teks_alternatif" TEXT NOT NULL,
    "urutan" SMALLINT NOT NULL DEFAULT 0,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "galeri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "area_sekolah" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "foto_file_id" UUID,

    CONSTRAINT "area_sekolah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengaturan_sekolah" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nama" TEXT NOT NULL,
    "npsn" TEXT NOT NULL,
    "alamat" TEXT NOT NULL,
    "telepon" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "logo_file_id" UUID,
    "tautan_layanan" JSONB NOT NULL DEFAULT '[]',
    "zona_waktu" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "format_nomor_surat" TEXT NOT NULL DEFAULT '{urutan}/SKA/{bulan}/{tahun}',
    "jam_layanan" TEXT NOT NULL DEFAULT '',
    "sejarah" TEXT NOT NULL,
    "visi" TEXT NOT NULL,
    "misi" TEXT NOT NULL,

    CONSTRAINT "pengaturan_sekolah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "impor" (
    "id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'diperiksa',
    "jumlah_baris" INTEGER NOT NULL,
    "baris" JSONB NOT NULL,
    "kesalahan" JSONB NOT NULL,
    "pengunggah_id" UUID NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "impor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_perubahan" (
    "id" UUID NOT NULL,
    "pengguna_id" UUID,
    "nama_pengguna" TEXT,
    "aksi" TEXT NOT NULL,
    "tabel" TEXT NOT NULL,
    "baris_id" UUID,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "alasan" TEXT,
    "ip" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_perubahan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_login_id_key" ON "pengguna"("login_id");

-- CreateIndex
CREATE UNIQUE INDEX "sesi_login_hash_token_key" ON "sesi_login"("hash_token");

-- CreateIndex
CREATE INDEX "sesi_login_pengguna_id_idx" ON "sesi_login"("pengguna_id");

-- CreateIndex
CREATE UNIQUE INDEX "token_reset_hash_token_key" ON "token_reset"("hash_token");

-- CreateIndex
CREATE INDEX "percobaan_login_login_id_dibuat_at_idx" ON "percobaan_login"("login_id", "dibuat_at");

-- CreateIndex
CREATE INDEX "percobaan_login_ip_dibuat_at_idx" ON "percobaan_login"("ip", "dibuat_at");

-- CreateIndex
CREATE UNIQUE INDEX "murid_pengguna_id_key" ON "murid"("pengguna_id");

-- CreateIndex
CREATE UNIQUE INDEX "murid_nis_key" ON "murid"("nis");

-- CreateIndex
CREATE UNIQUE INDEX "murid_nisn_key" ON "murid"("nisn");

-- CreateIndex
CREATE INDEX "persetujuan_wali_murid_id_idx" ON "persetujuan_wali"("murid_id");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_pengguna_id_key" ON "pegawai"("pengguna_id");

-- CreateIndex
CREATE UNIQUE INDEX "tahun_ajaran_nama_key" ON "tahun_ajaran"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "semester_tahun_ajaran_id_jenis_key" ON "semester"("tahun_ajaran_id", "jenis");

-- CreateIndex
CREATE UNIQUE INDEX "hari_libur_tanggal_key" ON "hari_libur"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "kelas_tahun_ajaran_id_nama_key" ON "kelas"("tahun_ajaran_id", "nama");

-- CreateIndex
CREATE UNIQUE INDEX "kelas_tahun_ajaran_id_wali_kelas_id_key" ON "kelas"("tahun_ajaran_id", "wali_kelas_id");

-- CreateIndex
CREATE INDEX "anggota_kelas_murid_id_idx" ON "anggota_kelas"("murid_id");

-- CreateIndex
CREATE INDEX "anggota_kelas_kelas_id_idx" ON "anggota_kelas"("kelas_id");

-- CreateIndex
CREATE UNIQUE INDEX "mata_pelajaran_kode_key" ON "mata_pelajaran"("kode");

-- CreateIndex
CREATE INDEX "pengajaran_guru_id_idx" ON "pengajaran"("guru_id");

-- CreateIndex
CREATE UNIQUE INDEX "pengajaran_semester_id_kelas_id_mata_pelajaran_id_key" ON "pengajaran"("semester_id", "kelas_id", "mata_pelajaran_id");

-- CreateIndex
CREATE INDEX "jadwal_hari_idx" ON "jadwal"("hari");

-- CreateIndex
CREATE INDEX "pertemuan_tanggal_idx" ON "pertemuan"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "pertemuan_jadwal_id_tanggal_key" ON "pertemuan"("jadwal_id", "tanggal");

-- CreateIndex
CREATE INDEX "absensi_murid_id_idx" ON "absensi"("murid_id");

-- CreateIndex
CREATE UNIQUE INDEX "absensi_pertemuan_id_murid_id_key" ON "absensi"("pertemuan_id", "murid_id");

-- CreateIndex
CREATE INDEX "izin_murid_murid_id_idx" ON "izin_murid"("murid_id");

-- CreateIndex
CREATE INDEX "penilaian_pengajaran_id_idx" ON "penilaian"("pengajaran_id");

-- CreateIndex
CREATE INDEX "nilai_murid_id_idx" ON "nilai"("murid_id");

-- CreateIndex
CREATE UNIQUE INDEX "nilai_penilaian_id_murid_id_key" ON "nilai"("penilaian_id", "murid_id");

-- CreateIndex
CREATE UNIQUE INDEX "capaian_pengajaran_id_murid_id_key" ON "capaian"("pengajaran_id", "murid_id");

-- CreateIndex
CREATE UNIQUE INDEX "rapor_murid_id_semester_id_key" ON "rapor"("murid_id", "semester_id");

-- CreateIndex
CREATE UNIQUE INDEX "rapor_versi_rapor_id_versi_key" ON "rapor_versi"("rapor_id", "versi");

-- CreateIndex
CREATE UNIQUE INDEX "file_kunci_key" ON "file"("kunci");

-- CreateIndex
CREATE UNIQUE INDEX "tugas_penilaian_id_key" ON "tugas"("penilaian_id");

-- CreateIndex
CREATE UNIQUE INDEX "pengumpulan_tugas_id_murid_id_key" ON "pengumpulan"("tugas_id", "murid_id");

-- CreateIndex
CREATE UNIQUE INDEX "surat_nomor_key" ON "surat"("nomor");

-- CreateIndex
CREATE UNIQUE INDEX "surat_kode_verifikasi_key" ON "surat"("kode_verifikasi");

-- CreateIndex
CREATE UNIQUE INDEX "surat_tahun_urutan_key" ON "surat"("tahun", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "berita_slug_key" ON "berita"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "pengumuman_slug_key" ON "pengumuman"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "area_sekolah_kode_key" ON "area_sekolah"("kode");

-- CreateIndex
CREATE INDEX "log_perubahan_tabel_baris_id_idx" ON "log_perubahan"("tabel", "baris_id");

-- CreateIndex
CREATE INDEX "log_perubahan_dibuat_at_idx" ON "log_perubahan"("dibuat_at");

-- AddForeignKey
ALTER TABLE "sesi_login" ADD CONSTRAINT "sesi_login_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_reset" ADD CONSTRAINT "token_reset_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "murid" ADD CONSTRAINT "murid_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persetujuan_wali" ADD CONSTRAINT "persetujuan_wali_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_data" ADD CONSTRAINT "permintaan_data_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semester" ADD CONSTRAINT "semester_tahun_ajaran_id_fkey" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "tahun_ajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_tahun_ajaran_id_fkey" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "tahun_ajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_wali_kelas_id_fkey" FOREIGN KEY ("wali_kelas_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anggota_kelas" ADD CONSTRAINT "anggota_kelas_kelas_id_fkey" FOREIGN KEY ("kelas_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anggota_kelas" ADD CONSTRAINT "anggota_kelas_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajaran" ADD CONSTRAINT "pengajaran_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajaran" ADD CONSTRAINT "pengajaran_kelas_id_fkey" FOREIGN KEY ("kelas_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajaran" ADD CONSTRAINT "pengajaran_mata_pelajaran_id_fkey" FOREIGN KEY ("mata_pelajaran_id") REFERENCES "mata_pelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajaran" ADD CONSTRAINT "pengajaran_guru_id_fkey" FOREIGN KEY ("guru_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal" ADD CONSTRAINT "jadwal_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan" ADD CONSTRAINT "pertemuan_jadwal_id_fkey" FOREIGN KEY ("jadwal_id") REFERENCES "jadwal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan" ADD CONSTRAINT "pertemuan_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_pertemuan_id_fkey" FOREIGN KEY ("pertemuan_id") REFERENCES "pertemuan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "izin_murid" ADD CONSTRAINT "izin_murid_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian" ADD CONSTRAINT "penilaian_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nilai" ADD CONSTRAINT "nilai_penilaian_id_fkey" FOREIGN KEY ("penilaian_id") REFERENCES "penilaian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nilai" ADD CONSTRAINT "nilai_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capaian" ADD CONSTRAINT "capaian_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capaian" ADD CONSTRAINT "capaian_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rapor" ADD CONSTRAINT "rapor_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rapor" ADD CONSTRAINT "rapor_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rapor" ADD CONSTRAINT "rapor_kelas_id_fkey" FOREIGN KEY ("kelas_id") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rapor_versi" ADD CONSTRAINT "rapor_versi_rapor_id_fkey" FOREIGN KEY ("rapor_id") REFERENCES "rapor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "koreksi_rapor" ADD CONSTRAINT "koreksi_rapor_rapor_id_fkey" FOREIGN KEY ("rapor_id") REFERENCES "rapor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "koreksi_rapor" ADD CONSTRAINT "koreksi_rapor_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materi" ADD CONSTRAINT "materi_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tugas" ADD CONSTRAINT "tugas_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tugas" ADD CONSTRAINT "tugas_penilaian_id_fkey" FOREIGN KEY ("penilaian_id") REFERENCES "penilaian"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengumpulan" ADD CONSTRAINT "pengumpulan_tugas_id_fkey" FOREIGN KEY ("tugas_id") REFERENCES "tugas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengumpulan" ADD CONSTRAINT "pengumpulan_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengumpulan_file" ADD CONSTRAINT "pengumpulan_file_pengumpulan_id_fkey" FOREIGN KEY ("pengumpulan_id") REFERENCES "pengumpulan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengumpulan_file" ADD CONSTRAINT "pengumpulan_file_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surat" ADD CONSTRAINT "surat_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengumuman" ADD CONSTRAINT "pengumuman_kelas_id_fkey" FOREIGN KEY ("kelas_id") REFERENCES "kelas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Aturan yang dijaga langsung oleh database
CREATE UNIQUE INDEX satu_kepala_sekolah_aktif ON pengguna (peran) WHERE peran = 'kepala_sekolah' AND aktif;
CREATE UNIQUE INDEX satu_tahun_aktif ON tahun_ajaran (aktif) WHERE aktif;
CREATE UNIQUE INDEX satu_semester_aktif ON semester (aktif) WHERE aktif;
CREATE UNIQUE INDEX satu_koreksi_berjalan ON koreksi_rapor (rapor_id) WHERE status IN ('menunggu', 'disetujui');
CREATE UNIQUE INDEX satu_surat_berjalan ON surat (murid_id) WHERE status IN ('diajukan', 'menunggu_persetujuan', 'dikembalikan');
CREATE UNIQUE INDEX satu_keanggotaan_berjalan ON anggota_kelas (kelas_id, murid_id) WHERE selesai IS NULL;
ALTER TABLE semester ADD CONSTRAINT bobot_100 CHECK (bobot_tugas + bobot_ulangan + bobot_tengah + bobot_akhir = 100);
ALTER TABLE nilai ADD CONSTRAINT skor_sah CHECK (skor IS NULL OR (skor BETWEEN 0 AND 100 AND NOT dikecualikan));
ALTER TABLE murid ADD CONSTRAINT nisn_10_digit CHECK (nisn IS NULL OR nisn ~ '^[0-9]{10}$');
ALTER TABLE izin_murid ADD CONSTRAINT rentang_izin CHECK (selesai >= mulai);
ALTER TABLE materi ADD CONSTRAINT file_atau_tautan CHECK ((file_id IS NULL) <> (tautan IS NULL));
ALTER TABLE pengaturan_sekolah ADD CONSTRAINT satu_baris CHECK (id = 1);

-- Log perubahan dan versi rapor hanya bisa ditambah
CREATE FUNCTION tolak_perubahan() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Tabel % hanya bisa ditambah', TG_TABLE_NAME; END $$;
CREATE TRIGGER log_hanya_tambah BEFORE UPDATE OR DELETE ON log_perubahan FOR EACH ROW EXECUTE FUNCTION tolak_perubahan();
CREATE TRIGGER versi_hanya_tambah BEFORE UPDATE OR DELETE ON rapor_versi FOR EACH ROW EXECUTE FUNCTION tolak_perubahan();
