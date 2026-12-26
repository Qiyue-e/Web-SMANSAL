/** Tanggal selalu berupa teks YYYY-MM-DD di zona waktu sekolah. Di database disimpan sebagai date (tengah malam UTC). */
export const ZONA = process.env.ZONA_WAKTU ?? "Asia/Jakarta";
export const tgl = (s: string) => new Date(`${s}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const hariIni = (kini = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, dateStyle: "short" }).format(kini);
export const jamKini = (kini = new Date()) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONA, timeStyle: "short" }).format(kini);
export const hariKe = (s: string) => tgl(s).getUTCDay();
export const tambahHari = (s: string, n: number) => iso(new Date(tgl(s).getTime() + n * 86400000));
export const menit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3));
export const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const tanggalPanjang = (d: Date | string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: typeof d === "string" && d.length === 10 ? "UTC" : ZONA }).format(typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00Z` : d) : d);
