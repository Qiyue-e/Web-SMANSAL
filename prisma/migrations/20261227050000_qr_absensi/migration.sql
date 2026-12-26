-- Absensi dengan QR. Kunci rahasianya hanya ada selama guru menampilkan QR.
ALTER TABLE "pertemuan" ADD COLUMN "qr_rahasia" TEXT, ADD COLUMN "qr_sampai" TIMESTAMPTZ;
