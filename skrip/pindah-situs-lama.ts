/** Menyalin berita, pengumuman, dan galeri dari situs lama (KNT-04). Aman diulang: yang sudah ada dilewati. */
import { dataSekolah } from "../prisma/data-sekolah";
import { db } from "../src/fitur/inti/db";
import { iso, tambahHari, tgl } from "../src/fitur/inti/waktu";
import { simpanFile } from "../src/fitur/tugas";

const B = process.env.SITUS_LAMA ?? "https://sman1cikeusal.sch.id";
const ambil = async (u: string) => { const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 pemindahan-situs" }, signal: AbortSignal.timeout(40_000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
const teks = (h: string) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "\n- ").replace(/<\/(p|div|h\d|ul|ol|tr)>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&#0?39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, "-").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/[\u200b\u200e\ufeff]/g, "").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const BULAN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], SAMA: Record<string, string> = { mei: "may", agu: "aug", okt: "oct", des: "dec" };
function tanggal(h: string) { const m = teks(h).match(/(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})/); if (!m) return null; const b = m[2].toLowerCase(), i = BULAN.indexOf(SAMA[b] ?? b); return i < 0 ? null : `${m[3]}-${String(i + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
async function daftar(jenis: "berita" | "pengumuman") {
  const slug = new Set<string>();
  for (let n = 1; n < 30; n++) { const h = await (await ambil(`${B}/${jenis}.php?page=${n}`)).text(), a = slug.size; for (const m of h.matchAll(new RegExp(`${jenis}-detail\\.php\\?slug=([^"&#]+)`, "g"))) slug.add(m[1]); if (slug.size === a || !h.includes(`?page=${n + 1}`)) break; }
  return [...slug];
}
async function rinci(jenis: string, slug: string) {
  const h = await (await ambil(`${B}/${jenis}-detail.php?slug=${slug}`)).text(), a = h.indexOf('class="news-content"');
  if (a < 0) throw new Error(`Isi ${slug} tidak ditemukan`);
  const mulai = h.indexOf(">", a) + 1, akhir = [h.indexOf("Bagikan Artikel", mulai), h.indexOf("Bagikan Pengumuman", mulai), h.indexOf("share", mulai), h.indexOf("<!--", mulai)].filter((x) => x > 0), judul = teks(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? slug);
  return { judul, isi: teks(h.slice(mulai, Math.min(...akhir)).replace(/<[^>]*$/, "")), tanggal: tanggal(h.slice(h.indexOf('class="news-meta'), mulai)) ?? iso(new Date()), gambar: [...h.slice(0, mulai + 4000).matchAll(/src="([^"]+\/uploads\/(?:berita|pengumuman)\/[^"]+)"/g)][0]?.[1] };
}
const foto = async (u: string) => (await simpanFile(Buffer.from(await (await ambil(u)).arrayBuffer()), decodeURIComponent(u.split("/").pop()!), "publik", null, ["jpg", "png", "webp"])).id;

await dataSekolah();
const hitung = { berita: 0, pengumuman: 0, foto: 0, gagal: [] as string[] };
for (const slug of await daftar("berita")) try {
  if (await db.berita.count({ where: { slug } })) continue;
  const b = await rinci("berita", slug), g = b.gambar ? await foto(b.gambar) : null;
  await db.berita.create({ data: { slug, judul: b.judul, isi: b.isi, ringkasan: b.isi.replace(/\s+/g, " ").slice(0, 180).replace(/\s\S*$/, "") + "…", gambar_file_id: g, teks_alternatif: g ? `Gambar berita: ${b.judul}`.slice(0, 200) : null, izin_foto: true, status: "terbit", terbit_at: new Date(`${b.tanggal}T03:00:00Z`) } }); hitung.berita++;
} catch (e) { hitung.gagal.push(`berita ${slug}: ${(e as Error).message}`); }
for (const slug of await daftar("pengumuman")) try {
  if (await db.pengumuman.count({ where: { slug } })) continue;
  const p = await rinci("pengumuman", slug);
  await db.pengumuman.create({ data: { slug, judul: p.judul, isi: p.isi, sasaran: "publik", mulai: tgl(p.tanggal), selesai: tgl(tambahHari(p.tanggal, 30)) } }); hitung.pengumuman++;
} catch (e) { hitung.gagal.push(`pengumuman ${slug}: ${(e as Error).message}`); }
if (!(await db.galeri.count())) for (let n = 1, lama = -1; n < 30 && lama !== hitung.foto; n++) { lama = hitung.foto;
  const h = await (await ambil(`${B}/galeri.php?page=${n}`)).text();
  for (const m of h.matchAll(/<img src="([^"]+\/uploads\/galeri\/[^"]+)"\s+alt="([^"]*)"\s+class="gallery-image"/g)) try { const nama = teks(m[2]).replace(/\s+/g, " "); if (await db.file.count({ where: { nama_asli: m[1].split("/").pop()! } })) continue; await db.galeri.create({ data: { file_id: await foto(m[1]), keterangan: /^IMG/.test(nama) ? "Latihan dasar kepemimpinan siswa" : nama, teks_alternatif: /^IMG/.test(nama) ? "Foto kegiatan latihan dasar kepemimpinan siswa" : `Foto kegiatan: ${nama}`, urutan: hitung.foto } }); hitung.foto++; } catch (e) { hitung.gagal.push(`foto ${m[1]}: ${(e as Error).message}`); }
}
console.log(hitung); await db.$disconnect();
