import { z } from "zod";
import { Galat, isianSalah } from "./inti/galat";
import { catat, db, rute, type Rute } from "./inti/rute";
import { hariIni, hariKe, iso, menit, tanggalPanjang, tgl } from "./inti/waktu";
import { geserPelajaran, jamMasuk, type JamSekolah, type Rentang } from "./jam-sekolah";

const jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Isi jam mulai dan jam selesai.");
const masuk = z.array(z.tuple([jam, jam])).min(1, "Isi paling sedikit satu jam masuk.").max(6, "Paling banyak enam jam masuk.").superRefine((r, c) => r.forEach(([a, b], i) => {
  if (a >= b) c.addIssue({ code: "custom", message: `Jam masuk ${i + 1}: jam selesai harus setelah jam mulai.` });
  else if (i && a < r[i - 1][1]) c.addIssue({ code: "custom", message: `Jam masuk ${i + 1} harus dimulai setelah jam masuk ${i} selesai.` });
}));
const isi = z.object({ berlaku_mulai: z.iso.date("Isi tanggal mulai berlaku."), biasa: masuk, jumat: masuk });

/** Jam sekolah yang berlaku pada satu tanggal. */
export async function jamPada(tanggal: string): Promise<JamSekolah> {
  return (await db.jam_sekolah.findFirstOrThrow({ where: { berlaku_mulai: { lte: tgl(tanggal) } }, orderBy: { berlaku_mulai: "desc" } })).jam as unknown as JamSekolah;
}
export const ruteJam: Rute[] = [
  rute("GET /jam-sekolah", { peran: ["staf"] }, async () => {
    const kini = hariIni(), semua = (await db.jam_sekolah.findMany({ orderBy: { berlaku_mulai: "asc" } })).map((x) => ({ berlaku_mulai: iso(x.berlaku_mulai), jam: x.jam as unknown as JamSekolah }));
    return { sekarang: semua.filter((x) => x.berlaku_mulai <= kini).at(-1)!, berikutnya: semua.filter((x) => x.berlaku_mulai > kini) };
  }),
  /** Menyimpan jam baru dan menggeser jadwal mulai tanggal itu. Jadwal sebelum tanggal itu tetap tersimpan dengan jam lamanya. */
  rute("PUT /jam-sekolah", { peran: ["staf"], skema: isi }, async (k) => {
    const { berlaku_mulai: mulai, ...baru } = k.isi, d = tgl(mulai), salah = (p: string) => isianSalah("berlaku_mulai", p);
    if (hariKe(mulai) !== 1) throw salah("Jam sekolah baru harus mulai berlaku di hari Senin.");
    if (mulai < hariIni()) throw salah("Tanggalnya tidak boleh sudah lewat.");
    const akhir = await db.jam_sekolah.findFirstOrThrow({ orderBy: { berlaku_mulai: "desc" } });
    if (mulai < iso(akhir.berlaku_mulai)) throw salah(`Sudah ada jam sekolah yang berlaku mulai ${tanggalPanjang(iso(akhir.berlaku_mulai))}. Pilih tanggal itu atau sesudahnya.`);
    if (await db.pertemuan.count({ where: { tanggal: { gte: d } } })) throw new Galat(409, "ABSENSI_SUDAH_TERISI", "Absensi di minggu itu sudah ada yang terisi. Pilih hari Senin berikutnya.");
    const lama = akhir.jam as unknown as JamSekolah;
    return db.$transaction(async (tx) => {
      const jadwal = await tx.jadwal.findMany({ where: { pengajaran: { semester: { selesai: { gte: d } } }, OR: [{ berlaku_selesai: null }, { berlaku_selesai: { gt: d } }] } });
      let digeser = 0, tertinggal = 0;
      for (const j of jadwal) {
        const r: Rentang | null = geserPelajaran(jamMasuk(lama, j.hari), jamMasuk(baru, j.hari), j.jam_mulai, j.jam_selesai);
        if (r && menit(r[1]) - menit(r[0]) < 15) throw isianSalah(j.hari === 5 ? "jumat" : "biasa", "Jam masuknya terlalu pendek untuk jumlah pelajaran yang ada. Satu pelajaran paling sedikit 15 menit.");
        if (!r) { if (!jamMasuk(baru, j.hari).some(([a, b]) => a <= j.jam_mulai && j.jam_selesai <= b)) tertinggal++; continue; }
        if (r[0] === j.jam_mulai && r[1] === j.jam_selesai) continue;
        digeser++;
        if (j.berlaku_mulai >= d) { await tx.jadwal.update({ where: { id: j.id }, data: { jam_mulai: r[0], jam_selesai: r[1] } }); continue; }
        await tx.jadwal.update({ where: { id: j.id }, data: { berlaku_selesai: d } });
        const { id: _, ...salin } = j; await tx.jadwal.create({ data: { ...salin, jam_mulai: r[0], jam_selesai: r[1], berlaku_mulai: d } });
      }
      await tx.jam_sekolah.upsert({ where: { berlaku_mulai: d }, update: { jam: baru, dibuat_oleh: k.p.id }, create: { berlaku_mulai: d, jam: baru, dibuat_oleh: k.p.id } });
      await catat(tx, k, { aksi: "ubah", tabel: "jam_sekolah", sebelum: { senin_kamis: tulis(lama.biasa), jumat: tulis(lama.jumat) }, sesudah: { berlaku_mulai: mulai, senin_kamis: tulis(baru.biasa), jumat: tulis(baru.jumat), jadwal_digeser: digeser } });
      return { digeser, tertinggal };
    }, { timeout: 60_000 });
  }),
];
const tulis = (r: Rentang[]) => r.map((x) => x.join("–")).join(", ");
