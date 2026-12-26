/** Membaca hasil pg_dump -Fc dari masukan, mengenkripsinya, lalu menyimpannya bersama file unggahan. Dipanggil skrip/backup.sh. */
import { buffer } from "node:stream/consumers";
import { backup, sandiBackup } from "../src/fitur/cadangan";
import { db } from "../src/fitur/inti/db";
import { penyimpanan, pilihPenyimpanan } from "../src/fitur/inti/penyimpanan";

const tujuan = pilihPenyimpanan("BACKUP_", process.env.BACKUP_DIREKTORI);
if (!tujuan) throw new Error("Isi BACKUP_S3_ENDPOINT atau BACKUP_DIREKTORI");
if (!process.env.BACKUP_S3_ENDPOINT) console.warn("Peringatan: backup disimpan di server yang sama. Kalau servernya rusak, backup ikut hilang.");
console.log("Backup selesai:", await backup(await buffer(process.stdin), penyimpanan(), tujuan, sandiBackup()));
await db.$disconnect();
