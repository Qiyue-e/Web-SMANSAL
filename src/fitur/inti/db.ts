import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { alamatDb, koneksi } from "./koneksi";

// Prisma mengirim waktu dalam UTC tanpa zona. Sesi database harus UTC juga supaya tidak bergeser 7 jam di server berzona WIB.
// Kunci QR absensi juga hanya dibaca oleh qr-absensi.ts.
// NIK tidak ikut terbaca kecuali diminta dengan `omit: { nik: false }`, supaya tidak terbawa ke daftar kelas, rapor, atau log perubahan.
const buat = () => new PrismaClient({ adapter: new PrismaPg(koneksi(alamatDb())), omit: { murid: { nik: true }, pegawai: { nik: true }, pertemuan: { qr_rahasia: true } } });
type Db = ReturnType<typeof buat>;
const g = globalThis as unknown as { prisma?: Db };
export const db = g.prisma ?? buat();
if (process.env.NODE_ENV !== "production") g.prisma = db;

export type Tx = Omit<Db, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;
