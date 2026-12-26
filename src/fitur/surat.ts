import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { z } from "zod";
import { Galat, statusTakSesuai, takDitemukan } from "./inti/galat";
import { catat, db, halaman, rute, type Ktx, type Rute } from "./inti/rute";
import { hariIni, tanggalPanjang } from "./inti/waktu";
import { unduh } from "./inti/xlsx";
import { kelasRegulerAktif } from "./orang";
import { pdfSurat, TIPE_PDF, type IsiSurat } from "./pdf";
import { pengaturan } from "./pengaturan";
import { kepalaSekolah } from "./rapor-isi";

const keperluan = z.string().trim().min(10, "Jelaskan keperluannya, minimal 10 karakter.").max(200, "Paling panjang 200 karakter.");
const alasan = z.object({ alasan: z.string().trim().min(5, "Isi alasan.").max(500) });
const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const SURAT = { murid: { select: { id: true, nis: true, status: true, pengguna: { select: { nama: true } } } } } as const;
async function ambil(k: Ktx) {
  const s = await db.surat.findFirst({ where: { id: k.param.id, ...(k.p.murid_id ? { murid_id: k.p.murid_id } : {}) }, include: SURAT });
  if (!s) throw takDitemukan();
  return s;
}
/** Pindah status hanya kalau status sekarang masih cocok, supaya dua orang tidak memprosesnya bersamaan. */
async function pindah(k: Ktx, dari: ("diajukan" | "menunggu_persetujuan" | "dikembalikan")[], data: object, aksi: string, mengapa?: string) {
  const s = await ambil(k);
  if (!(await db.surat.updateMany({ where: { id: s.id, status: { in: dari } }, data })).count) throw statusTakSesuai("Status pengajuan ini sudah berubah. Muat ulang halaman.");
  await catat(db, k, { aksi, tabel: "surat", baris_id: s.id, alasan: mengapa });
  return ambil(k);
}

