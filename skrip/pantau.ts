/** Memeriksa server setiap menit dan mengirim peringatan ke EMAIL_PENANGGUNG_JAWAB. Jalankan terus-menerus: npm run pantau */
import { statfs } from "node:fs/promises";
import { db } from "../src/fitur/inti/db";
import { kirimEmail } from "../src/fitur/inti/email";
import { AWAL, periksa, type Peringatan } from "../src/fitur/pantau";

const kepada = process.env.EMAIL_PENANGGUNG_JAWAB, alamat = `${process.env.APP_URL}/api/sehat`, jeda = Number(process.env.PANTAU_JEDA_DETIK || 60) * 1000;
if (!kepada) throw new Error("EMAIL_PENANGGUNG_JAWAB belum diisi");
let k = AWAL, sejak = new Date(), antre: Peringatan[] = [], bersih = 0;
console.log(`Memantau ${alamat}`);
for (;;) {
  const mulai = Date.now(), hidup = await fetch(alamat, { signal: AbortSignal.timeout(10_000), redirect: "error" }).then((r) => r.ok, () => false);
  let galat: string[] | null = null, backup_terakhir: Date | null | undefined;
  try {
    const x = await db.kejadian.findMany({ where: { jenis: "galat", dibuat_at: { gt: sejak } }, orderBy: { dibuat_at: "asc" }, take: 1000 });
    galat = x.map((y) => y.keterangan); sejak = x.at(-1)?.dibuat_at ?? sejak;
    backup_terakhir = (await db.kejadian.findFirst({ where: { jenis: "backup" }, orderBy: { dibuat_at: "desc" } }))?.dibuat_at ?? null;
    if (mulai - bersih > 86400_000) { await db.kejadian.deleteMany({ where: { dibuat_at: { lt: new Date(mulai - 90 * 86400_000) } } }); bersih = mulai; }
  } catch (e) { console.error("Database tidak bisa dibaca:", (e as Error).name); }
  const d = await statfs("/"), h = periksa(k, { hidup, galat, sisa_disk: d.bavail / d.blocks, backup_terakhir });
  k = h.keadaan; antre.push(...h.kirim);
  // Email yang gagal dikirim dicoba lagi di putaran berikutnya.
  const sisa: Peringatan[] = [];
  for (const p of antre) await kirimEmail(kepada, p.judul, p.isi).then(() => console.log(new Date().toISOString(), p.judul), (e) => { sisa.push(p); console.error("Email gagal dikirim:", (e as Error).message); });
  antre = sisa.slice(-20);
  await new Promise((r) => setTimeout(r, Math.max(1000, jeda - (Date.now() - mulai))));
}
