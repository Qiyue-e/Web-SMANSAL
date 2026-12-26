-- Log tetap hanya bisa ditambah. Yang boleh dihapus hanya baris yang sudah melewati masa simpan 5 tahun (PRV-04).
CREATE FUNCTION jaga_log() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.dibuat_at < now() - interval '5 years' THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Tabel % hanya bisa ditambah', TG_TABLE_NAME;
END $$;
DROP TRIGGER log_hanya_tambah ON log_perubahan;
CREATE TRIGGER log_hanya_tambah BEFORE UPDATE OR DELETE ON log_perubahan FOR EACH ROW EXECUTE FUNCTION jaga_log();

-- Error aplikasi dan hasil backup, dibaca pemantau server (PRD 11.5).
CREATE TABLE "kejadian" (
    "id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kejadian_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "kejadian_jenis_dibuat_at_idx" ON "kejadian"("jenis", "dibuat_at");
