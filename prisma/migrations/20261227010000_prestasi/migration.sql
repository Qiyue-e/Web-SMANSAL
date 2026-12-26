-- Prestasi murid, tampil di beranda murid.
CREATE TYPE "TingkatPrestasi" AS ENUM ('sekolah', 'kecamatan', 'kabupaten', 'provinsi', 'nasional', 'internasional');
CREATE TABLE "prestasi" (
    "id" UUID NOT NULL,
    "murid_id" UUID NOT NULL,
    "peringkat" TEXT NOT NULL,
    "kegiatan" TEXT NOT NULL,
    "tingkat" "TingkatPrestasi" NOT NULL,
    "tanggal" DATE NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prestasi_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "prestasi_tanggal_idx" ON "prestasi"("tanggal");
ALTER TABLE "prestasi" ADD CONSTRAINT "prestasi_murid_id_fkey" FOREIGN KEY ("murid_id") REFERENCES "murid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
