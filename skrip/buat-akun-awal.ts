/** Membuat akun staf pertama atau mengganti akun kepala sekolah (AKN-01).
 *  npm run buat-akun-awal -- staf "Nama" email@sekolah    atau    npm run buat-akun-awal -- kepala_sekolah "Nama" email@sekolah NIP */
import { dataSekolah } from "../prisma/data-sekolah";
import { db } from "../src/fitur/inti/db";
import { hashSandi, sandiAwal } from "../src/fitur/inti/sesi";

const [peran, nama, email, nip] = process.argv.slice(2);
if ((peran !== "staf" && peran !== "kepala_sekolah") || !nama || !email?.includes("@")) { console.error('Pakai: npm run buat-akun-awal -- staf|kepala_sekolah "Nama lengkap" email [NIP]'); process.exit(1); }
await dataSekolah();
const sandi = sandiAwal(), hash_sandi = await hashSandi(sandi);
await db.$transaction(async (tx) => {
  if (peran === "kepala_sekolah") {
    const lama = await tx.pengguna.findMany({ where: { peran, aktif: true } });
    await tx.pengguna.updateMany({ where: { peran, aktif: true }, data: { aktif: false } });
    await tx.sesi_login.deleteMany({ where: { pengguna_id: { in: lama.map((l) => l.id) } } });
    for (const l of lama) console.log(`Akun kepala sekolah lama dinonaktifkan: ${l.nama}`);
  }
  const u = await tx.pengguna.create({ data: { peran, nama, login_id: email.toLowerCase(), hash_sandi } });
  await tx.pegawai.create({ data: { pengguna_id: u.id, nip: nip ?? null, jabatan: peran === "staf" ? "Staf tata usaha" : "Kepala sekolah" } });
  await tx.log_perubahan.create({ data: { aksi: "buat_akun_server", tabel: "pengguna", baris_id: u.id, sesudah: { peran, nama } } });
});
console.log(`Akun ${peran} dibuat untuk ${nama}.\nEmail: ${email}\nKata sandi awal (hanya tampil sekali): ${sandi}`);
await db.$disconnect();
