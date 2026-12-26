export type Rincian = { kolom?: string; pesan: string }[];
export class Galat extends Error {
  constructor(public http: number, public kode: string, pesan: string, public rincian: Rincian = []) { super(pesan); }
}
export const takDitemukan = () => new Galat(404, "TIDAK_DITEMUKAN", "Data tidak ditemukan.");
export const statusTakSesuai = (pesan: string) => new Galat(409, "STATUS_TIDAK_SESUAI", pesan);
export const isianSalah = (kolom: string, pesan: string) => new Galat(422, "ISIAN_TIDAK_VALID", pesan, [{ kolom, pesan }]);
/** Menolak simpanan kalau data sudah diubah orang lain sejak halaman dibuka. */
export function cekVersi(sekarang: Date, diketahui?: string | null) {
  if (diketahui && new Date(diketahui).getTime() !== sekarang.getTime())
    throw new Galat(409, "DATA_BERUBAH", "Data ini baru saja diubah orang lain. Muat ulang halaman untuk melihat isi terbarunya.");
}
