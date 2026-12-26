/** Perhitungan inti. Halaman, API, PDF, dan ekspor semuanya memakai fungsi di file ini (PRD 11.3). */
export type Bobot = { tugas: number; ulangan: number; tengah_semester: number; akhir_semester: number };
export type SkorHitung = { kategori: keyof Bobot | "praktik"; dihitung: boolean; dikecualikan: boolean; skor: string | number | null };

/** Skor "80.25" menjadi 8025n supaya tidak memakai floating point. */
const ratusan = (s: string | number) => { const [a, b = ""] = String(s).split("."); return BigInt(a) * 100n + BigInt((b + "00").slice(0, 2)); };

/** NIL-02: rata-rata tiap kategori × bobot, dibagi total bobot kategori yang punya skor, dibulatkan 0,5 ke atas. */
export function nilaiAkhir(bobot: Bobot, skor: SkorHitung[]): number | null {
  const per = new Map<keyof Bobot, { jumlah: bigint; n: bigint }>();
  for (const s of skor) {
    if (!s.dihitung || s.dikecualikan || s.skor == null || s.kategori === "praktik") continue;
    const p = per.get(s.kategori) ?? { jumlah: 0n, n: 0n };
    per.set(s.kategori, { jumlah: p.jumlah + ratusan(s.skor), n: p.n + 1n });
  }
  const pakai = [...per].filter(([k]) => bobot[k] > 0);
  if (!pakai.length) return null;
  const totalBobot = pakai.reduce((a, [k]) => a + BigInt(bobot[k]), 0n);
  const penyebutN = pakai.reduce((a, [, p]) => a * p.n, 1n);
  const atas = pakai.reduce((a, [k, p]) => a + BigInt(bobot[k]) * p.jumlah * (penyebutN / p.n), 0n);
  const bawah = totalBobot * penyebutN * 100n;
  return Number((2n * atas + bawah) / (2n * bawah));
}

/** Nilai praktik: rata-rata penilaian berkategori praktik, dibulatkan sama seperti nilai pengetahuan. */
export const nilaiPraktik = (skor: SkorHitung[]) => nilaiAkhir({ tugas: 100, ulangan: 0, tengah_semester: 0, akhir_semester: 0 }, skor.flatMap((s) => (s.kategori === "praktik" ? [{ ...s, kategori: "tugas" as const }] : [])));

