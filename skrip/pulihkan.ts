/** Memulihkan backup. `db 2026-12-25` menulis hasil pg_dump ke keluaran, `file` mengembalikan file unggahan yang hilang. */
import { ambilDump, pulihkanFile, sandiBackup } from "../src/fitur/cadangan";
import { db } from "../src/fitur/inti/db";
import { penyimpanan, pilihPenyimpanan } from "../src/fitur/inti/penyimpanan";

const [apa, tanggal] = process.argv.slice(2), asal = pilihPenyimpanan("BACKUP_", process.env.BACKUP_DIREKTORI);
if (!asal) throw new Error("Isi BACKUP_S3_ENDPOINT atau BACKUP_DIREKTORI");
if (apa === "db" && /^\d{4}-\d\d-\d\d$/.test(tanggal ?? "")) { const b = await ambilDump(asal, sandiBackup(), tanggal); await new Promise<void>((s, g) => process.stdout.write(b, (e) => (e ? g(e) : s()))); }
else if (apa === "file") console.log(await pulihkanFile(asal, penyimpanan(), sandiBackup()));
else { console.error("Pakai: npm run --silent pulihkan -- db TTTT-BB-HH > db.dump, atau npm run pulihkan -- file"); process.exitCode = 1; }
await db.$disconnect();
