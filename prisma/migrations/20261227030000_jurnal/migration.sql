-- RPS per pelajaran, topik pertemuan, dan validasi pertemuan oleh murid.
CREATE TABLE "rps_materi" ("id" UUID NOT NULL, "pengajaran_id" UUID NOT NULL, "urutan" SMALLINT NOT NULL, "cp" TEXT NOT NULL, "materi" TEXT NOT NULL, "metode" TEXT NOT NULL, "alokasi" TEXT NOT NULL, CONSTRAINT "rps_materi_pkey" PRIMARY KEY ("id"));
CREATE TABLE "rps_evaluasi" ("id" UUID NOT NULL, "pengajaran_id" UUID NOT NULL, "urutan" SMALLINT NOT NULL, "aspek" TEXT NOT NULL, "rencana" TEXT NOT NULL, CONSTRAINT "rps_evaluasi_pkey" PRIMARY KEY ("id"));
CREATE TABLE "rps_referensi" ("id" UUID NOT NULL, "pengajaran_id" UUID NOT NULL, "urutan" SMALLINT NOT NULL, "referensi" TEXT NOT NULL, CONSTRAINT "rps_referensi_pkey" PRIMARY KEY ("id"));
CREATE INDEX "rps_materi_pengajaran_id_idx" ON "rps_materi"("pengajaran_id");
CREATE INDEX "rps_evaluasi_pengajaran_id_idx" ON "rps_evaluasi"("pengajaran_id");
CREATE INDEX "rps_referensi_pengajaran_id_idx" ON "rps_referensi"("pengajaran_id");
ALTER TABLE "rps_materi" ADD CONSTRAINT "rps_materi_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rps_evaluasi" ADD CONSTRAINT "rps_evaluasi_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rps_referensi" ADD CONSTRAINT "rps_referensi_pengajaran_id_fkey" FOREIGN KEY ("pengajaran_id") REFERENCES "pengajaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- "lengkap" salah selama guru baru mengabsen sebagian murid. Pertemuan yang sudah ada diisi sekaligus, jadi lengkap.
ALTER TABLE "pertemuan" ADD COLUMN "lengkap" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "topik" TEXT, ADD COLUMN "rps_materi_id" UUID, ADD COLUMN "divalidasi_oleh" UUID, ADD COLUMN "divalidasi_at" TIMESTAMPTZ;
ALTER TABLE "pertemuan" ADD CONSTRAINT "pertemuan_rps_materi_id_fkey" FOREIGN KEY ("rps_materi_id") REFERENCES "rps_materi"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "pertemuan" ADD CONSTRAINT "pertemuan_divalidasi_oleh_fkey" FOREIGN KEY ("divalidasi_oleh") REFERENCES "murid"("id") ON DELETE SET NULL ON UPDATE CASCADE;