export type Predikat = "A" | "B" | "C" | "D";
/** Batas bawah predikat di rapor sekolah. C mulai dari KKM mata pelajarannya. */
export const BATAS_PREDIKAT = { A: 90, B: 83 };
export const predikat = (n: number | null, kkm: number): Predikat | null => (n == null ? null : n < kkm ? "D" : n >= BATAS_PREDIKAT.A ? "A" : n >= BATAS_PREDIKAT.B ? "B" : "C");
export const ARTI_PREDIKAT: Record<Predikat, string> = { A: "Sangat Baik", B: "Baik", C: "Cukup", D: "Kurang" };
export type Kelompok = "A" | "B" | "C";
export const KELOMPOK: Record<Kelompok, string> = { A: "Kelompok A ( Umum )", B: "Kelompok B ( Umum )", C: "Kelompok C ( Peminatan )" };
/** Mata pelajaran per kelompok. Rapor lama yang belum mencatat kelompok menjadi satu daftar tanpa judul. */
export const kelompokkan = <T extends { kelompok?: Kelompok }>(mapel: T[]) => ([undefined, "A", "B", "C"] as const).flatMap((k) => { const d = mapel.filter((m) => m.kelompok === k); return d.length ? [[k, d] as const] : []; });
/** Kalimat baku di rapor sesuai predikat. Kalimat pengetahuan bisa diganti guru untuk murid tertentu. */
export const KALIMAT: Record<"pengetahuan" | "praktik" | "spiritual" | "sosial", Record<Predikat, string>> = {
  pengetahuan: {
    A: "Menguasai semua Kompetensi yang diberikan mulai dari KD1 sampai dengan KD terakhir dengan SANGAT BAIK",
    B: "Menguasai Kompetensi yang diberikan dengan BAIK, tetapi masih harus meningkatkan pemahaman sebagian KD yang lainnya",
    C: "Menguasai Kompetensi yang diberikan dengan CUKUP, dan harus meningkatkan pemahaman beberapa KD yang lainnya",
    D: "Belum menguasai Kompetensi yang diberikan, dan perlu bimbingan untuk mencapai KKM",
  },
  praktik: {
    A: "Memiliki kemampuan yang SANGAT BAIK dalam mempraktekkan seluruh Kompetensi yang diberikan",
    B: "Memiliki kemampuan yang BAIK dalam mempraktekkan beberapa KD yang diberikan, tetapi masih perlu pembimbingan dalam mempraktekkan KD yang lainnya",
    C: "Memiliki kemampuan yang CUKUP dalam mempraktekkan sebagian KD yang diberikan, dan masih perlu pembimbingan dalam mempraktekkan KD yang lainnya",
    D: "Belum mampu mempraktekkan KD yang diberikan, dan perlu bimbingan untuk mencapai KKM",
  },
  spiritual: {
    A: "Sangat baik dalam pengamalan agama yang dianutnya, disiplin, jujur, dan hormat kepada guru",
    B: "Sudah baik dalam pengamalan agama yang dianutnya, disiplin, menunjukkan sikap jujur dan hormat kepada guru, tetapi masih perlu ditingkatkan kepercayaan dirinya",
    C: "Cukup baik dalam pengamalan agama yang dianutnya, tetapi masih perlu ditingkatkan kedisiplinannya",
    D: "Masih perlu bimbingan dalam pengamalan agama yang dianutnya dan dalam kedisiplinan",
  },
  sosial: {
    A: "Sangat baik dalam bekerja sama, peduli, dan bertanggung jawab kepada sesama",
    B: "Mampu bekerja sama dan berinteraksi dengan sesama anggota",
    C: "Cukup mampu bekerja sama, tetapi masih perlu lebih aktif berinteraksi dengan sesama",
    D: "Masih perlu bimbingan dalam bekerja sama dan berinteraksi dengan sesama",
  },
};

/** Rata-rata nilai akhir semua mata pelajaran, satu angka di belakang koma. Yang belum punya nilai tidak dihitung. */
export function rataRata(nilai: (number | null)[]): number | null {
  const ada = nilai.filter((n) => n != null);
  return ada.length ? Math.round((ada.reduce((a, n) => a + n, 0) * 10) / ada.length) / 10 : null;
}

export type Status = "hadir" | "sakit" | "izin" | "alpa";
/** ABS-03: surat hanya mengubah alpa. Catatan hadir dari guru tidak pernah berubah. */
export function statusAkhir(asli: Status, tanggal: string, izin: { jenis: "sakit" | "izin"; mulai: string; selesai: string }[]): Status {
  if (asli !== "alpa") return asli;
  return izin.find((i) => i.mulai <= tanggal && tanggal <= i.selesai)?.jenis ?? "alpa";
}
/** ABS-04: persentase per pertemuan, dan jumlah hari tidak hadir untuk rapor. */
export function rekapHadir(catatan: { tanggal: string; status: Status }[]) {
  const hari = new Map<string, Set<Status>>(), hitung = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  for (const c of catatan) { hitung[c.status]++; hari.set(c.tanggal, (hari.get(c.tanggal) ?? new Set()).add(c.status)); }
  const absen = { sakit: 0, izin: 0, alpa: 0 };
  for (const s of hari.values()) if (!s.has("hadir")) absen[s.has("sakit") ? "sakit" : s.has("izin") ? "izin" : "alpa"]++;
  const total = catatan.length;
  return { ...hitung, total, persen: total ? Math.round((hitung.hadir * 1000) / total) / 10 : null, hari: absen };
}
