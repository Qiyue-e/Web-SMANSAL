-- Kelas reguler tingkat X sampai XII terbagi menjadi IPA dan IPS. Kelas pilihan dan kelas lama boleh kosong.
CREATE TYPE "Jurusan" AS ENUM ('IPA', 'IPS');
ALTER TABLE "kelas" ADD COLUMN "jurusan" "Jurusan";
