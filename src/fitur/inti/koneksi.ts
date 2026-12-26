/** Alamat database. Di Vercel alamatnya diisi otomatis oleh sambungan Supabase (POSTGRES_*). */
export const alamatDb = () => process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL || "";
/** Migrasi butuh koneksi yang tidak lewat pooler transaksi. */
export const alamatMigrasi = () => process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING || alamatDb();

/** Pengaturan koneksi untuk node-postgres. */
export function koneksi(alamat: string) {
  if (!/\.supabase\.(co|com)[:/]/.test(alamat)) return { connectionString: alamat, max: 20, options: "-c timezone=UTC" };
  // Pooler Supabase tidak menerima pengaturan sesi, dan zona waktu bawaannya sudah UTC. Koneksinya sedikit karena setiap salinan server punya kumpulan sendiri.
  // Sertifikat Supabase ditandatangani CA miliknya. Isi SUPABASE_CA (dari Database Settings) supaya identitas server ikut diperiksa, bukan hanya dienkripsi.
  // Koneksi yang basi setelah server tertidur dihentikan setelah 20 detik, bukan dibiarkan menggantung.
  const u = new URL(alamat), ca = process.env.SUPABASE_CA?.replaceAll("\\n", "\n"); u.search = "";
  return { connectionString: u.href, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 15_000, keepAlive: true, query_timeout: 20_000, ssl: ca ? { ca } : { rejectUnauthorized: false } };
}
