import { describe, expect, it } from "vitest";
import { alasanSandiDitolak } from "@/fitur/auth";
import { nilaiAkhir, nilaiPraktik, predikat, rekapHadir, statusAkhir, type SkorHitung } from "@/fitur/hitung";
import { batasSesi } from "@/fitur/inti/sesi";

const B = { tugas: 30, ulangan: 30, tengah_semester: 20, akhir_semester: 20 };
const s = (kategori: SkorHitung["kategori"], skor: number | string | null, o = {}): SkorHitung => ({ kategori, skor, dihitung: true, dikecualikan: false, ...o });
describe("NIL-02 nilai akhir", () => {
  it("contoh di PRD menghasilkan 78", () => expect(nilaiAkhir(B, [s("tugas", 80), s("ulangan", 75), s("tengah_semester", 70), s("akhir_semester", 85)])).toBe(78));
  it("pecahan di bawah 0,5 dibulatkan ke bawah", () => expect(nilaiAkhir(B, [s("tugas", "77.49")])).toBe(77));
  it("praktik dihitung sendiri dan tidak mengubah nilai pengetahuan", () => { const x = [s("tugas", 80), s("praktik", 90), s("praktik", 95)]; expect(nilaiAkhir(B, x)).toBe(80); expect(nilaiPraktik(x)).toBe(93); expect(nilaiPraktik([s("tugas", 80)])).toBeNull(); });
  it("predikat mengikuti tabel interval di rapor sekolah", () => { for (const [n, p] of [[74, "D"], [75, "C"], [82, "C"], [83, "B"], [89, "B"], [90, "A"], [100, "A"]] as const) expect(predikat(n, 75), String(n)).toBe(p); expect(predikat(null, 75)).toBeNull(); expect(predikat(76, 78)).toBe("D"); });
  it("rata-rata tiga skor tidak kehilangan ketelitian", () => expect(nilaiAkhir({ ...B, tugas: 100, ulangan: 0, tengah_semester: 0, akhir_semester: 0 }, [s("tugas", 77), s("tugas", 77.5), s("tugas", 78)])).toBe(78));
  it("kosong, dikecualikan, dan formatif tidak ikut dihitung", () => expect(nilaiAkhir(B, [s("tugas", 80), s("tugas", 0, { dihitung: false }), s("ulangan", null), s("akhir_semester", null, { dikecualikan: true })])).toBe(80));
  it("skor 0 berbeda dari kosong", () => expect(nilaiAkhir(B, [s("tugas", 0), s("tugas", 80)])).toBe(40));
  it("tanpa skor menghasilkan kosong", () => expect(nilaiAkhir(B, [])).toBeNull());
});
describe("ABS kehadiran", () => {
  const izin = [{ jenis: "sakit" as const, mulai: "2026-10-01", selesai: "2026-10-03" }];
  it("surat mengubah alpa dalam rentangnya saja", () => { expect(statusAkhir("alpa", "2026-10-03", izin)).toBe("sakit"); expect(statusAkhir("alpa", "2026-10-04", izin)).toBe("alpa"); expect(statusAkhir("hadir", "2026-10-02", izin)).toBe("hadir"); });
  it("19 dari 20 pertemuan adalah 95,0%", () => expect(rekapHadir(Array.from({ length: 20 }, (_, i) => ({ tanggal: `2026-10-${10 + i}`, status: i ? "hadir" as const : "alpa" as const }))).persen).toBe(95));
  it("alpa di sebagian pertemuan tidak menambah hari alpa", () => expect(rekapHadir((["alpa", "alpa", "hadir", "hadir", "hadir"] as const).map((status) => ({ tanggal: "2026-10-01", status }))).hari).toEqual({ sakit: 0, izin: 0, alpa: 0 }));
  it("hari campuran memakai sakit, lalu izin, lalu alpa", () => { const h = (...x: ("alpa" | "izin" | "sakit")[]) => rekapHadir(x.map((status) => ({ tanggal: "a", status }))).hari; expect(h("alpa", "izin", "sakit").sakit).toBe(1); expect(h("alpa", "izin").izin).toBe(1); });
});
describe("AUTH aturan kata sandi dan sesi", () => {
  const m = { peran: "murid", login_id: "260001", tanggal_lahir: "2011-03-15" };
  it.each(["12345678", "password", "15032011", "2011-03-15", "pendek", "aaaaaaaaaa"])("menolak %s", (x) => expect(alasanSandiDitolak(x, m)).toBeTruthy());
  it("menerima kalimat pendek", () => expect(alasanSandiDitolak("kucing-biru-lari", m)).toBeNull());
  it("pegawai minimal 10 karakter", () => expect(alasanSandiDitolak("kucing-bi", { peran: "guru", login_id: "a@b.c" })).toMatch("10"));
  it("sesi habis 17 menit setelah aktivitas terakhir, dan sesi staf paling lama 12 jam", () => { const a = new Date(0), J = 3600e3, M = 60e3; for (const p of ["murid", "guru", "staf", "kepala_sekolah"] as const) expect(batasSesi(p, a, a).getTime()).toBe(17 * M); expect(batasSesi("staf", a, new Date(11.9 * J)).getTime()).toBe(12 * J); expect(batasSesi("murid", a, new Date(11.9 * J)).getTime()).toBe(11.9 * J + 17 * M); });
});

describe("jam sekolah", async () => {
  const { alasanJamDitolak, geserPelajaran, istirahat } = await import("@/fitur/jam-sekolah");
  const R = (...x: string[]) => x.map((y) => y.split("-") as [string, string]), lama = R("07:30-09:30", "10:00-12:00", "13:00-15:00"), puasa = R("07:30-09:00", "09:15-10:45", "11:00-12:30");
  it("istirahat adalah jeda di antara jam masuk", () => { expect(istirahat(lama)).toEqual(R("09:30-10:00", "12:00-13:00")); expect(istirahat(R("07:00-09:00", "09:00-11:00"))).toEqual([]); });
  it("pelajaran bergeser ke jam masuk yang sama urutannya dan tetap bersambung", () => {
    expect(geserPelajaran(lama, puasa, "07:30", "08:30")).toEqual(["07:30", "08:15"]); expect(geserPelajaran(lama, puasa, "08:30", "09:30")).toEqual(["08:15", "09:00"]); expect(geserPelajaran(lama, puasa, "14:00", "15:00")).toEqual(["11:45", "12:30"]);
    const a = geserPelajaran(lama, R("07:10-08:33", "09:00-10:00", "11:00-12:00"), "07:30", "08:10")!, b = geserPelajaran(lama, R("07:10-08:33", "09:00-10:00", "11:00-12:00"), "08:10", "09:30")!; expect(a[1]).toBe(b[0]); expect(b[1]).toBe("08:33");
  });
  it("tidak digeser kalau jumlah jam masuk berbeda atau pelajarannya di luar jam lama", () => { expect(geserPelajaran(lama, puasa.slice(1), "07:30", "08:30")).toBeNull(); expect(geserPelajaran(lama, puasa, "09:00", "10:30")).toBeNull(); });
  it("alasan penolakan menyebut harinya", () => { const j = { biasa: lama, jumat: R("07:30-10:00") }; expect(alasanJamDitolak(j, { hari: 5, jam_mulai: "10:00", jam_selesai: "11:00" })).toContain("Jumat"); expect(alasanJamDitolak(j, { hari: 1, jam_mulai: "10:00", jam_selesai: "11:00" })).toBeNull(); });
});
