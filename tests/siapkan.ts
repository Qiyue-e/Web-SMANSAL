/** Mengosongkan database uji, menjalankan migrasi, lalu mengisi data contoh. */
import { execSync } from "node:child_process";
import pg from "pg";
export default async function () {
  process.loadEnvFile(".env");
  const u = new URL(process.env.DATABASE_URL!); u.pathname += "_test";
  if (!u.pathname.endsWith("_test")) throw new Error("Bukan database uji");
  const c = new pg.Client({ connectionString: u.href }); await c.connect();
  await c.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public"); await c.end();
  const env = { ...process.env, DATABASE_URL: u.href, NODE_ENV: "test" as const };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("node --import tsx prisma/seed.ts", { env, stdio: "pipe" });
}
