import { z } from "zod";
import { acuan, adalahWaliMurid, ambilSemester, anggotaKelas, bagianTerbuka, pastikanWali, pengajaranMurid } from "./hak";
import { rekapHadir, rataRata } from "./hitung";
import { cekVersi, Galat, isianSalah, statusTakSesuai, takDitemukan } from "./inti/galat";
import { catat, db, rute, type Ktx, type Rute } from "./inti/rute";
import { hariIni } from "./inti/waktu";
import { unduh } from "./inti/xlsx";
import { catatanHadir, daftarPertemuan } from "./jadwal";
import { bobotDari, nilaiAkhirMassal } from "./nilai";
import { TIPE_PDF } from "./pdf";
import { pdfRapor } from "./pdf-rapor";
import { susunRapor, type IsiRapor } from "./rapor-isi";

const RAPOR = { semester: { include: { tahun_ajaran: true } }, kelas: true, koreksi: true, murid: { include: { pengguna: { select: { nama: true } } } }, versi: { orderBy: { versi: "desc" as const }, take: 1 } };
const teks = z.string().trim().max(500, "Paling panjang 500 karakter.").refine((s) => s === "" || s.length >= 20, "Paling pendek 20 karakter.").transform((s) => s || null);

const PREDIKAT = z.enum(["A", "B", "C", "D"], "Pilih predikat A sampai D.");

async function pastikanBaris(kelas_id: string, semester: { id: string; mulai: Date; selesai: Date }) {
  const a = await anggotaKelas(kelas_id, acuan(semester));
  await db.rapor.createMany({ data: a.map((x) => ({ murid_id: x.murid_id, semester_id: semester.id, kelas_id })), skipDuplicates: true });
  return a;
}
/** Kekurangan satu rapor sebelum bisa diajukan (RPR-02). */
async function kekurangan(r: { murid_id: string; spiritual_predikat: string | null; spiritual_deskripsi: string | null; sosial_predikat: string | null; sosial_deskripsi: string | null; catatan_wali: string | null; keputusan: string | null; semester: { id: string; mulai: Date; selesai: Date; jenis: string } }) {
  const g = await pengajaranMurid(r.murid_id, r.semester), k = g.filter((x) => !x.selesai_at).map((x) => `${x.mapel.nama} (${x.guru.pengguna.nama}) belum selesai`);
  if (!g.length) k.push("Belum ada mata pelajaran");
  if (!r.spiritual_predikat || !r.spiritual_deskripsi) k.push("Sikap spiritual belum diisi");
  if (!r.sosial_predikat || !r.sosial_deskripsi) k.push("Sikap sosial belum diisi");
  if (!r.catatan_wali) k.push("Catatan wali kelas belum diisi");
  if (r.semester.jenis === "genap" && !r.keputusan) k.push("Keputusan kenaikan belum diisi");
  return k;
}
async function ambil(k: Ktx) {
  const r = await db.rapor.findUnique({ where: { id: k.param.id }, include: RAPOR });
  if (!r) throw takDitemukan();
  const wali = k.p.peran === "guru" && r.kelas.wali_kelas_id === k.p.pegawai_id;
  if (!(wali || k.p.peran === "kepala_sekolah" || k.p.peran === "staf" || r.murid_id === k.p.murid_id)) throw takDitemukan();
  const penuh = wali || k.p.peran === "kepala_sekolah";
  if (!penuh && !r.versi.length) throw takDitemukan();
  return { r, wali, penuh };
}
async function ambilVersi(rapor_id: string, v?: string) {
  const x = await db.rapor_versi.findFirst({ where: { rapor_id, ...(v ? { versi: Number(v) || 0 } : {}) }, orderBy: { versi: "desc" } });
  if (!x) throw takDitemukan();
  return x;
}
export const namaBerkas = (i: IsiRapor) => `Rapor_${i.murid.nis}_${i.tahun_ajaran.replace("/", "-")}_${i.semester}_v${i.versi}.pdf`;

