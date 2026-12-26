import { captureException, flush, isInitialized } from "@sentry/nextjs";
import { db } from "./db";

let menitIni = 0, n = 0;
/** Mencatat error aplikasi untuk pemantau. Isi pesan error tidak disimpan karena bisa memuat data murid. */
export async function catatGalat(tempat: string, e: unknown) {
  const m = Math.floor(Date.now() / 60_000);
  if (m !== menitIni) { menitIni = m; n = 0; }
  if (++n > 60) return;
  const g = e as { name?: string; code?: unknown };
  if (isInitialized()) { captureException(e, { tags: { tempat: tempat.slice(0, 150) } }); await flush(2000).catch(() => false); }
  await db.kejadian.create({ data: { jenis: "galat", keterangan: `${tempat} ${g?.name ?? "Error"} ${typeof g?.code === "string" ? g.code : ""}`.trim().slice(0, 200) } }).catch(() => {});
}
