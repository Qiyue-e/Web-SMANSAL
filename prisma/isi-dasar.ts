/** Mengisi identitas sekolah, mata pelajaran, dan area sekolah kalau belum ada. Tidak menimpa perubahan staf, jadi aman dijalankan setiap pemasangan. */
import { db } from "../src/fitur/inti/db";
import { dataSekolah } from "./data-sekolah";
await dataSekolah();
console.log("Data dasar sekolah siap.");
await db.$disconnect();
