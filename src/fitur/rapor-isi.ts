import { pengajaranMurid } from "./hak";
import { KALIMAT, predikat, rekapHadir, type Kelompok, type Predikat } from "./hitung";
import { db } from "./inti/db";
import { hariIni, iso } from "./inti/waktu";
import { catatanHadir } from "./jadwal";
import { bobotDari, nilaiMassal } from "./nilai";
import type { Kop } from "./pdf";
import { pengaturan } from "./pengaturan";

export { KELOMPOK, kelompokkan } from "./hitung";
type Sikap = { predikat: Predikat | null; deskripsi: string | null };
const TINGKAT = { sekolah: "sekolah", kecamatan: "kecamatan", kabupaten: "kabupaten/kota", provinsi: "provinsi", nasional: "nasional", internasional: "internasional" };
export type IsiRapor = {
  sekolah: Kop; murid: { nama: string; nis: string; nisn: string | null }; kelas: string; tingkat: number; semester: "ganjil" | "genap"; tahun_ajaran: string;
  /** nilai_akhir dan capaian adalah nilai dan deskripsi pengetahuan. Kolom bertanda tanya tidak ada di rapor yang terbit sebelum susunan ini dipakai. */
  mapel: { kode?: string; nama: string; nama_rapor?: string | null; kelompok?: Kelompok; guru: string; nilai_akhir: number | null; predikat?: Predikat | null; nilai_praktik?: number | null; predikat_praktik?: Predikat | null; capaian: string | null; capaian_praktik?: string | null; batas_tuntas: number }[];
  sikap?: { spiritual: Sikap; sosial: Sikap }; prestasi?: { kegiatan: string; keterangan: string }[];
  kehadiran: { sakit: number; izin: number; alpa: number }; ekstrakurikuler: { nama: string; nilai?: Predikat; keterangan: string }[];
  catatan_wali: string | null; keputusan: "naik" | "tinggal" | "lulus" | null;
  wali_kelas: { nama: string; nip: string | null }; kepala_sekolah: { nama: string; nip: string | null }; tanggal: string; versi: number;
};
export async function kepalaSekolah() {
  const p = await db.pengguna.findFirst({ where: { peran: "kepala_sekolah", aktif: true }, include: { pegawai: true } });
  return { nama: p?.nama ?? "-", nip: p?.pegawai?.nip ?? null };
}
/** Menyusun isi rapor dari data saat ini. Hasilnya disalin ke rapor_versi saat disetujui. */
export async function susunRapor(rapor_id: string, versi: number): Promise<IsiRapor> {
  const r = await db.rapor.findUniqueOrThrow({ where: { id: rapor_id }, include: { murid: { include: { pengguna: true } }, semester: { include: { tahun_ajaran: true } }, kelas: { include: { wali_kelas: { include: { pengguna: true } } } } } });
  const [s, g, hadir, ks, prestasi] = await Promise.all([pengaturan(), pengajaranMurid(r.murid_id, r.semester), catatanHadir([r.murid_id], r.semester_id), kepalaSekolah(), db.prestasi.findMany({ where: { murid_id: r.murid_id, tanggal: { gte: r.semester.mulai, lte: r.semester.selesai } }, orderBy: { tanggal: "asc" } })]);
  const ids = g.map((x) => x.id), [akhir, capaian] = await Promise.all([nilaiMassal(ids, bobotDari(r.semester), [r.murid_id]), db.capaian.findMany({ where: { murid_id: r.murid_id, pengajaran_id: { in: ids } } })]);
  return {
    sekolah: { nama: s.nama, npsn: s.npsn, alamat: s.alamat, email: s.email }, murid: { nama: r.murid.pengguna.nama, nis: r.murid.nis, nisn: r.murid.nisn },
    kelas: r.kelas.nama, tingkat: r.kelas.tingkat, semester: r.semester.jenis, tahun_ajaran: r.semester.tahun_ajaran.nama,
    mapel: g.map((x) => {
      const n = akhir.get(x.id + r.murid_id), kkm = x.mapel.batas_tuntas, p = predikat(n?.pengetahuan ?? null, kkm), q = predikat(n?.praktik ?? null, kkm);
      return { kode: x.mapel.kode, nama: x.mapel.nama, nama_rapor: x.mapel.nama_rapor, kelompok: x.mapel.kelompok, guru: x.guru.pengguna.nama, nilai_akhir: n?.pengetahuan ?? null, predikat: p, nilai_praktik: n?.praktik ?? null, predikat_praktik: q, capaian: capaian.find((c) => c.pengajaran_id === x.id)?.deskripsi || (p && KALIMAT.pengetahuan[p]), capaian_praktik: q && KALIMAT.praktik[q], batas_tuntas: kkm };
    }),
    sikap: { spiritual: { predikat: r.spiritual_predikat, deskripsi: r.spiritual_deskripsi }, sosial: { predikat: r.sosial_predikat, deskripsi: r.sosial_deskripsi } },
    prestasi: prestasi.map((x) => ({ kegiatan: x.kegiatan, keterangan: `${x.peringkat}, tingkat ${TINGKAT[x.tingkat]}` })),
    kehadiran: rekapHadir(hadir).hari, ekstrakurikuler: r.ekstrakurikuler as IsiRapor["ekstrakurikuler"], catatan_wali: r.catatan_wali, keputusan: r.keputusan,
    wali_kelas: { nama: r.kelas.wali_kelas?.pengguna.nama ?? "-", nip: r.kelas.wali_kelas?.nip ?? null }, kepala_sekolah: ks,
    tanggal: r.semester.tanggal_rapor ? iso(r.semester.tanggal_rapor) : hariIni(), versi,
  };
}
