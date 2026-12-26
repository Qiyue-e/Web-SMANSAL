-- Jam sekolah bisa diubah staf. Setiap baris berlaku mulai tanggalnya sampai baris berikutnya, jadi jadwal lama tidak berubah.
CREATE TABLE "jam_sekolah" (
    "id" UUID NOT NULL,
    "berlaku_mulai" DATE NOT NULL,
    "jam" JSONB NOT NULL,
    "dibuat_oleh" UUID,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "jam_sekolah_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "jam_sekolah_berlaku_mulai_key" ON "jam_sekolah"("berlaku_mulai");
INSERT INTO "jam_sekolah" ("id", "berlaku_mulai", "jam") VALUES (gen_random_uuid(), '2000-01-01', '{"biasa": [["07:30", "09:30"], ["10:00", "12:00"], ["13:00", "15:00"]], "jumat": [["07:30", "10:00"], ["10:30", "11:45"]]}');
