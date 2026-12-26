import { z } from "zod";
import { catat, db, rute, type Rute } from "./inti/rute";
import { hariIni, tgl } from "./inti/waktu";
import { hapusFile } from "./tugas";

/** Masa simpan data (PRV-04, PRD 10.2). Setiap jenis punya cara menghitung dan cara menghapus dengan syarat yang sama. */
const hari = (n: number) => new Date(Date.now() - n * 86400_000);
/** Tanggal yang sama, n tahun lalu. 29 Februari menjadi 1 Maret. */
const tahunLalu = (n: number) => { const d = tgl(hariIni()); d.setUTCFullYear(d.getUTCFullYear() - n); return d; };
const keluar = (tahun: number) => ({ status: { in: ["lulus", "pindah", "keluar"] as ("lulus" | "pindah" | "keluar")[] }, tanggal_status: { lt: tahunLalu(tahun) } });
const KONTAK = () => ({ ...keluar(1), OR: [{ alamat: { not: null } }, { no_hp: { not: null } }, { telepon_wali: { not: "" } }, { foto_file_id: { not: null } }] });
const lama3 = () => ({ murid: keluar(3) });

/** Termasuk unggahan yang tidak jadi dikumpulkan atau sudah diganti, karena tidak lagi terhubung ke tugas mana pun. */
const fileTugas = () => db.file.findMany({ where: { tujuan: "pengumpulan", OR: [{ pengumpulan: { some: {}, every: { pengumpulan: { tugas: { pengajaran: { semester: { tahun_ajaran: { selesai: { lt: tahunLalu(1) } } } } } } } } }, { pengumpulan: { none: {} }, dibuat_at: { lt: hari(365) } }] }, select: { id: true, kunci: true } });
async function fileIzin() {
  const t = await db.tahun_ajaran.findFirst({ where: { aktif: true } });
  if (!t) return [];
  const dipakai = await db.izin_murid.findMany({ where: { file_id: { not: null }, selesai: { gte: t.mulai } }, select: { file_id: true } });
  return db.file.findMany({ where: { tujuan: "izin", dibuat_at: { lt: t.mulai }, id: { notIn: dipakai.map((x) => x.file_id!) } }, select: { id: true, kunci: true } });
}
async function hapusSemua(file: { id: string; kunci: string }[]) {
  for (const f of file) { await db.$transaction([db.pengumpulan_file.deleteMany({ where: { file_id: f.id } }), db.izin_murid.updateMany({ where: { file_id: f.id }, data: { file_id: null } })]); await hapusFile(f); }
  return file.length;
}
const jumlahkan = (x: { count: number }[]) => x.reduce((a, y) => a + y.count, 0);
const total = async (x: Promise<number>[]) => (await Promise.all(x)).reduce((a, y) => a + y, 0);

const JENIS = {
  tugas: { nama: "File tugas murid", aturan: "1 tahun setelah tahun ajaran berakhir", hitung: async () => (await fileTugas()).length, hapus: async () => hapusSemua(await fileTugas()) },
  surat_izin: { nama: "Foto surat izin dan surat dokter", aturan: "Akhir tahun ajaran", hitung: async () => (await fileIzin()).length, hapus: async () => hapusSemua(await fileIzin()) },
  kontak: {
    nama: "Alamat, foto, nomor HP, dan kontak orang tua/wali murid yang sudah keluar", aturan: "1 tahun setelah lulus atau keluar", hitung: () => db.murid.count({ where: KONTAK() }),
    hapus: async () => {
      const m = await db.murid.findMany({ where: KONTAK(), select: { id: true, foto_file_id: true } });
      const n = (await db.murid.updateMany({ where: { id: { in: m.map((x) => x.id) } }, data: { alamat: null, no_hp: null, telepon_wali: "", foto_file_id: null } })).count;
      for (const f of await db.file.findMany({ where: { id: { in: m.flatMap((x) => x.foto_file_id ?? []) } } })) await hapusFile(f);
      return n;
    },
  },
  nilai: { nama: "Skor per penilaian. Nilai di rapor tetap ada", aturan: "3 tahun setelah murid lulus atau keluar", hitung: () => db.nilai.count({ where: lama3() }), hapus: async () => (await db.nilai.deleteMany({ where: lama3() })).count },
  absensi: { nama: "Absensi dan izin. Jumlah hari di rapor tetap ada", aturan: "3 tahun setelah murid lulus atau keluar", hitung: () => total([db.absensi.count({ where: lama3() }), db.izin_murid.count({ where: { ...lama3(), file_id: null } })]), hapus: async () => jumlahkan(await db.$transaction([db.absensi.deleteMany({ where: lama3() }), db.izin_murid.deleteMany({ where: { ...lama3(), file_id: null } })])) },
  surat: { nama: "Surat keterangan. QR surat yang dihapus tidak bisa diperiksa lagi", aturan: "3 tahun setelah murid lulus atau keluar", hitung: () => db.surat.count({ where: lama3() }), hapus: async () => (await db.surat.deleteMany({ where: lama3() })).count },
  log: { nama: "Log perubahan", aturan: "5 tahun", hitung: () => db.log_perubahan.count({ where: { dibuat_at: { lt: tahunLalu(5) } } }), hapus: async () => (await db.log_perubahan.deleteMany({ where: { dibuat_at: { lt: tahunLalu(5) } } })).count },
  login: {
    nama: "Catatan login, sesi, dan tautan reset yang sudah tidak berlaku", aturan: "90 hari",
    hitung: () => total([db.percobaan_login.count({ where: { dibuat_at: { lt: hari(90) } } }), db.sesi_login.count({ where: { kedaluwarsa_at: { lt: hari(90) } } }), db.token_reset.count({ where: { kedaluwarsa_at: { lt: hari(90) } } })]),
    hapus: async () => jumlahkan(await db.$transaction([db.percobaan_login.deleteMany({ where: { dibuat_at: { lt: hari(90) } } }), db.sesi_login.deleteMany({ where: { kedaluwarsa_at: { lt: hari(90) } } }), db.token_reset.deleteMany({ where: { kedaluwarsa_at: { lt: hari(90) } } })])),
  },
};
type Jenis = keyof typeof JENIS;

export const masaSimpan = () => Promise.all((Object.keys(JENIS) as Jenis[]).map(async (jenis) => ({ jenis, nama: JENIS[jenis].nama, aturan: JENIS[jenis].aturan, jumlah: await JENIS[jenis].hitung() })));

export const ruteMasaSimpan: Rute[] = [
  rute("GET /masa-simpan", { peran: ["staf"] }, async () => ({ data: await masaSimpan() })),
  rute("POST /masa-simpan/hapus", { peran: ["staf"], skema: z.object({ jenis: z.enum(Object.keys(JENIS) as Jenis[]), konfirmasi: z.literal("HAPUS", "Ketik HAPUS untuk melanjutkan.") }) }, async (k) => {
    const jumlah = await JENIS[k.isi.jenis].hapus();
    await catat(db, k, { aksi: "hapus_masa_simpan", tabel: k.isi.jenis, sesudah: { jumlah } });
    return { jumlah };
  }),
];
