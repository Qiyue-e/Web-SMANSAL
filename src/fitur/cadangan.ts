import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { db } from "./inti/db";
import type { Penyimpanan } from "./inti/penyimpanan";
import { hariIni, tambahHari } from "./inti/waktu";

/** Backup terenkripsi (PRD 10.5). Isi tujuan: db/{tanggal}.dump.enc, file/{kunci}.enc, dan penanda dihapus/{tanggal}_{kunci}. */
export const SIMPAN_HARI = 30;
export function sandiBackup(rahasia = process.env.BACKUP_KUNCI ?? "") {
  if (rahasia.length < 32) throw new Error("BACKUP_KUNCI minimal 32 karakter acak. Buat dengan: openssl rand -hex 32");
  const kunci = scryptSync(rahasia, "backup-website-sekolah", 32);
  return {
    // Nama ikut dikunci, jadi satu file tidak bisa ditukar dengan file lain di tempat backup.
    tutup(nama: string, isi: Uint8Array) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", kunci, iv).setAAD(Buffer.from(nama)); return Buffer.concat([iv, c.update(isi), c.final(), c.getAuthTag()]); },
    buka(nama: string, b: Buffer) { const d = createDecipheriv("aes-256-gcm", kunci, b.subarray(0, 12)).setAAD(Buffer.from(nama)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); },
  };
}
type Sandi = ReturnType<typeof sandiBackup>;
async function berempat<T>(daftar: T[], kerja: (x: T) => Promise<void>) { const antre = [...daftar]; await Promise.all(Array.from({ length: 4 }, async () => { for (let x = antre.shift(); x !== undefined; x = antre.shift()) await kerja(x); })); }
const namaDb = (t: string) => `db/${t}.dump.enc`;

export async function backup(dump: Buffer, asal: Penyimpanan, tujuan: Penyimpanan, sandi: Sandi, kini = hariIni()) {
  if (dump.subarray(0, 5).toString() !== "PGDMP") throw new Error("Isian backup bukan hasil pg_dump -Fc");
  await tujuan.simpan(namaDb(kini), sandi.tutup(namaDb(kini), dump));
  const kembali = await tujuan.ambil(namaDb(kini));
  if (!kembali || !sandi.buka(namaDb(kini), kembali).equals(dump)) throw new Error("Backup database tidak bisa dibaca ulang");

  const ada = new Set((await tujuan.daftar("file/")).map((x) => x.slice(5, -4))), dipakai = new Set((await db.file.findMany({ select: { kunci: true } })).map((x) => x.kunci)), hilang: string[] = [];
  let baru = 0, dihapus = 0;
  await berempat([...dipakai].filter((x) => !ada.has(x)), async (x) => {
    const isi = await asal.ambil(x);
    // Bisa saja file dihapus pengguna di tengah backup. Itu bukan kehilangan data.
    if (!isi) { if (await db.file.count({ where: { kunci: x } })) hilang.push(x); return; }
    await tujuan.simpan(`file/${x}.enc`, sandi.tutup(`file/${x}.enc`, isi)); baru++;
  });

  // File yang sudah dihapus dari website ditandai dulu, lalu ikut hilang dari backup setelah 30 hari (PRV-04).
  const batas = tambahHari(kini, -SIMPAN_HARI), tanda = new Map((await tujuan.daftar("dihapus/")).map((x) => [x.slice(19), x]));
  for (const x of ada) if (!dipakai.has(x) && !tanda.has(x)) await tujuan.simpan(`dihapus/${kini}_${x}`, new Uint8Array());
  for (const [x, t] of tanda) {
    if (dipakai.has(x)) await tujuan.hapus(t);
    else if (t.slice(8, 18) < batas) { await tujuan.hapus(`file/${x}.enc`); await tujuan.hapus(t); dihapus++; }
  }
  for (const t of await tujuan.daftar("db/")) if (t.slice(3, 13) < batas) await tujuan.hapus(t);
  if (hilang.length) throw new Error(`${hilang.length} file tercatat di database tetapi isinya tidak ada, misalnya ${hilang[0]}`);
  const h = { tanggal: kini, ukuran_db: dump.length, file_baru: baru, file_dihapus: dihapus };
  await db.kejadian.create({ data: { jenis: "backup", keterangan: JSON.stringify(h) } });
  return h;
}
export async function ambilDump(tujuan: Penyimpanan, sandi: Sandi, tanggal: string) {
  const b = await tujuan.ambil(namaDb(tanggal));
  if (!b) throw new Error(`Backup ${tanggal} tidak ada. Yang ada: ${(await tujuan.daftar("db/")).map((x) => x.slice(3, 13)).sort().join(", ") || "tidak ada"}`);
  return sandi.buka(namaDb(tanggal), b);
}
/** Mengembalikan file yang tercatat di database tetapi isinya tidak ada di penyimpanan utama. */
export async function pulihkanFile(tujuan: Penyimpanan, asal: Penyimpanan, sandi: Sandi) {
  const ada = new Set(await asal.daftar()), kurang = (await db.file.findMany({ select: { kunci: true, tipe: true } })).filter((x) => !ada.has(x.kunci)), gagal: string[] = [];
  await berempat(kurang, async (x) => { const n = `file/${x.kunci}.enc`, b = await tujuan.ambil(n); if (b) await asal.simpan(x.kunci, sandi.buka(n, b), x.tipe); else gagal.push(x.kunci); });
  return { dikembalikan: kurang.length - gagal.length, tidak_ada_di_backup: gagal };
}
