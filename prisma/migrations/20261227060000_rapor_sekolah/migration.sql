-- Susunan rapor mengikuti rapor cetak sekolah: sikap, pengetahuan dan praktik berpredikat, serta kelompok mata pelajaran.
ALTER TYPE "Kategori" ADD VALUE 'praktik';
CREATE TYPE "Kelompok" AS ENUM ('A', 'B', 'C');
CREATE TYPE "Predikat" AS ENUM ('A', 'B', 'C', 'D');
ALTER TABLE "mata_pelajaran" ADD COLUMN "kelompok" "Kelompok" NOT NULL DEFAULT 'A', ADD COLUMN "nama_rapor" TEXT;
UPDATE "mata_pelajaran" SET "kelompok" = 'B' WHERE "kode" IN ('SBD', 'PJOK', 'PKWU');
UPDATE "mata_pelajaran" SET "kelompok" = 'C' WHERE "kode" IN ('MTP', 'BIO', 'FIS', 'KIM', 'GEO', 'SEP', 'SOS', 'EKO', 'INL', 'ARB');
UPDATE "mata_pelajaran" SET "nama_rapor" = 'Matematika' WHERE "kode" IN ('MTK', 'MTP');
UPDATE "mata_pelajaran" SET "nama_rapor" = 'Lintas Minat 1 (Bahasa Inggris)' WHERE "kode" = 'INL';
UPDATE "mata_pelajaran" SET "nama_rapor" = 'Lintas Minat 2 (Bahasa Arab)' WHERE "kode" = 'ARB';
ALTER TABLE "rapor" ADD COLUMN "spiritual_predikat" "Predikat", ADD COLUMN "spiritual_deskripsi" TEXT, ADD COLUMN "sosial_predikat" "Predikat", ADD COLUMN "sosial_deskripsi" TEXT;
