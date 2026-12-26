/** Dijalankan Vercel sebelum build produksi: membuat tabel lewat migrasi, mengisi data dasar sekolah, dan membuat bucket pribadi untuk file. Aman dijalankan berulang. */
import { execSync } from "node:child_process";
const e = process.env;
// Pratinjau tidak boleh mengubah database yang sedang dipakai.
if (e.VERCEL_ENV !== "production") { console.log("Bukan pemasangan produksi, database tidak disentuh."); process.exit(0); }
if (!e.POSTGRES_URL_NON_POOLING && !e.DATABASE_URL) throw new Error("Sambungan Supabase belum ada di proyek Vercel ini.");
console.log(`Lokasi database: ${(e.POSTGRES_POOLER_HOST ?? "").match(/aws-\d+-([a-z0-9-]+)\.pooler/)?.[1] ?? "tidak diketahui"}, lokasi server: ${e.VERCEL_REGION ?? "sesuai vercel.json"}`);
execSync("npx prisma migrate deploy", { stdio: "inherit" });
execSync("node --import tsx prisma/isi-dasar.ts", { stdio: "inherit" });
const alamat = e.SUPABASE_URL?.replace(/\/$/, ""), kunci = e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY, id = e.SUPABASE_BUCKET || "berkas";
if (!alamat || !kunci) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum ada.");
const kepala = { apikey: kunci, Authorization: `Bearer ${kunci}`, "Content-Type": "application/json" }, isi = JSON.stringify({ id, name: id, public: false, file_size_limit: 20 * 1024 * 1024 });
const ada = await fetch(`${alamat}/storage/v1/bucket/${id}`, { headers: kepala });
if (ada.ok) { if ((await ada.json()).public) throw new Error(`Bucket ${id} terbuka untuk umum. Jadikan pribadi dulu.`); console.log(`Bucket ${id} siap.`); }
else { const r = await fetch(`${alamat}/storage/v1/bucket`, { method: "POST", headers: kepala, body: isi }); if (!r.ok) throw new Error(`Bucket gagal dibuat: ${r.status}`); console.log(`Bucket ${id} dibuat, pribadi.`); }
