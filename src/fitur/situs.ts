import { revalidatePath } from "next/cache";
import { z } from "zod";
import { anggotaPada } from "./hak";
import type { Pengguna } from "./inti/sesi";
import { cekVersi, Galat, isianSalah, takDitemukan } from "./inti/galat";
import { catat, db, halaman, rute, SEMUA, type Rute } from "./inti/rute";
import { hariIni, tgl } from "./inti/waktu";
import { pengaturan } from "./pengaturan";

export const urlFile = (id?: string | null) => (id ? `/api/publik/file/${id}` : null);
const segarkan = () => { try { revalidatePath("/", "layout"); } catch { /* di luar Next.js, misalnya saat test */ } };
const slugkan = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90) || "tanpa-judul";
async function slugBaru(judul: string, tabel: "berita" | "pengumuman") {
  const dasar = slugkan(judul);
  for (let i = 1; ; i++) { const s = i === 1 ? dasar : `${dasar}-${i}`; if (!(tabel === "berita" ? await db.berita.count({ where: { slug: s } }) : await db.pengumuman.count({ where: { slug: s } }))) return s; }
}
const isiBerita = z.object({ judul: z.string().trim().min(5, "Isi judul, minimal 5 karakter.").max(200), ringkasan: z.string().trim().min(10, "Isi ringkasan, minimal 10 karakter.").max(300), isi: z.string().trim().min(20, "Isi berita, minimal 20 karakter.").max(30000), gambar_file_id: z.uuid().nullish(), teks_alternatif: z.string().trim().max(200).nullish(), izin_foto: z.boolean().default(false), status: z.enum(["draf", "terbit"]).default("draf") });
function cekTerbit(b: { status: string; gambar_file_id?: string | null; teks_alternatif?: string | null; izin_foto: boolean }) {
  if (b.status !== "terbit") return;
  if (!b.gambar_file_id) throw isianSalah("gambar_file_id", "Tambahkan gambar utama sebelum menerbitkan.");
  if (!b.teks_alternatif) throw isianSalah("teks_alternatif", "Isi teks alternatif gambar sebelum menerbitkan.");
  if (!b.izin_foto) throw isianSalah("izin_foto", "Pastikan orang tua/wali murid yang terlihat jelas sudah memberi izin, atau tidak ada wajah murid di foto ini.");
}
const isiPengumuman = z.object({ judul: z.string().trim().min(3, "Isi judul.").max(200), isi: z.string().trim().min(5, "Isi pengumuman.").max(10000), sasaran: z.enum(["publik", "semua", "peran", "kelas"]), peran: z.enum(["murid", "guru", "staf", "kepala_sekolah"]).nullish(), kelas_id: z.uuid().nullish(), mulai: z.iso.date("Isi tanggal mulai."), selesai: z.iso.date("Isi tanggal selesai.") })
  .refine((p) => p.selesai >= p.mulai, { path: ["selesai"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." })
  .refine((p) => p.sasaran !== "peran" || p.peran, { path: ["peran"], message: "Pilih peran." }).refine((p) => p.sasaran !== "kelas" || p.kelas_id, { path: ["kelas_id"], message: "Pilih kelas." });
const dataPengumuman = (p: z.output<typeof isiPengumuman>) => ({ ...p, peran: p.sasaran === "peran" ? p.peran! : null, kelas_id: p.sasaran === "kelas" ? p.kelas_id! : null, mulai: tgl(p.mulai), selesai: tgl(p.selesai) });

export async function pengumumanUntuk(p: Pengguna) {
  const d = tgl(hariIni());
  const kelas = p.murid_id ? (await db.anggota_kelas.findMany({ where: { murid_id: p.murid_id, ...anggotaPada(d) } })).map((a) => a.kelas_id) : p.pegawai_id && p.peran === "guru" ? (await db.kelas.findMany({ where: { tahun_ajaran: { aktif: true }, OR: [{ wali_kelas_id: p.pegawai_id }, { pengajaran: { some: { guru_id: p.pegawai_id, semester: { aktif: true } } } }] } })).map((x) => x.id) : [];
  return db.pengumuman.findMany({ where: { mulai: { lte: d }, selesai: { gte: d }, OR: [{ sasaran: { in: ["publik", "semua"] } }, { sasaran: "peran", peran: p.peran }, { sasaran: "kelas", ...(p.peran === "kepala_sekolah" ? {} : { kelas_id: { in: kelas } }) }] }, orderBy: { mulai: "desc" }, take: 20 });
}
export const beritaPublik = (n: number, lewati = 0) => db.berita.findMany({ where: { status: "terbit" }, orderBy: { terbit_at: "desc" }, take: n, skip: lewati });
export const pengumumanPublik = (n: number, lewati = 0) => db.pengumuman.findMany({ where: { sasaran: "publik", mulai: { lte: tgl(hariIni()) } }, orderBy: { mulai: "desc" }, take: n, skip: lewati });
export async function areaSekolah() {
  const a = await db.area_sekolah.findMany(), urut = ["Kelas", "Perpustakaan", "Lab", "Lapangan"];
  return a.sort((x, y) => urut.indexOf(x.kode) - urut.indexOf(y.kode)).map((x) => ({ kode: x.kode, nama: x.nama, deskripsi: x.deskripsi, foto_file_id: x.foto_file_id, foto: urlFile(x.foto_file_id) }));
}

export const ruteSitus: Rute[] = [
  rute("GET /publik/situs", { peran: "publik" }, async () => { const { id: _, format_nomor_surat: _f, tautan_layanan, ...p } = await pengaturan(); return { ...p, tautan_layanan: tautan_layanan.filter((t) => t.untuk === "publik"), area: await areaSekolah() }; }),
  rute("GET /publik/berita", { peran: "publik" }, async (k) => { const h = halaman({ per_halaman: "9", ...k.q }); return { total: await db.berita.count({ where: { status: "terbit" } }), data: (await beritaPublik(h.take, h.skip)).map((b) => ({ judul: b.judul, slug: b.slug, ringkasan: b.ringkasan, gambar: urlFile(b.gambar_file_id), teks_alternatif: b.teks_alternatif, terbit_at: b.terbit_at })) }; }),
  rute("GET /publik/berita/{slug}", { peran: "publik" }, async (k) => { const b = await db.berita.findFirst({ where: { slug: k.param.slug, status: "terbit" } }); if (!b) throw takDitemukan(); return { judul: b.judul, slug: b.slug, ringkasan: b.ringkasan, isi: b.isi, gambar: urlFile(b.gambar_file_id), teks_alternatif: b.teks_alternatif, terbit_at: b.terbit_at }; }),
  rute("GET /publik/pengumuman", { peran: "publik" }, async (k) => { const h = halaman(k.q); return { data: (await pengumumanPublik(h.take, h.skip)).map((p) => ({ judul: p.judul, slug: p.slug, isi: p.isi, mulai: p.mulai })) }; }),
  rute("GET /publik/galeri", { peran: "publik" }, async () => ({ data: (await db.galeri.findMany({ orderBy: [{ urutan: "asc" }, { dibuat_at: "desc" }] })).map((g) => ({ id: g.id, foto: urlFile(g.file_id), keterangan: g.keterangan, teks_alternatif: g.teks_alternatif })) })),
  rute("GET /berita", { peran: ["staf"] }, async (k) => ({ total: await db.berita.count(), data: await db.berita.findMany({ orderBy: [{ status: "asc" }, { terbit_at: "desc" }], ...halaman(k.q) }) })),
  rute("POST /berita", { peran: ["staf"], skema: isiBerita }, async (k) => {
    cekTerbit(k.isi);
    const b = await db.berita.create({ data: { ...k.isi, slug: await slugBaru(k.isi.judul, "berita"), penulis_id: k.p.id, terbit_at: k.isi.status === "terbit" ? new Date() : null } });
    segarkan(); return b;
  }),
  rute("PATCH /berita/{id}", { peran: ["staf"], skema: isiBerita.partial().extend({ diubah_at: z.string().optional() }) }, async (k) => {
    const b = await db.berita.findUnique({ where: { id: k.param.id } });
    if (!b) throw takDitemukan();
    const { diubah_at, ...isi } = k.isi;
    cekVersi(b.diubah_at, diubah_at); cekTerbit({ ...b, ...isi });
    const x = await db.berita.update({ where: { id: b.id }, data: { ...isi, ...(isi.status === "terbit" && !b.terbit_at ? { terbit_at: new Date() } : {}) } });
    segarkan(); return x;
  }),
  rute("DELETE /berita/{id}", { peran: ["staf"] }, async (k) => { const b = await db.berita.delete({ where: { id: k.param.id } }); await catat(db, k, { aksi: "hapus", tabel: "berita", baris_id: b.id, sebelum: { judul: b.judul } }); segarkan(); }),
  rute("GET /galeri", { peran: ["staf"] }, async () => ({ data: await db.galeri.findMany({ orderBy: [{ urutan: "asc" }, { dibuat_at: "desc" }] }) })),
  rute("POST /galeri", { peran: ["staf"], skema: z.object({ file_id: z.uuid("Pilih foto."), keterangan: z.string().trim().min(3, "Isi keterangan.").max(200), teks_alternatif: z.string().trim().min(3, "Isi teks alternatif.").max(200), izin_foto: z.literal(true, "Pastikan orang tua/wali murid yang terlihat jelas sudah memberi izin.") }) }, async (k) => {
    if (!(await db.file.findFirst({ where: { id: k.isi.file_id, tujuan: "publik" } }))) throw isianSalah("file_id", "Foto tidak ditemukan. Unggah ulang.");
    const { izin_foto: _, ...isi } = k.isi, g = await db.galeri.create({ data: isi }); segarkan(); return g;
  }),
  rute("PATCH /galeri/{id}", { peran: ["staf"], skema: z.object({ keterangan: z.string().trim().min(3).max(200), teks_alternatif: z.string().trim().min(3).max(200), urutan: z.number().int().min(0).max(9999) }).partial() }, async (k) => { const g = await db.galeri.update({ where: { id: k.param.id }, data: k.isi }); segarkan(); return g; }),
  rute("DELETE /galeri/{id}", { peran: ["staf"] }, async (k) => { await db.galeri.delete({ where: { id: k.param.id } }); segarkan(); }),
  rute("PATCH /situs", { peran: ["staf"], skema: z.object({ sejarah: z.string().trim().max(10000), visi: z.string().trim().max(1000), misi: z.string().trim().max(3000), alamat: z.string().trim().min(5).max(300), telepon: z.string().trim().max(30), email: z.email("Tulis email yang benar."), jam_layanan: z.string().trim().max(200), tautan_layanan: z.array(z.object({ nama: z.string().trim().min(2, "Isi nama tautan.").max(40), url: z.url({ protocol: /^https?$/, error: "Tautan harus diawali http:// atau https://" }), untuk: z.enum(["publik", "pegawai"]) })).max(20) }).partial() }, async (k) => { const s = await db.pengaturan_sekolah.update({ where: { id: 1 }, data: k.isi }); await catat(db, k, { aksi: "ubah", tabel: "situs", sesudah: Object.keys(k.isi) }); segarkan(); return s; }),
  rute("PATCH /area/{kode}", { peran: ["staf"], skema: z.object({ nama: z.string().trim().min(2).max(60), deskripsi: z.string().trim().min(10).max(200, "Paling panjang 200 karakter."), foto_file_id: z.uuid().nullable() }).partial() }, async (k) => {
    if (k.isi.foto_file_id && !(await db.file.findFirst({ where: { id: k.isi.foto_file_id, tujuan: "publik" } }))) throw isianSalah("foto_file_id", "Foto tidak ditemukan.");
    const a = await db.area_sekolah.update({ where: { kode: k.param.kode }, data: k.isi }); segarkan(); return a;
  }),
  rute("GET /pengumuman", { peran: SEMUA }, async (k) => ({ data: k.p.peran === "staf" ? await db.pengumuman.findMany({ orderBy: { mulai: "desc" }, include: { kelas: { select: { nama: true } } }, ...halaman({ per_halaman: "100", ...k.q }) }) : await pengumumanUntuk(k.p) })),
  rute("POST /pengumuman", { peran: ["staf"], skema: isiPengumuman }, async (k) => { const p = await db.pengumuman.create({ data: { ...dataPengumuman(k.isi), pembuat_id: k.p.id, slug: k.isi.sasaran === "publik" ? await slugBaru(k.isi.judul, "pengumuman") : null } }); segarkan(); return p; }),
  rute("PATCH /pengumuman/{id}", { peran: ["staf"], skema: isiPengumuman }, async (k) => { const l = await db.pengumuman.findUnique({ where: { id: k.param.id } }); if (!l) throw takDitemukan(); const p = await db.pengumuman.update({ where: { id: l.id }, data: { ...dataPengumuman(k.isi), ...(k.isi.sasaran === "publik" && !l.slug ? { slug: await slugBaru(k.isi.judul, "pengumuman") } : {}) } }); segarkan(); return p; }),
  rute("DELETE /pengumuman/{id}", { peran: ["staf"] }, async (k) => { await db.pengumuman.delete({ where: { id: k.param.id } }); segarkan(); }),
  rute("GET /pengaturan", { peran: ["staf"] }, () => pengaturan()),
  rute("PATCH /pengaturan", { peran: ["staf"], skema: z.object({ nama: z.string().trim().min(3).max(100), npsn: z.string().regex(/^\d{8}$/, "NPSN berisi 8 angka."), logo_file_id: z.uuid().nullable(), format_nomor_surat: z.string().trim().max(60).includes("{urutan}", "Format harus memuat {urutan}.").includes("{tahun}", "Format harus memuat {tahun}.") }).partial() }, async (k) => {
    const lama = await pengaturan(), s = await db.pengaturan_sekolah.update({ where: { id: 1 }, data: k.isi });
    await catat(db, k, { aksi: "ubah", tabel: "pengaturan_sekolah", sebelum: { nama: lama.nama, npsn: lama.npsn, format_nomor_surat: lama.format_nomor_surat }, sesudah: k.isi }); segarkan(); return s;
  }),
];
export { Galat };