export const ruteSurat: Rute[] = [
  rute("GET /surat", { peran: ["murid", "staf", "kepala_sekolah"] }, async (k) => {
    const where = { ...(k.p.murid_id ? { murid_id: k.p.murid_id } : {}), ...(k.q.status ? { status: { in: k.q.status.split(",") as "diajukan"[] } } : {}) };
    const [total, data] = await Promise.all([db.surat.count({ where }), db.surat.findMany({ where, include: SURAT, orderBy: { dibuat_at: k.p.murid_id ? "desc" : "asc" }, ...halaman(k.q) })]);
    return { total, data: data.map(({ isi: _, ...s }) => ({ ...s, lewat_waktu: (s.status === "diajukan" || s.status === "dikembalikan") && Date.now() - s.dibuat_at.getTime() > 86400_000 })) };
  }),
  rute("GET /surat/{id}", { peran: ["murid", "staf", "kepala_sekolah"] }, async (k) => { const s = await ambil(k); return { ...s, kelas: (await kelasRegulerAktif(db, s.murid_id))?.kelas.nama ?? null }; }),
  rute("POST /surat", { peran: ["murid"], skema: z.object({ keperluan }) }, async (k) => {
    if (await db.surat.count({ where: { murid_id: k.p.murid_id!, status: { in: ["diajukan", "menunggu_persetujuan", "dikembalikan"] } } })) throw new Galat(409, "PENGAJUAN_MASIH_BERJALAN", "Pengajuan sebelumnya belum selesai.");
    const s = await db.surat.create({ data: { murid_id: k.p.murid_id!, keperluan: k.isi.keperluan } });
    await catat(db, k, { aksi: "ajukan", tabel: "surat", baris_id: s.id });
    return s;
  }),
  rute("POST /surat/{id}/batalkan", { peran: ["murid"] }, (k) => pindah(k, ["diajukan"], { status: "dibatalkan" }, "batalkan")),
  rute("POST /surat/{id}/teruskan", { peran: ["staf"], skema: z.object({ keperluan: keperluan.optional() }) }, async (k) => {
    if ((await ambil(k)).murid.status !== "aktif") throw new Galat(409, "MURID_TIDAK_AKTIF", "Murid ini tidak berstatus aktif. Tolak pengajuannya dengan alasan.");
    return pindah(k, ["diajukan", "dikembalikan"], { status: "menunggu_persetujuan", alasan: null, diproses_oleh: k.p.id, ...(k.isi.keperluan ? { keperluan: k.isi.keperluan } : {}) }, "teruskan");
  }),
  rute("POST /surat/{id}/tolak", { peran: ["staf"], skema: alasan }, (k) => pindah(k, ["diajukan", "dikembalikan"], { status: "ditolak", alasan: k.isi.alasan, diproses_oleh: k.p.id }, "tolak", k.isi.alasan)),
  rute("POST /surat/{id}/kembalikan", { peran: ["kepala_sekolah"], skema: alasan }, (k) => pindah(k, ["menunggu_persetujuan"], { status: "dikembalikan", alasan: k.isi.alasan }, "kembalikan", k.isi.alasan)),
  rute("POST /surat/{id}/setujui", { peran: ["kepala_sekolah"] }, async (k) => {
    const s = await ambil(k), [sekolah, kelas, ks] = await Promise.all([pengaturan(), kelasRegulerAktif(db, s.murid_id), kepalaSekolah()]), tanggal = hariIni(), tahun = Number(tanggal.slice(0, 4));
    const nomor = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(4207, ${tahun}::int)`;
      const urutan = ((await tx.surat.aggregate({ where: { tahun }, _max: { urutan: true } }))._max.urutan ?? 0) + 1;
      const nomor = sekolah.format_nomor_surat.replace("{urutan}", String(urutan).padStart(3, "0")).replace("{bulan}", ROMAWI[Number(tanggal.slice(5, 7))]).replace("{tahun}", String(tahun));
      const isi: IsiSurat = { sekolah: { nama: sekolah.nama, npsn: sekolah.npsn, alamat: sekolah.alamat, email: sekolah.email }, nomor, nama: s.murid.pengguna.nama, nis: s.murid.nis, kelas: kelas?.kelas.nama ?? "-", keperluan: s.keperluan, tanggal, kepala_sekolah: ks };
      if (!(await tx.surat.updateMany({ where: { id: s.id, status: "menunggu_persetujuan" }, data: { status: "terbit", tahun, urutan, nomor, isi: isi as object, kode_verifikasi: randomBytes(18).toString("base64url"), disetujui_oleh: k.p.id, terbit_at: new Date() } })).count) throw statusTakSesuai("Surat ini tidak sedang menunggu persetujuan.");
      await catat(tx, k, { aksi: "setujui", tabel: "surat", baris_id: s.id, sesudah: { nomor } });
      return nomor;
    });
    return { nomor };
  }),
  rute("GET /surat/{id}/pdf", { peran: ["murid", "staf", "kepala_sekolah"] }, async (k) => {
    const s = await ambil(k);
    if (s.status !== "terbit") throw takDitemukan();
    const url = `${process.env.APP_URL}/verifikasi/${s.kode_verifikasi}`;
    return unduh(await pdfSurat(s.isi as unknown as IsiSurat, await QRCode.toDataURL(url, { margin: 0, width: 300 }), url), `Surat keterangan aktif ${s.murid.nis}.pdf`, TIPE_PDF);
  }),
  rute("GET /verifikasi/{kode}", { peran: "publik" }, async (k) => { const s = await periksaSurat(k.param.kode); if (!s) throw new Galat(404, "TIDAK_DITEMUKAN", "Surat tidak ditemukan."); return s; }),
];
export async function periksaSurat(kode: string) {
  const s = await db.surat.findUnique({ where: { kode_verifikasi: kode.slice(0, 100) } });
  const i = s?.isi as unknown as IsiSurat | undefined;
  return s && i ? { nomor: s.nomor, nama: i.nama, jenis: "Surat keterangan aktif", tanggal: tanggalPanjang(i.tanggal), status: "Berlaku", sekolah: i.sekolah.nama } : null;
}
