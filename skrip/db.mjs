// PostgreSQL lokal untuk pengembangan. Data disimpan di .data/pg. Hentikan dengan Ctrl+C.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
const url = new URL(process.env.DATABASE_URL ?? (process.loadEnvFile(".env"), process.env.DATABASE_URL));
const pg = new EmbeddedPostgres({
  databaseDir: "./.data/pg", user: url.username, password: decodeURIComponent(url.password),
  port: Number(url.port), persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {},
});
const baru = !existsSync("./.data/pg/PG_VERSION");
if (baru) await pg.initialise();
await pg.start();
for (const nama of [url.pathname.slice(1), url.pathname.slice(1) + "_test"]) await pg.createDatabase(nama).catch(() => {});
console.log(`PostgreSQL siap di port ${url.port}`);
const henti = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", henti); process.on("SIGTERM", henti);