export const ruteRapor: Rute[] = [
  rute("GET /rapor-saya", { peran: ["murid"] }, async (k) => ({ data: (await db.rapor.findMany({ where: { murid_id: k.p.murid_id!, versi: { some: {} } }, include: RAPOR, orderBy: { semester: { mulai: "desc" } } })).map((r) => ({ id: r.id, tahun_ajaran: r.semester.tahun_ajaran.nama, semester: r.semester.jenis, kelas: (r.versi[0].isi as unknown as IsiRapor).kelas, versi: r.versi[0].versi, terbit_at: r.versi[0].disetujui_at })) })),
  rute("GET /kelas/{id}/rapor", { peran: ["guru", "staf", "kepala_sekolah"] }, async (k) => {
    const s = await ambilSemester(k.q.semester_id), kelas = await db.kelas.findFirst({ where: { id: k.param.id, jenis: "reguler", tahun_ajaran_id: s.tahun_ajaran_id } });
    if (!kelas) throw takDitemukan();
    if (k.p.peran === "guru") await pastikanWali(k.p, kelas.id);
    if (k.p.peran === "staf") return { kelas: kelas.nama, data: (await db.rapor.findMany({ where: { kelas_id: kelas.id, semester_id: s.id, versi: { some: {} } }, include: RAPOR })).map((r) => ({ id: r.id, murid_id: r.murid_id, nama: r.murid.pengguna.nama, nis: r.murid.nis, versi: r.versi[0].versi, terbit_at: r.versi[0].disetujui_at, keputusan: (r.versi[0].isi as unknown as IsiRapor).keputusan })).sort((a, b) => a.nama.localeCompare(b.nama, "id")) };
    const anggota = await pastikanBaris(kelas.id, s), ids = anggota.map((a) => a.murid_id);
    const [rapor, hadir] = await Promise.all([db.rapor.findMany({ where: { semester_id: s.id, murid_id: { in: ids } }, include: RAPOR }), catatanHadir(ids, s.id)]);
    const g = await db.pengajaran.findMany({ where: { semester_id: s.id, kelas: { anggota: { some: { murid_id: { in: ids } } } } }, include: { mapel: true } });
    const akhir = await nilaiAkhirMassal(g.map((x) => x.id), bobotDari(s), ids);
    const data = await Promise.all(anggota.map(async (a) => {
      const r = rapor.find((x) => x.murid_id === a.murid_id)!, nilai = g.flatMap((x) => { const n = akhir.get(x.id + a.murid_id); return n == null ? [] : [{ n, tuntas: n >= x.mapel.batas_tuntas }]; });
      return { id: r.id, murid_id: a.murid_id, nomor_absen: a.nomor_absen, nama: a.murid.pengguna.nama, nis: a.murid.nis, status: r.status, alasan_kembali: r.alasan_kembali, versi: r.versi[0]?.versi ?? null, rata_rata: rataRata(nilai.map((x) => x.n)), di_bawah_tuntas: nilai.filter((x) => !x.tuntas).length, persen_hadir: rekapHadir(hadir.filter((h) => h.murid_id === a.murid_id)).persen, kekurangan: r.status === "draf" || r.status === "dikembalikan" ? await kekurangan(r) : [] };
    }));
    const belum = s.aktif ? (await daftarPertemuan({ kelas_id: kelas.id }, "0000-01-01", hariIni())).filter((p) => p.status === "belum" && p.tanggal < hariIni()).length : 0;
    return { kelas: kelas.nama, semester: s, pertemuan_belum_diisi: belum, data };
  }),
  rute("GET /kelas/{id}/rapor/pdf", { peran: ["guru", "staf", "kepala_sekolah"] }, async (k) => {
    const s = await ambilSemester(k.q.semester_id);
    if (k.p.peran === "guru") await pastikanWali(k.p, k.param.id);
    const r = await db.rapor.findMany({ where: { kelas_id: k.param.id, semester_id: s.id, versi: { some: {} } }, include: RAPOR });
    if (!r.length) throw takDitemukan();
    await catat(db, k, { aksi: "unduh_rapor", tabel: "kelas", baris_id: k.param.id, sesudah: { jumlah: r.length } });
    const isi = r.map((x) => x.versi[0].isi as unknown as IsiRapor).sort((a, b) => a.murid.nama.localeCompare(b.murid.nama, "id"));
    return unduh(await pdfRapor(isi), `Rapor ${isi[0].kelas} ${isi[0].tahun_ajaran.replace("/", "-")} ${isi[0].semester}.pdf`, TIPE_PDF);
  }),
  rute("GET /rapor/{id}", { peran: ["murid", "guru", "staf", "kepala_sekolah"] }, async (k) => {
    const { r, penuh, wali } = await ambil(k);
    if (!penuh || k.q.versi) { const v = await ambilVersi(r.id, k.q.versi); return { id: r.id, isi: v.isi, versi: v.versi, disetujui_at: v.disetujui_at }; }
    return { id: r.id, status: r.status, diubah_at: r.diubah_at, alasan_kembali: r.alasan_kembali, bisa_diubah: wali && bagianTerbuka(r, r.semester.aktif).catatan, koreksi: r.koreksi, versi_terbit: r.versi[0]?.versi ?? null, isi: await susunRapor(r.id, (r.versi[0]?.versi ?? 0) + (r.status === "disetujui" ? 0 : 1)), kekurangan: r.status === "draf" || r.status === "dikembalikan" ? await kekurangan(r) : [] };
  }),
  rute("GET /rapor/{id}/pdf", { peran: ["murid", "guru", "staf", "kepala_sekolah"] }, async (k) => {
    const { r } = await ambil(k), v = await ambilVersi(r.id, k.q.versi), isi = v.isi as unknown as IsiRapor;
    if (k.p.peran !== "murid") await catat(db, k, { aksi: "unduh_rapor", tabel: "rapor", baris_id: r.id });
    return unduh(await pdfRapor([isi]), namaBerkas(isi), TIPE_PDF);
  }),
  rute("PATCH /rapor/{id}", { peran: ["guru"], skema: z.object({ catatan_wali: teks, spiritual_predikat: PREDIKAT.nullable(), spiritual_deskripsi: teks, sosial_predikat: PREDIKAT.nullable(), sosial_deskripsi: teks, ekstrakurikuler: z.array(z.object({ nama: z.string().trim().min(2, "Isi nama kegiatan.").max(60), nilai: PREDIKAT, keterangan: z.string().trim().min(2, "Isi keterangan.").max(200) })).max(3, "Paling banyak 3 kegiatan."), keputusan: z.enum(["naik", "tinggal", "lulus"]).nullable(), diubah_at: z.string() }).partial() }, async (k) => {
    const { r, wali } = await ambil(k);
    if (!wali) throw takDitemukan();
    if (!bagianTerbuka(r, r.semester.aktif).catatan) throw new Galat(409, "RAPOR_TERKUNCI", "Rapor ini sudah diajukan atau disetujui.");
    cekVersi(r.diubah_at, k.isi.diubah_at);
    if (k.isi.keputusan) {
      if (r.semester.jenis !== "genap") throw isianSalah("keputusan", "Keputusan hanya diisi di semester genap.");
      if ((k.isi.keputusan === "lulus") !== (r.kelas.tingkat === 12) && k.isi.keputusan !== "tinggal") throw isianSalah("keputusan", r.kelas.tingkat === 12 ? "Kelas XII memilih lulus atau tinggal." : "Kelas X dan XI memilih naik atau tinggal.");
    }
    const { diubah_at: _, ...isi } = k.isi, baru = await db.rapor.update({ where: { id: r.id }, data: isi });
    await catat(db, k, { aksi: "ubah", tabel: "rapor", baris_id: r.id, sebelum: Object.fromEntries(Object.keys(isi).map((n) => [n, r[n as keyof typeof isi]])), sesudah: isi });
    return { diubah_at: baru.diubah_at };
  }),
  rute("POST /kelas/{id}/rapor/ajukan", { peran: ["guru"], skema: z.object({ rapor_id: z.array(z.uuid()).min(1, "Pilih rapor.").max(60) }) }, async (k) => {
    await pastikanWali(k.p, k.param.id);
    const r = await db.rapor.findMany({ where: { id: { in: k.isi.rapor_id }, kelas_id: k.param.id }, include: RAPOR });
    if (r.length !== new Set(k.isi.rapor_id).size) throw takDitemukan();
    const terkirim: string[] = [], ditolak: { rapor_id: string; nama: string; alasan: string[] }[] = [];
    for (const x of r) {
      const alasan = x.status !== "draf" && x.status !== "dikembalikan" ? ["Sudah diajukan"] : !x.semester.aktif && !x.koreksi.some((c) => c.status === "disetujui") ? ["Semester sudah lewat"] : await kekurangan(x);
      if (alasan.length) { ditolak.push({ rapor_id: x.id, nama: x.murid.pengguna.nama, alasan }); continue; }
      await db.$transaction(async (tx) => {
        await tx.rapor.update({ where: { id: x.id }, data: { status: "diajukan", diajukan_at: new Date(), alasan_kembali: null } });
        await catat(tx, k, { aksi: "ajukan", tabel: "rapor", baris_id: x.id, sebelum: { status: x.status }, sesudah: { status: "diajukan" } });
      });
      terkirim.push(x.id);
    }
    return { terkirim, ditolak };
  }),
  rute("POST /kelas/{id}/rapor/setujui", { peran: ["kepala_sekolah"], skema: z.object({ rapor_id: z.array(z.uuid()).min(1, "Pilih rapor.").max(60) }) }, async (k) => {
    const r = await db.rapor.findMany({ where: { id: { in: k.isi.rapor_id }, kelas_id: k.param.id }, include: RAPOR });
    if (r.length !== new Set(k.isi.rapor_id).size) throw takDitemukan();
    if (r.some((x) => x.status !== "diajukan")) throw statusTakSesuai("Sebagian rapor belum diajukan atau sudah disetujui. Muat ulang halaman.");
    const siap = await Promise.all(r.map(async (x) => ({ x, versi: (x.versi[0]?.versi ?? 0) + 1, isi: await susunRapor(x.id, (x.versi[0]?.versi ?? 0) + 1) })));
    await db.$transaction(async (tx) => {
      for (const { x, versi, isi } of siap) {
        if (!(await tx.rapor.updateMany({ where: { id: x.id, status: "diajukan" }, data: { status: "disetujui" } })).count) throw statusTakSesuai("Status rapor berubah. Muat ulang halaman.");
        await tx.rapor_versi.create({ data: { rapor_id: x.id, versi, isi: isi as object, disetujui_oleh: k.p.id } });
        await tx.koreksi_rapor.updateMany({ where: { rapor_id: x.id, status: "disetujui" }, data: { status: "selesai" } });
        await catat(tx, k, { aksi: "setujui", tabel: "rapor", baris_id: x.id, sesudah: { versi } });
      }
    }, { timeout: 30_000 });
    return { data: siap.map((s) => ({ rapor_id: s.x.id, versi: s.versi })) };
  }),
  rute("POST /rapor/{id}/kembalikan", { peran: ["kepala_sekolah"], skema: z.object({ alasan: z.string().trim().min(5, "Isi alasan supaya wali kelas tahu yang harus diperbaiki.").max(500) }) }, async (k) => {
    const { r } = await ambil(k);
    if (r.status !== "diajukan") throw statusTakSesuai("Rapor ini tidak sedang menunggu persetujuan.");
    await db.rapor.update({ where: { id: r.id }, data: { status: "dikembalikan", alasan_kembali: k.isi.alasan } });
    await catat(db, k, { aksi: "kembalikan", tabel: "rapor", baris_id: r.id, alasan: k.isi.alasan });
    return { status: "dikembalikan" };
  }),
  rute("GET /koreksi", { peran: ["guru", "kepala_sekolah"] }, async (k) => ({ data: (await db.koreksi_rapor.findMany({ where: { ...(k.p.peran === "guru" ? { diajukan_oleh: k.p.id } : {}), ...(k.q.status ? { status: k.q.status as "menunggu" } : {}) }, orderBy: { dibuat_at: "desc" }, include: { pengajaran: { include: { mapel: true } }, rapor: { include: { kelas: true, semester: { include: { tahun_ajaran: true } }, murid: { include: { pengguna: true } } } } } })).map((x) => ({ id: x.id, murid: x.rapor.murid.pengguna.nama, kelas: x.rapor.kelas.nama, semester: `${x.rapor.semester.tahun_ajaran.nama} ${x.rapor.semester.jenis}`, bagian: x.pengajaran?.mapel.nama ?? "Catatan dan kehadiran", alasan: x.alasan, status: x.status, catatan_keputusan: x.catatan_keputusan, dibuat_at: x.dibuat_at })) })),
  rute("POST /koreksi", { peran: ["guru"], skema: z.object({ rapor_id: z.uuid(), pengajaran_id: z.uuid().nullish(), alasan: z.string().trim().min(10, "Jelaskan kesalahannya, minimal 10 karakter.").max(500) }) }, async (k) => {
    const r = await db.rapor.findUnique({ where: { id: k.isi.rapor_id }, include: RAPOR });
    if (!r) throw takDitemukan();
    if (k.isi.pengajaran_id) {
      const g = await db.pengajaran.findFirst({ where: { id: k.isi.pengajaran_id, guru_id: k.p.pegawai_id!, semester_id: r.semester_id, kelas: { anggota: { some: { murid_id: r.murid_id } } } } });
      if (!g) throw takDitemukan();
    } else if (r.kelas.wali_kelas_id !== k.p.pegawai_id && !(await adalahWaliMurid(k.p, r.murid_id))) throw takDitemukan();
    if (r.koreksi.some((x) => x.status === "menunggu" || x.status === "disetujui")) throw new Galat(409, "KOREKSI_MASIH_BERJALAN", "Rapor ini masih punya koreksi yang belum selesai.");
    if (r.status !== "disetujui") throw statusTakSesuai("Koreksi hanya untuk rapor yang sudah disetujui.");
    const c = await db.koreksi_rapor.create({ data: { ...k.isi, pengajaran_id: k.isi.pengajaran_id ?? null, diajukan_oleh: k.p.id } });
    await catat(db, k, { aksi: "minta_koreksi", tabel: "rapor", baris_id: r.id, alasan: k.isi.alasan });
    return c;
  }),
  rute("POST /koreksi/{id}/putuskan", { peran: ["kepala_sekolah"], skema: z.object({ disetujui: z.boolean(), catatan: z.string().trim().max(500).nullish() }) }, async (k) => {
    if (!k.isi.disetujui && !k.isi.catatan) throw isianSalah("catatan", "Isi alasan penolakan.");
    return db.$transaction(async (tx) => {
      const c = await tx.koreksi_rapor.findUnique({ where: { id: k.param.id } });
      if (!c) throw takDitemukan();
      if (!(await tx.koreksi_rapor.updateMany({ where: { id: c.id, status: "menunggu" }, data: { status: k.isi.disetujui ? "disetujui" : "ditolak", catatan_keputusan: k.isi.catatan ?? null, diputuskan_oleh: k.p.id, diputuskan_at: new Date() } })).count) throw statusTakSesuai("Koreksi ini sudah diputuskan.");
      if (k.isi.disetujui) await tx.rapor.update({ where: { id: c.rapor_id }, data: { status: "dikembalikan", alasan_kembali: `Koreksi disetujui: ${c.alasan}` } });
      await catat(tx, k, { aksi: k.isi.disetujui ? "setujui_koreksi" : "tolak_koreksi", tabel: "rapor", baris_id: c.rapor_id, alasan: k.isi.catatan });
      return { status: k.isi.disetujui ? "disetujui" : "ditolak" };
    });
  }),
];
