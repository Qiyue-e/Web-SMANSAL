/** Menyalin seluruh isi database di komputer ini ke database online yang masih kosong. Struktur tabelnya harus sudah dibuat lewat migrasi.
 *  Alamat tujuan dibaca dari DATABASE_TUJUAN di .env.online, supaya kata sandinya tidak pernah diketik di perintah. */
import { existsSync } from "node:fs";
import pg from "pg";
import { koneksi } from "../src/fitur/inti/koneksi";
import { disk, supabase } from "../src/fitur/inti/penyimpanan";

if (existsSync(".env.online")) process.loadEnvFile(".env.online");
const tujuan = process.env.DATABASE_TUJUAN;
if (!tujuan) { console.error("Isi DATABASE_TUJUAN di file .env.online dulu."); process.exit(1); }
if (tujuan === process.env.DATABASE_URL) { console.error("Tujuan sama dengan database asal."); process.exit(1); }
const a = new pg.Client(koneksi(process.env.DATABASE_URL!)), b = new pg.Client(koneksi(tujuan)), q = (s: string) => `"${s}"`;
await a.connect(); await b.connect();
try {
  // Sesi login, token, dan kunci QR tidak ikut disalin.
  const LEWATI = new Set(["_prisma_migrations", "sesi_login", "token_reset", "percobaan_login", "kejadian"]);
  // Tabel ini diisi otomatis saat pemasangan, jadi isinya diganti. Selama belum ada akun, belum ada pekerjaan siapa pun yang hilang.
  const BAWAAN = new Set(["jam_sekolah", "pengaturan_sekolah", "mata_pelajaran", "area_sekolah"]);
  const tabel = (await a.query("SELECT table_name t, array_agg(column_name::text ORDER BY ordinal_position) k, array_agg(udt_name::text ORDER BY ordinal_position) u FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') GROUP BY 1")).rows.filter((x) => !LEWATI.has(x.t)) as { t: string; k: string[]; u: string[] }[];
  for (const { t } of tabel) if (!BAWAAN.has(t) && (await b.query(`SELECT 1 FROM public.${q(t)} LIMIT 1`)).rowCount) throw new Error(`Tabel ${t} di tujuan sudah berisi. Tidak ada yang disalin.`);
  // Tabel yang dirujuk disalin lebih dulu.
  const rujuk = (await a.query("SELECT conrelid::regclass::text anak, confrelid::regclass::text induk FROM pg_constraint WHERE contype = 'f'")).rows.map((x) => [x.anak.replaceAll('"', ""), x.induk.replaceAll('"', "")]);
  const urut: typeof tabel = [], sisa = new Map(tabel.map((x) => [x.t, x]));
  while (sisa.size) { const siap = [...sisa.values()].filter((x) => rujuk.every(([c, p]) => c !== x.t || p === x.t || !sisa.has(p))); if (!siap.length) throw new Error(`Rujukan melingkar: ${[...sisa.keys()]}`); for (const x of siap) { urut.push(x); sisa.delete(x.t); } }
  await b.query("BEGIN");
  for (const t of BAWAAN) await b.query(`DELETE FROM public.${q(t)}`);
  for (const { t, k } of urut) {
    let n = 0; const kolom = k.map(q).join(", ");
    for (let batas = 2000; ; n += batas) {
      const r = await a.query(`SELECT coalesce(json_agg(to_jsonb(x)), '[]')::text j, count(*)::int n FROM (SELECT * FROM public.${q(t)} ORDER BY ctid LIMIT ${batas} OFFSET ${n}) x`);
      if (r.rows[0].n) await b.query(`INSERT INTO public.${q(t)} (${kolom}) SELECT ${kolom} FROM json_populate_recordset(null::public.${q(t)}, $1::json)`, [r.rows[0].j]);
      if (r.rows[0].n < batas) { n += r.rows[0].n; break; }
    }
    if (n) console.log(`${t}: ${n}`);
  }
  if (urut.some((x) => x.t === "pertemuan")) await b.query("UPDATE public.pertemuan SET qr_rahasia = NULL, qr_sampai = NULL WHERE qr_rahasia IS NOT NULL");
  for (const x of (await b.query("SELECT table_name t, column_name k FROM information_schema.columns WHERE table_schema = 'public' AND column_default LIKE 'nextval%'")).rows) await b.query(`SELECT setval(pg_get_serial_sequence($1, $2), coalesce((SELECT max(${q(x.k)}) FROM public.${q(x.t)}), 0) + 1, false)`, [`public.${q(x.t)}`, x.k]);
  await b.query("COMMIT"); console.log("Isi database selesai disalin.");
  const { SUPABASE_URL: alamat, SUPABASE_SECRET_KEY: kunci } = process.env;
  if (!alamat || !kunci) console.log("File unggahan belum disalin. Isi SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.online untuk menyalinnya.");
  else { const dari = disk(process.env.DIREKTORI_FILE || ".data/berkas"), ke = supabase({ alamat, kunci, bucket: process.env.SUPABASE_BUCKET || "berkas" }); let n = 0, hilang = 0; for (const f of (await a.query("SELECT kunci, tipe FROM file")).rows) { const isi = await dari.ambil(f.kunci); if (isi) { await ke.simpan(f.kunci, isi, f.tipe); n++; } else hilang++; } console.log(`File disalin: ${n}, tidak ditemukan di komputer ini: ${hilang}`); }
} catch (e) { await b.query("ROLLBACK").catch(() => {}); console.error("Gagal:", (e as Error).message); process.exitCode = 1; } finally { await a.end(); await b.end(); }
