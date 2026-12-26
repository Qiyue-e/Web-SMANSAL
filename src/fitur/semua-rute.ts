import { ruteAkademik } from "./akademik";
import { ruteAuth } from "./auth";
import { Galat } from "./inti/galat";
import { db, rute, type Rute } from "./inti/rute";
import { ruteJadwal } from "./jadwal";
import { ruteJam } from "./jam";
import { ruteLaporan } from "./laporan";
import { ruteMasaSimpan } from "./masa-simpan";
import { ruteNilai } from "./nilai";
import { ruteOrang } from "./orang";
import { rutePelajaran } from "./pelajaran";
import { rutePrestasi } from "./prestasi";
import { ruteQr } from "./qr-absensi";
import { ruteRapor } from "./rapor";
import { ruteSitus } from "./situs";
import { ruteSurat } from "./surat";
import { ruteTugas } from "./tugas";

/** Dipakai pemantau: website dan database hidup. */
const sehat = rute("GET /sehat", { peran: "publik" }, async () => { await db.$queryRaw`SELECT 1`.catch(() => { throw new Galat(503, "TIDAK_SEHAT", "Database tidak menjawab."); }); return { sehat: true }; });
export const semuaRute: Rute[] = [sehat, ...ruteAuth, ...ruteOrang, ...ruteAkademik, ...ruteJadwal, ...ruteJam, ...rutePelajaran, ...ruteQr, ...ruteNilai, ...ruteRapor, ...ruteTugas, ...ruteSurat, ...ruteSitus, ...rutePrestasi, ...ruteLaporan, ...ruteMasaSimpan];
