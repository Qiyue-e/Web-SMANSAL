import { z } from "zod";
import { Galat, takDitemukan } from "./inti/galat";
import { catat, db, rute, type Rute } from "./inti/rute";
import { hariIni, tgl } from "./inti/waktu";

const isi = z.object({ peringkat: z.string().trim().min(2, "Isi peringkat, misalnya Juara 1.").max(60), kegiatan: z.string().trim().min(3, "Isi nama lomba atau kegiatan.").max(150), tingkat: z.enum(["sekolah", "kecamatan", "kabupaten", "provinsi", "nasional", "internasional"], "Pilih tingkat."), tanggal: z.iso.date("Isi tanggal.").refine((t) => t <= hariIni(), "Tanggalnya tidak boleh di masa depan.") });
const SETUJU = { some: { ditarik_at: null } };
/** Prestasi terbaru. Nama murid hanya tampil selama persetujuan orang tua/wali berlaku. */
export async function daftarPrestasi(ambil: number) {
  const p = await db.prestasi.findMany({ where: { murid: { persetujuan: SETUJU } }, orderBy: [{ tanggal: "desc" }, { dibuat_at: "desc" }], take: ambil, include: { murid: { select: { nis: true, jenis_kelamin: true, status: true, pengguna: { select: { nama: true } }, keanggotaan: { where: { selesai: null, kelas: { jenis: "reguler" } }, select: { kelas: { select: { nama: true } } } } } } } });
  return p.map(({ murid: m, murid_id: _, dibuat_at: _d, ...x }) => ({ ...x, nama: m.pengguna.nama, nis: m.nis, sebutan: m.jenis_kelamin === "P" ? "Siswi" : "Siswa", kelas: m.keanggotaan[0]?.kelas.nama ?? (m.status === "lulus" ? "Alumni" : null) }));
}
export const rutePrestasi: Rute[] = [
  rute("GET /prestasi", { peran: ["staf"] }, async () => ({ data: await daftarPrestasi(500) })),
  rute("POST /prestasi", { peran: ["staf"], skema: isi.extend({ murid_id: z.uuid("Pilih murid.") }) }, async (k) => {
    const m = await db.murid.findUnique({ where: { id: k.isi.murid_id }, include: { persetujuan: { where: { ditarik_at: null }, take: 1 } } });
    if (!m) throw takDitemukan();
    if (!m.persetujuan.length) throw new Galat(409, "PERSETUJUAN_BELUM_ADA", "Catat persetujuan orang tua/wali murid ini dulu, karena namanya akan tampil ke murid lain.");
    const p = await db.prestasi.create({ data: { ...k.isi, tanggal: tgl(k.isi.tanggal) } });
    await catat(db, k, { aksi: "tambah", tabel: "prestasi", baris_id: p.id, sesudah: p });
    return p;
  }),
  rute("PATCH /prestasi/{id}", { peran: ["staf"], skema: isi }, async (k) => {
    const lama = await db.prestasi.findUnique({ where: { id: k.param.id } });
    if (!lama) throw takDitemukan();
    const p = await db.prestasi.update({ where: { id: lama.id }, data: { ...k.isi, tanggal: tgl(k.isi.tanggal) } });
    await catat(db, k, { aksi: "ubah", tabel: "prestasi", baris_id: p.id, sebelum: lama, sesudah: p });
    return p;
  }),
  rute("DELETE /prestasi/{id}", { peran: ["staf"] }, async (k) => {
    const lama = await db.prestasi.findUnique({ where: { id: k.param.id } });
    if (!lama) throw takDitemukan();
    await db.prestasi.delete({ where: { id: lama.id } });
    await catat(db, k, { aksi: "hapus", tabel: "prestasi", baris_id: lama.id, sebelum: lama });
  }),
];
