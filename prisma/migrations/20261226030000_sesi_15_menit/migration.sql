-- Pilihan "Tetap masuk" dihapus. Semua sesi lama ikut batas baru: 15 menit tanpa aktivitas, ditambah jeda laporan browser 2 menit.
UPDATE "sesi_login" SET "kedaluwarsa_at" = LEAST("kedaluwarsa_at", now() + interval '17 minutes');
ALTER TABLE "sesi_login" DROP COLUMN "tetap_masuk";
