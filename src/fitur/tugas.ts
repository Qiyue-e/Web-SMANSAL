import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import { acuan, adalahWaliMurid, anggotaKelas, anggotaPada, pastikanPengampu } from "./hak";
import { Galat, isianSalah, statusTakSesuai, takDitemukan } from "./inti/galat";
import { penyimpanan } from "./inti/penyimpanan";
import { catat, db, halaman, rute, SEMUA, type Ktx, type Rute } from "./inti/rute";
import type { Pengguna } from "./inti/sesi";
import { hariIni, tgl } from "./inti/waktu";
import { pastikanTerbuka, simpanSkor, skorSah } from "./nilai";

const MB = 1024 * 1024;
const KANTOR = ["pdf", "docx", "pptx", "xlsx"], GAMBAR = ["jpg", "png", "webp"];
/** Jenis file yang diterima dan ukuran paling besar untuk setiap tujuan. */
const TUJUAN: Record<string, { peran: string[]; jenis: string[]; maks: number }> = {
  materi: { peran: ["guru"], jenis: [...KANTOR, "jpg", "png"], maks: 20 }, tugas: { peran: ["guru"], jenis: [...KANTOR, "jpg", "png"], maks: 20 },
  pengumpulan: { peran: ["murid"], jenis: ["pdf", "docx", "jpg", "png"], maks: 10 }, izin: { peran: ["guru"], jenis: ["pdf", "jpg", "png"], maks: 10 },
  persetujuan: { peran: ["staf"], jenis: ["pdf", "jpg", "png"], maks: 10 }, publik: { peran: ["staf"], jenis: GAMBAR, maks: 10 },
};
export async function simpanFile(isi: Buffer, nama: string, tujuan: string, pengunggah_id: string | null, jenisBoleh: string[]) {
  const t = await fileTypeFromBuffer(isi);
  if (!t || !jenisBoleh.includes(t.ext)) throw new Galat(415, "JENIS_FILE_DITOLAK", `Isi file ini bukan ${jenisBoleh.join(", ").toUpperCase()}.`);
  const kunci = `${randomUUID()}.${t.ext}`;
  await penyimpanan().simpan(kunci, isi, t.mime);
  return db.file.create({ data: { kunci, nama_asli: nama.slice(0, 150), tipe: t.mime, ukuran: isi.length, tujuan, pengunggah_id } });
}
/** Isi dihapus lebih dulu. Kalau penyimpanan sedang bermasalah, barisnya tetap ada dan penghapusan bisa diulang. */
export const hapusFile = async (f: { id: string; kunci: string }) => { await penyimpanan().hapus(f.kunci); await db.file.delete({ where: { id: f.id } }); };
export async function sajikan(f: { kunci: string; tipe: string; nama_asli: string }, publik = false) {
  const g = penyimpanan(), disposisi = `${f.tipe.startsWith("image/") ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.nama_asli).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
  // File pribadi dibuka lewat tautan 5 menit. Gambar publik tetap lewat server supaya bisa disimpan browser dan diperkecil Next.js.
  if (!publik && g.tautan) return new Response(null, { status: 302, headers: { Location: await g.tautan(f.kunci, f.tipe, disposisi), "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  const isi = await g.ambil(f.kunci);
  if (!isi) throw takDitemukan();
  return new Response(new Uint8Array(isi), { headers: { "Content-Type": f.tipe, "Content-Disposition": disposisi, "Cache-Control": publik ? "public, max-age=604800" : "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
/** Hak membuka file mengikuti hak atas data yang memakainya. */
async function bolehFile(p: Pengguna, f: { id: string; tujuan: string; pengunggah_id: string | null }) {
  if (f.tujuan === "publik" || f.pengunggah_id === p.id) return true;
  const kepsek = p.peran === "kepala_sekolah", d = tgl(hariIni());
  if (f.tujuan === "materi" || f.tujuan === "tugas") {
    const g = (await db.materi.findFirst({ where: { file_id: f.id }, include: { pengajaran: true } }))?.pengajaran ?? (await db.tugas.findFirst({ where: { file_id: f.id }, include: { pengajaran: true } }))?.pengajaran;
    return !!g && (kepsek || g.guru_id === p.pegawai_id || (!!p.murid_id && !!(await db.anggota_kelas.findFirst({ where: { murid_id: p.murid_id, kelas_id: g.kelas_id, ...anggotaPada(d) } }))));
  }
  if (f.tujuan === "pengumpulan") {
    const x = await db.pengumpulan_file.findFirst({ where: { file_id: f.id }, include: { pengumpulan: { include: { tugas: { include: { pengajaran: true } } } } } });
    return !!x && (kepsek || x.pengumpulan.murid_id === p.murid_id || x.pengumpulan.tugas.pengajaran.guru_id === p.pegawai_id);
  }
  if (f.tujuan === "izin") { const x = await db.izin_murid.findFirst({ where: { file_id: f.id } }); return !!x && (kepsek || x.murid_id === p.murid_id || (await adalahWaliMurid(p, x.murid_id))); }
  return f.tujuan === "persetujuan" && (kepsek || p.peran === "staf");
}
const milikku = async (k: Ktx, id: string | null | undefined, tujuan: string) => { if (id && !(await db.file.findFirst({ where: { id, pengunggah_id: k.p.id, tujuan } }))) throw isianSalah("file_id", "File ini tidak ditemukan. Unggah ulang."); };
const terlihat = async (p: Pengguna) => p.peran === "murid" ? { kelas_id: { in: (await db.anggota_kelas.findMany({ where: { murid_id: p.murid_id!, ...anggotaPada(tgl(hariIni())) } })).map((a) => a.kelas_id) } } : p.peran === "guru" ? { guru_id: p.pegawai_id! } : {};
const G = { pengajaran: { include: { mapel: { select: { nama: true } }, kelas: { select: { nama: true } } } } } as const;
const tautan = z.url({ protocol: /^https$/, error: "Tautan harus diawali https://" }).max(500);
const isiMateri = z.object({ judul: z.string().trim().min(2, "Isi judul.").max(120), deskripsi: z.string().trim().max(1000).nullish(), file_id: z.uuid().nullish(), tautan: tautan.nullish() });
const isiTugas = z.object({ judul: z.string().trim().min(2, "Isi judul.").max(120), instruksi: z.string().trim().min(5, "Isi instruksi.").max(5000), file_id: z.uuid().nullish(), batas_waktu: z.iso.datetime({ offset: true, error: "Isi batas waktu." }), terima_terlambat: z.boolean(), dihitung: z.boolean() });
async function tugasMilik(k: Ktx, id = k.param.id) {
  const t = await db.tugas.findFirst({ where: { id, pengajaran: { guru_id: k.p.pegawai_id! } }, include: { penilaian: true, pengajaran: { include: { semester: true } }, _count: { select: { pengumpulan: true } } } });
  if (!t) throw takDitemukan();
  return t;
}

/** Folder file yang sudah dikirim browser tetapi belum diperiksa. Setiap pengguna hanya bisa menyelesaikan kirimannya sendiri. */
const sementara = (k: Ktx) => `sementara/${k.p.id}/`;
function periksaTujuan(k: Ktx, tujuan: string, ukuran: number) {
  const a = Object.hasOwn(TUJUAN, tujuan) ? TUJUAN[tujuan] : null;
  if (!a || !a.peran.includes(k.p.peran)) throw isianSalah("tujuan", "Tujuan file tidak dikenal.");
  if (ukuran > a.maks * MB) throw new Galat(413, "FILE_TERLALU_BESAR", `File paling besar ${a.maks} MB.`);
  return a;
}
export const ruteTugas: Rute[] = [
  /** Vercel menolak kiriman di atas 4,5 MB. File besar dikirim browser langsung ke penyimpanan, lalu diperiksa server di langkah "selesai". */
  rute("POST /file/siapkan", { peran: SEMUA, skema: z.object({ tujuan: z.string(), ukuran: z.number().int().positive() }) }, async (k) => {
    periksaTujuan(k, k.isi.tujuan, k.isi.ukuran);
    const g = penyimpanan();
    if (!g.tautanUnggah) return { alamat: null };
    const id = randomUUID();
    return { id, alamat: await g.tautanUnggah(sementara(k) + id) };
  }),
  rute("POST /file/selesai", { peran: SEMUA, skema: z.object({ id: z.uuid(), tujuan: z.string(), nama: z.string().min(1).max(300) }) }, async (k) => {
    const kunci = sementara(k) + k.isi.id, isi = await penyimpanan().ambil(kunci);
    if (!isi) throw isianSalah("file", "File belum terkirim. Unggah ulang.");
    try { const x = await simpanFile(isi, k.isi.nama, k.isi.tujuan, k.p.id, periksaTujuan(k, k.isi.tujuan, isi.length).jenis); return { file_id: x.id, nama: x.nama_asli, ukuran: x.ukuran }; } finally { await penyimpanan().hapus(kunci).catch(() => {}); }
  }),
  rute("POST /file", { peran: SEMUA }, async (k) => {
    const f = k.form?.get("file"), tujuan = String(k.form?.get("tujuan") ?? "");
    if (!(f instanceof File)) throw isianSalah("file", "Pilih file dulu.");
    const a = periksaTujuan(k, tujuan, f.size), x = await simpanFile(Buffer.from(await f.arrayBuffer()), f.name, tujuan, k.p.id, a.jenis);
    return { file_id: x.id, nama: x.nama_asli, ukuran: x.ukuran };
  }),
  rute("GET /file/{id}", { peran: SEMUA }, async (k) => {
    const f = await db.file.findUnique({ where: { id: k.param.id } });
    if (!f || !(await bolehFile(k.p, f))) throw takDitemukan();
    return sajikan(f);
  }),
  rute("GET /publik/file/{id}", { peran: "publik" }, async (k) => {
    const f = await db.file.findFirst({ where: { id: k.param.id, tujuan: "publik" } });
    if (!f) throw takDitemukan();
    return sajikan(f, true);
  }),
  rute("GET /materi", { peran: ["murid", "guru", "kepala_sekolah"] }, async (k) => {
    const m = await db.materi.findMany({ where: { pengajaran: { semester: { aktif: true }, ...(await terlihat(k.p)), ...(k.q.pengajaran_id ? { id: k.q.pengajaran_id } : {}) } }, include: G, orderBy: { dibuat_at: "desc" }, ...halaman({ per_halaman: "100", ...k.q }) });
    const f = new Map((await db.file.findMany({ where: { id: { in: m.flatMap((x) => x.file_id ?? []) } } })).map((x) => [x.id, x]));
    return { data: m.map((x) => ({ id: x.id, judul: x.judul, deskripsi: x.deskripsi, tautan: x.tautan, file: x.file_id ? { id: x.file_id, nama: f.get(x.file_id)?.nama_asli, ukuran: f.get(x.file_id)?.ukuran } : null, mapel: x.pengajaran.mapel.nama, kelas: x.pengajaran.kelas.nama, dibuat_at: x.dibuat_at })) };
  }),
  rute("POST /materi", { peran: ["guru"], skema: isiMateri.extend({ pengajaran_id: z.uuid("Pilih kelas.") }) }, async (k) => {
    await pastikanPengampu(k.p, k.isi.pengajaran_id);
    if (!!k.isi.file_id === !!k.isi.tautan) throw isianSalah("file_id", "Pilih satu: unggah file atau isi tautan.");
    await milikku(k, k.isi.file_id, "materi");
    return db.materi.create({ data: k.isi });
  }),
  rute("PATCH /materi/{id}", { peran: ["guru"], skema: isiMateri.pick({ judul: true, deskripsi: true }).partial() }, async (k) => {
    if (!(await db.materi.updateMany({ where: { id: k.param.id, pengajaran: { guru_id: k.p.pegawai_id! } }, data: k.isi })).count) throw takDitemukan();
    return { tersimpan: true };
  }),
  rute("DELETE /materi/{id}", { peran: ["guru"] }, async (k) => {
    const m = await db.materi.findFirst({ where: { id: k.param.id, pengajaran: { guru_id: k.p.pegawai_id! } } });
    if (!m) throw takDitemukan();
    await db.materi.delete({ where: { id: m.id } });
    const f = m.file_id && (await db.file.findUnique({ where: { id: m.file_id } }));
    if (f) await hapusFile(f);
  }),
  rute("GET /tugas", { peran: ["murid", "guru", "kepala_sekolah"] }, async (k) => {
    const id = k.p.murid_id ?? "00000000-0000-0000-0000-000000000000";
    const t = await db.tugas.findMany({ where: { pengajaran: { semester: { aktif: true }, ...(await terlihat(k.p)), ...(k.q.pengajaran_id ? { id: k.q.pengajaran_id } : {}) } }, include: { ...G, penilaian: { include: { nilai: { where: k.p.murid_id ? { murid_id: id } : {}, select: { skor: true } } } }, pengumpulan: { where: k.p.murid_id ? { murid_id: id } : {}, select: { terlambat: true, dikumpulkan_at: true } } }, orderBy: { batas_waktu: "asc" } });
    return { data: t.map((x) => ({ id: x.id, judul: x.judul, mapel: x.pengajaran.mapel.nama, kelas: x.pengajaran.kelas.nama, batas_waktu: x.batas_waktu, terima_terlambat: x.terima_terlambat, dihitung: x.penilaian.dihitung, terbit: !!x.penilaian.terbit_at,
      ...(k.p.murid_id ? { status: x.penilaian.terbit_at && x.penilaian.nilai[0]?.skor != null ? "dinilai" : x.pengumpulan[0] ? "terkumpul" : "belum", terlambat: x.pengumpulan[0]?.terlambat ?? false } : { terkumpul: x.pengumpulan.length, dinilai: x.penilaian.nilai.filter((n) => n.skor != null).length }) })) };
  }),
  rute("GET /tugas/{id}", { peran: ["murid", "guru", "kepala_sekolah"] }, async (k) => {
    const t = await db.tugas.findFirst({ where: { id: k.param.id, pengajaran: await terlihat(k.p) }, include: { ...G, penilaian: true } });
    if (!t) throw takDitemukan();
    const f = t.file_id ? await db.file.findUnique({ where: { id: t.file_id } }) : null;
    const dasar = { id: t.id, judul: t.judul, instruksi: t.instruksi, batas_waktu: t.batas_waktu, terima_terlambat: t.terima_terlambat, dihitung: t.penilaian.dihitung, terbit_at: t.penilaian.terbit_at, penilaian_id: t.penilaian_id, mapel: t.pengajaran.mapel.nama, kelas: t.pengajaran.kelas.nama, file: f && { id: f.id, nama: f.nama_asli } };
    if (!k.p.murid_id) return dasar;
    const [x, n] = await Promise.all([db.pengumpulan.findUnique({ where: { tugas_id_murid_id: { tugas_id: t.id, murid_id: k.p.murid_id } }, include: { file: { include: { file: true } } } }), db.nilai.findUnique({ where: { penilaian_id_murid_id: { penilaian_id: t.penilaian_id, murid_id: k.p.murid_id } } })]);
    const terbit = !!t.penilaian.terbit_at, lewat = new Date() > t.batas_waktu;
    return { ...dasar, bisa_kumpul: n?.skor == null && (!lewat || t.terima_terlambat), pengumpulan: x && { dikumpulkan_at: x.dikumpulkan_at, terlambat: x.terlambat, catatan: x.catatan, file: x.file.map((y) => ({ id: y.file_id, nama: y.file.nama_asli })), umpan_balik: terbit ? x.umpan_balik : null }, skor: terbit && n?.skor != null ? Number(n.skor) : null };
  }),
  rute("POST /tugas", { peran: ["guru"], skema: isiTugas.extend({ pengajaran_id: z.uuid("Pilih kelas.") }) }, async (k) => {
    const g = await pastikanPengampu(k.p, k.isi.pengajaran_id);
    if (!g.semester.aktif) throw statusTakSesuai("Semester ini sudah lewat.");
    if (new Date(k.isi.batas_waktu) <= new Date()) throw isianSalah("batas_waktu", "Batas waktu harus di masa depan.");
    await milikku(k, k.isi.file_id, "tugas");
    const { dihitung, ...isi } = k.isi;
    return db.$transaction(async (tx) => {
      if (dihitung) await tx.pengajaran.update({ where: { id: g.id }, data: { selesai_at: null } });
      const p = await tx.penilaian.create({ data: { pengajaran_id: g.id, judul: isi.judul, kategori: "tugas", tanggal: tgl(hariIni(new Date(isi.batas_waktu))), dihitung } });
      return tx.tugas.create({ data: { ...isi, batas_waktu: new Date(isi.batas_waktu), penilaian_id: p.id } });
    });
  }),
  rute("PATCH /tugas/{id}", { peran: ["guru"], skema: isiTugas.omit({ dihitung: true, file_id: true }).partial() }, async (k) => {
    const t = await tugasMilik(k), b = k.isi.batas_waktu;
    if (b && new Date(b).getTime() !== t.batas_waktu.getTime() && new Date(b) <= new Date()) throw isianSalah("batas_waktu", "Batas waktu harus di masa depan.");
    await db.$transaction([db.tugas.update({ where: { id: t.id }, data: { ...k.isi, ...(b ? { batas_waktu: new Date(b) } : {}) } }), ...(k.isi.judul ? [db.penilaian.update({ where: { id: t.penilaian_id }, data: { judul: k.isi.judul } })] : [])]);
    return { tersimpan: true };
  }),
  rute("DELETE /tugas/{id}", { peran: ["guru"] }, async (k) => {
    const t = await tugasMilik(k);
    if (t._count.pengumpulan || (await db.nilai.count({ where: { penilaian_id: t.penilaian_id } }))) throw new Galat(409, "SUDAH_ADA_PENGUMPULAN", "Tugas yang sudah punya pengumpulan tidak bisa dihapus.");
    await db.$transaction([db.tugas.delete({ where: { id: t.id } }), db.penilaian.delete({ where: { id: t.penilaian_id } })]);
  }),
  rute("PUT /tugas/{id}/pengumpulan", { peran: ["murid"], skema: z.object({ file_id: z.array(z.uuid()).min(1, "Unggah minimal satu file.").max(5, "Paling banyak 5 file."), catatan: z.string().trim().max(1000).nullish() }) }, async (k) => {
    const t = await db.tugas.findFirst({ where: { id: k.param.id, pengajaran: { semester: { aktif: true }, ...(await terlihat(k.p)) } } }), murid_id = k.p.murid_id!, kini = new Date();
    if (!t) throw takDitemukan();
    if ((await db.nilai.findUnique({ where: { penilaian_id_murid_id: { penilaian_id: t.penilaian_id, murid_id } } }))?.skor != null) throw new Galat(409, "SUDAH_DINILAI", "Tugas ini sudah dinilai.");
    const terlambat = kini > t.batas_waktu;
    if (terlambat && !t.terima_terlambat) throw new Galat(409, "BATAS_WAKTU_LEWAT", "Batas waktu sudah lewat dan guru tidak menerima pengumpulan terlambat.");
    const ids = [...new Set(k.isi.file_id)];
    if ((await db.file.count({ where: { id: { in: ids }, pengunggah_id: k.p.id, tujuan: "pengumpulan" } })) !== ids.length) throw isianSalah("file_id", "Ada file yang tidak ditemukan. Unggah ulang.");
    await db.$transaction(async (tx) => {
      const x = await tx.pengumpulan.upsert({ where: { tugas_id_murid_id: { tugas_id: t.id, murid_id } }, create: { tugas_id: t.id, murid_id, dikumpulkan_at: kini, terlambat, catatan: k.isi.catatan ?? null }, update: { dikumpulkan_at: kini, terlambat, catatan: k.isi.catatan ?? null } });
      await tx.pengumpulan_file.deleteMany({ where: { pengumpulan_id: x.id } });
      await tx.pengumpulan_file.createMany({ data: ids.map((file_id) => ({ pengumpulan_id: x.id, file_id })) });
    });
    return { dikumpulkan_at: kini, terlambat };
  }),
  rute("GET /tugas/{id}/pengumpulan", { peran: ["guru", "kepala_sekolah"] }, async (k) => {
    const t = await db.tugas.findFirst({ where: { id: k.param.id, pengajaran: await terlihat(k.p) }, include: { pengajaran: { include: { semester: true } }, pengumpulan: { include: { file: { include: { file: true } } } }, penilaian: { include: { nilai: true } } } });
    if (!t) throw takDitemukan();
    return { data: (await anggotaKelas(t.pengajaran.kelas_id, acuan(t.pengajaran.semester))).map((a) => { const x = t.pengumpulan.find((y) => y.murid_id === a.murid_id), n = t.penilaian.nilai.find((y) => y.murid_id === a.murid_id); return { murid_id: a.murid_id, nomor_absen: a.nomor_absen, nama: a.murid.pengguna.nama, id: x?.id ?? null, status: x ? (x.terlambat ? "terlambat" : "terkumpul") : "belum", dikumpulkan_at: x?.dikumpulkan_at ?? null, catatan: x?.catatan ?? null, file: x?.file.map((y) => ({ id: y.file_id, nama: y.file.nama_asli })) ?? [], umpan_balik: x?.umpan_balik ?? "", skor: n?.skor == null ? null : Number(n.skor) }; }) };
  }),
  rute("PATCH /pengumpulan/{id}", { peran: ["guru"], skema: z.object({ skor: skorSah.nullable().optional(), umpan_balik: z.string().trim().max(1000, "Paling panjang 1.000 karakter.").optional(), alasan: z.string().trim().max(300).nullish() }) }, async (k) => {
    const x = await db.pengumpulan.findFirst({ where: { id: k.param.id, tugas: { pengajaran: { guru_id: k.p.pegawai_id! } } }, include: { tugas: { include: { penilaian: true, pengajaran: { include: { semester: true } } } } } });
    if (!x) throw takDitemukan();
    const g = x.tugas.pengajaran, l = await db.nilai.findUnique({ where: { penilaian_id_murid_id: { penilaian_id: x.tugas.penilaian_id, murid_id: x.murid_id } } });
    if (k.isi.skor !== undefined && (l?.skor == null ? null : Number(l.skor)) !== k.isi.skor) await pastikanTerbuka([x.murid_id], g.semester, g.id);
    await db.$transaction(async (tx) => {
      if (k.isi.umpan_balik !== undefined) await tx.pengumpulan.update({ where: { id: x.id }, data: { umpan_balik: k.isi.umpan_balik || null } });
      if (k.isi.skor !== undefined) await simpanSkor(tx, k, x.tugas.penilaian, [{ murid_id: x.murid_id, skor: k.isi.skor }], k.isi.alasan);
    });
    return { tersimpan: true };
  }),
];
export { catat };
