/** Pemeriksaan hubungan pengguna dengan data. Data di luar hak selalu dijawab 404 (PRD 3.3). */
import { db } from "./inti/db";
import { Galat, takDitemukan } from "./inti/galat";
import type { Pengguna } from "./inti/sesi";
import { hariIni, iso, tgl } from "./inti/waktu";

export async function semesterAktif() {
  const s = await db.semester.findFirst({ where: { aktif: true }, include: { tahun_ajaran: true } });
  if (!s) throw new Galat(409, "SEMESTER_BELUM_ADA", "Belum ada semester aktif. Staf perlu mengaktifkannya dulu.");
  return s;
}
export const ambilSemester = async (id?: string) => {
  if (!id) return semesterAktif();
  const s = await db.semester.findUnique({ where: { id }, include: { tahun_ajaran: true } });
  if (!s) throw takDitemukan();
  return s;
};

/** Tanggal untuk menentukan keanggotaan kelas pada satu semester: hari ini, dibatasi awal dan akhir semester. */
export function acuan(s: { mulai: Date; selesai: Date }) {
  const kini = hariIni(), a = iso(s.mulai), b = iso(s.selesai);
  return tgl(kini < a ? a : kini > b ? b : kini);
}
export const anggotaPada = (d: Date) => ({ mulai: { lte: d }, OR: [{ selesai: null }, { selesai: { gt: d } }] });

export async function kelasDiwalikan(p: Pengguna) {
  if (p.peran !== "guru" || !p.pegawai_id) return null;
  return db.kelas.findFirst({ where: { wali_kelas_id: p.pegawai_id, tahun_ajaran: { aktif: true } }, select: { id: true, nama: true, tingkat: true } });
}
export async function pastikanWali(p: Pengguna, kelas_id: string) {
  const k = await db.kelas.findFirst({ where: { id: kelas_id, wali_kelas_id: p.pegawai_id ?? "00000000-0000-0000-0000-000000000000" } });
  if (!k) throw takDitemukan();
  return k;
}
/** Guru pengampu pengajaran itu. */
export async function pastikanPengampu(p: Pengguna, id: string) {
  const g = await db.pengajaran.findFirst({ where: { id, guru_id: p.pegawai_id ?? "" }, include: { semester: true, kelas: true, mapel: true } });
  if (!g) throw takDitemukan();
  return g;
}
export async function anggotaKelas(kelas_id: string, d: Date) {
  return db.anggota_kelas.findMany({ where: { kelas_id, ...anggotaPada(d) }, orderBy: { nomor_absen: "asc" }, include: { murid: { include: { pengguna: { select: { nama: true } } } } } });
}
/** Kelas reguler murid yang diwalikan pengguna. */
export async function adalahWaliMurid(p: Pengguna, murid_id: string) {
  if (!p.pegawai_id) return false;
  return !!(await db.anggota_kelas.findFirst({ where: { murid_id, selesai: null, kelas: { jenis: "reguler", wali_kelas_id: p.pegawai_id, tahun_ajaran: { aktif: true } } } }));
}
export async function pastikanMurid(p: Pengguna, murid_id: string, staf = false) {
  const boleh = p.peran === "kepala_sekolah" || (staf && p.peran === "staf") || p.murid_id === murid_id || (p.peran === "guru" && (await adalahWaliMurid(p, murid_id)));
  if (!boleh) throw takDitemukan();
}
/** Semua pengajaran yang diikuti murid pada satu semester, dari kelas reguler dan pilihan. */
export async function pengajaranMurid(murid_id: string, s: { id: string; mulai: Date; selesai: Date }) {
  const a = await db.anggota_kelas.findMany({ where: { murid_id, ...anggotaPada(acuan(s)) }, select: { kelas_id: true } });
  return db.pengajaran.findMany({ where: { semester_id: s.id, kelas_id: { in: a.map((x) => x.kelas_id) } }, include: { mapel: true, kelas: true, guru: { include: { pengguna: { select: { nama: true } } } } }, orderBy: { mapel: { urutan_rapor: "asc" } } });
}

type RaporRingkas = { status: string; koreksi: { status: string; pengajaran_id: string | null }[] } | null | undefined;
/** Bagian yang masih boleh diubah menurut status rapor (PRD 5.3 dan RPR-05). */
export function bagianTerbuka(r: RaporRingkas, semesterAktif: boolean) {
  const tutup = { nilai: (_: string) => false, kehadiran: false, catatan: false };
  const koreksi = r?.koreksi.find((x) => x.status === "disetujui");
  if (r?.status === "dikembalikan" && koreksi) {
    const mapel = koreksi.pengajaran_id;
    return { nilai: (id: string) => mapel === id, kehadiran: !mapel, catatan: !mapel };
  }
  if (!semesterAktif || r?.status === "diajukan" || r?.status === "disetujui") return tutup;
  return { nilai: (_: string) => true, kehadiran: true, catatan: true };
}
export async function kunciRapor(murid_ids: string[], s: { id: string; aktif: boolean }) {
  const r = await db.rapor.findMany({ where: { semester_id: s.id, murid_id: { in: murid_ids } }, include: { koreksi: { select: { status: true, pengajaran_id: true } } } });
  const peta = new Map(r.map((x) => [x.murid_id, x]));
  return (murid_id: string) => bagianTerbuka(peta.get(murid_id), s.aktif);
}
