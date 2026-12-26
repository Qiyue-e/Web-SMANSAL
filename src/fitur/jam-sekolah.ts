/** Hitungan jam sekolah. Dipakai server untuk memeriksa jadwal dan browser untuk menggambar kalender. Jamnya sendiri diatur staf. */
export type Rentang = [mulai: string, selesai: string];
/** Jam masuk Senin–Kamis dan Jumat. Jeda di antaranya adalah istirahat. */
export type JamSekolah = { biasa: Rentang[]; jumat: Rentang[] };
export const HARI_SEKOLAH = [1, 2, 3, 4, 5];
export const NAMA_HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
/** Jam yang paling sedikit tampil di kalender mingguan. */
export const KALENDER = { awal: 7, akhir: 16 };
export const jamMasuk = (jam: JamSekolah, hari: number) => (hari === 5 ? jam.jumat : hari < 5 ? jam.biasa : []);
export const istirahat = (masuk: Rentang[]): Rentang[] => masuk.slice(1).map(([a], i): Rentang => [masuk[i][1], a]).filter(([a, b]) => a < b);
export const tulisJam = (r: Rentang[]) => r.map(([a, b]) => `${a}–${b}`).join(", ").replace(/, ([^,]*)$/, " atau $1");
const didalam = (masuk: Rentang[], mulai: string, selesai: string) => masuk.findIndex(([a, b]) => a <= mulai && selesai <= b);
export const diJamSekolah = (jam: JamSekolah, j: { hari: number; jam_mulai: string; jam_selesai: string }) => didalam(jamMasuk(jam, j.hari), j.jam_mulai, j.jam_selesai) >= 0;
/** Alasan jam pelajaran ditolak, atau null kalau berada di dalam satu jam masuk. */
export const alasanJamDitolak = (jam: JamSekolah, j: { hari: number; jam_mulai: string; jam_selesai: string }) => (diJamSekolah(jam, j) ? null : `Pelajaran hari ${NAMA_HARI[j.hari]} harus berada di dalam ${tulisJam(jamMasuk(jam, j.hari))}, tidak melewati istirahat.`);

const mnt = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3)), teks = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
/** Memindahkan satu pelajaran dari jam masuk lama ke jam masuk baru di urutan yang sama, panjangnya ikut menyesuaikan (dibulatkan 5 menit).
 *  Semua pelajaran digeser dengan rumus yang sama, jadi yang tadinya tidak bentrok tetap tidak bentrok.
 *  Hasilnya null kalau jumlah jam masuknya berbeda atau pelajarannya memang di luar jam lama; staf mengaturnya sendiri. */
export function geserPelajaran(lama: Rentang[], baru: Rentang[], mulai: string, selesai: string): Rentang | null {
  const i = didalam(lama, mulai, selesai);
  if (i < 0 || lama.length !== baru.length) return null;
  const [a, b] = lama[i].map(mnt), [c, d] = baru[i].map(mnt), pindah = (t: number) => (t === b ? d : Math.min(d, c + Math.round(((t - a) * (d - c)) / (b - a) / 5) * 5));
  return [teks(pindah(mnt(mulai))), teks(pindah(mnt(selesai)))];
}
