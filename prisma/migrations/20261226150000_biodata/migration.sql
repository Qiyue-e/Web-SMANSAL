-- Biodata: NIK, agama, dan nomor HP murid. Nomor HP pegawai memakai kolom "telepon" yang sudah ada.
ALTER TABLE "murid" ADD COLUMN "nik" TEXT, ADD COLUMN "agama" TEXT, ADD COLUMN "no_hp" TEXT;
CREATE UNIQUE INDEX "murid_nik_key" ON "murid"("nik");
ALTER TABLE "pegawai" ADD COLUMN "nik" TEXT, ADD COLUMN "agama" TEXT;
