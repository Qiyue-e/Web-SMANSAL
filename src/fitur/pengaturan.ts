import { db } from "./inti/db";
export type Tautan = { nama: string; url: string; untuk: "publik" | "pegawai" };
export async function pengaturan() {
  const p = await db.pengaturan_sekolah.findUnique({ where: { id: 1 } });
  if (!p) throw new Error("Pengaturan sekolah belum diisi. Jalankan npm run seed atau npm run buat-akun-awal.");
  return { ...p, tautan_layanan: p.tautan_layanan as Tautan[] };
}
