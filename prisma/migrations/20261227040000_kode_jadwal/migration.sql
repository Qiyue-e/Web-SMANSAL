-- Nomor urut tetap untuk kode jadwal, misalnya 2610000123 (tahun 26, semester 1, nomor 123).
ALTER TABLE "pengajaran" ADD COLUMN "nomor" SERIAL NOT NULL;
CREATE UNIQUE INDEX "pengajaran_nomor_key" ON "pengajaran"("nomor");
