import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Peran } from "@/generated/prisma/enums";
import { TUJUAN } from "./auth";
import { kelasDiwalikan } from "./hak";
import { db } from "./inti/db";
import { bacaSesi, NAMA_COOKIE } from "./inti/sesi";

export const penggunaSekarang = async () => bacaSesi((await cookies()).get(NAMA_COOKIE)?.value);
/** Dipakai layout portal: pastikan sudah login, sudah ganti sandi awal, dan perannya benar. */
export async function jaga(peran?: Peran) {
  const p = await penggunaSekarang(), jalur = (await headers()).get("x-jalur") ?? "";
  if (!p) redirect(`/login${jalur ? `?lanjut=${encodeURIComponent(jalur)}` : ""}`);
  if (p.wajib_ganti_sandi && jalur !== "/ganti-kata-sandi") redirect("/ganti-kata-sandi");
  if (peran && p.peran !== peran) redirect(TUJUAN[p.peran]);
  // Murid hanya melihat semester dari tahun ajaran yang diikutinya, ditambah semester yang sedang berjalan.
  const milik = p.murid_id ? { OR: [{ aktif: true }, { tahun_ajaran: { kelas: { some: { anggota: { some: { murid_id: p.murid_id } } } } } }] } : {};
  const [wali, s, kue] = await Promise.all([kelasDiwalikan(p), db.semester.findMany({ where: milik, orderBy: { mulai: "desc" }, include: { tahun_ajaran: { select: { nama: true } } } }), cookies()]);
  const daftar = s.map((x) => ({ id: x.id, kode: `${x.tahun_ajaran.nama.slice(0, 4)}${x.jenis === "ganjil" ? 1 : 2}`, nama: `${x.tahun_ajaran.nama} ${x.jenis === "ganjil" ? "Ganjil" : "Genap"}`, aktif: x.aktif, tahun_ajaran_id: x.tahun_ajaran_id })), pilihan = kue.get("semester")?.value;
  return { p, wali, semester: { daftar, pilihan: daftar.find((x) => x.id === pilihan)?.id ?? null } };
}
