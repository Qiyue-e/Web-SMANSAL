import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import type { Peran } from "@/generated/prisma/enums";
import { db } from "./db";

export const NAMA_COOKIE = "sesi";
const MENIT = 60_000;
/** Browser mengeluarkan pengguna tepat setelah 15 menit diam. Server memberi jeda 2 menit karena browser melapor paling sering semenit sekali. */
export const BATAS_DIAM = 17 * MENIT;
export type Pengguna = { id: string; peran: Peran; nama: string; login_id: string; wajib_ganti_sandi: boolean; sesi_id: string; murid_id: string | null; pegawai_id: string | null };

export const sidik = (token: string) => createHash("sha256").update(token).digest("hex");
export const tokenAcak = () => randomBytes(32).toString("base64url");
export const hashSandi = (s: string) => hash(s, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
export const cocokSandi = (h: string, s: string) => verify(h, s).catch(() => false);

const HURUF = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"; // tanpa 0/O dan 1/l/I
export function sandiAwal() {
  let s = "";
  while (s.length < 10) for (const b of randomBytes(16)) if (b < HURUF.length * 4 && s.length < 10) s += HURUF[b % HURUF.length];
  return s;
}

/** Waktu berakhir sesi sesuai AUTH-06. */
export function batasSesi(peran: Peran, dibuat: Date, kini: Date) {
  const diam = kini.getTime() + BATAS_DIAM;
  return new Date(peran === "staf" || peran === "kepala_sekolah" ? Math.min(diam, dibuat.getTime() + 12 * 60 * MENIT) : diam);
}

export async function buatSesi(pengguna: { id: string; peran: Peran }, ip: string, perangkat: string) {
  const token = tokenAcak(), kini = new Date();
  await db.sesi_login.create({ data: { pengguna_id: pengguna.id, hash_token: sidik(token), ip, perangkat: perangkat.slice(0, 200), aktif_terakhir_at: kini, kedaluwarsa_at: batasSesi(pengguna.peran, kini, kini) } });
  return token;
}

export async function bacaSesi(token: string | undefined): Promise<Pengguna | null> {
  if (!token) return null;
  // Dipanggil di setiap permintaan, jadi semuanya diambil dalam satu query.
  const [s] = await db.$queryRaw<(Pengguna & { aktif: boolean; dibuat_at: Date; aktif_terakhir_at: Date; kedaluwarsa_at: Date })[]>`
    SELECT p.id, p.peran::text AS peran, p.nama, p.login_id, p.wajib_ganti_sandi, p.aktif, s.id AS sesi_id, m.id AS murid_id, g.id AS pegawai_id, s.dibuat_at, s.aktif_terakhir_at, s.kedaluwarsa_at
    FROM sesi_login s JOIN pengguna p ON p.id = s.pengguna_id LEFT JOIN murid m ON m.pengguna_id = p.id LEFT JOIN pegawai g ON g.pengguna_id = p.id
    WHERE s.hash_token = ${sidik(token)}`;
  const kini = new Date();
  if (!s || s.kedaluwarsa_at <= kini || !s.aktif) return null;
  if (kini.getTime() - s.aktif_terakhir_at.getTime() > MENIT)
    await db.sesi_login.updateMany({ where: { id: s.sesi_id }, data: { aktif_terakhir_at: kini, kedaluwarsa_at: batasSesi(s.peran, s.dibuat_at, kini) } });
  return { id: s.id, peran: s.peran, nama: s.nama, login_id: s.login_id, wajib_ganti_sandi: s.wajib_ganti_sandi, sesi_id: s.sesi_id, murid_id: s.murid_id, pegawai_id: s.pegawai_id };
}
