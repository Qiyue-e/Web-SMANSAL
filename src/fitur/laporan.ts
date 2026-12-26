import { z } from "zod";
import { acuan, ambilSemester, anggotaKelas, kelasDiwalikan } from "./hak";
import { rekapHadir } from "./hitung";
import { isianSalah, takDitemukan } from "./inti/galat";
import { catat, db, halaman, rute, SEMUA, type Ktx, type Rute } from "./inti/rute";
import { hariIni, iso, jamKini, tambahHari, tanggalPanjang, tgl } from "./inti/waktu";
import { unduh } from "./inti/xlsx";
import { catatanHadir, daftarPertemuan } from "./jadwal";
import { masaSimpan } from "./masa-simpan";
import { bobotDari, nilaiAkhirMassal } from "./nilai";
import { pdfLaporan, TIPE_PDF } from "./pdf";
import { pengaturan } from "./pengaturan";
import { daftarPrestasi } from "./prestasi";
import { pengumumanUntuk } from "./situs";

const MENUNGGU = { rapor: { status: "diajukan" as const }, koreksi: { status: "menunggu" as const }, surat: { status: "menunggu_persetujuan" as const } };
const TANPA_SETUJU = { status: "aktif" as const, persetujuan: { none: { ditarik_at: null } } };

async function dashboard(k: Ktx) {
  const p = k.p, kini = hariIni(), pengumuman = p.peran === "staf" ? [] : (await pengumumanUntuk(p)).map((x) => ({ id: x.id, judul: x.judul, isi: x.isi, mulai: x.mulai }));
  if (p.peran === "murid") return { prestasi: (await daftarPrestasi(30)).map(({ nis: _, ...x }) => x), pengumuman };
  if (p.peran === "guru") {
    const [semua, tugas, wali, libur] = await Promise.all([daftarPertemuan({ guru_id: p.pegawai_id! }, "0000-01-01", kini), db.tugas.findMany({ where: { pengajaran: { guru_id: p.pegawai_id!, semester: { aktif: true } } }, include: { pengajaran: { include: { kelas: true } }, pengumpulan: true, penilaian: { include: { nilai: true } } } }), kelasDiwalikan(p), db.hari_libur.findUnique({ where: { tanggal: tgl(kini) } })]);
    const dinilai = tugas.map((t) => { const ada = new Set(t.penilaian.nilai.filter((n) => n.skor != null).map((n) => n.murid_id)); return { id: t.id, judul: t.judul, kelas: t.pengajaran.kelas.nama, jumlah: t.pengumpulan.filter((x) => !ada.has(x.murid_id)).length }; }).filter((t) => t.jumlah);
    return { libur: libur?.keterangan ?? null, hari_ini: semua.filter((x) => x.tanggal === kini), belum_diisi: semua.filter((x) => x.status === "belum" && x.tanggal < kini).length, tugas: dinilai, kelas_wali: wali, rapor_dikembalikan: wali ? await db.rapor.count({ where: { kelas_id: wali.id, status: "dikembalikan", semester: { aktif: true } } }) : 0, pengumuman };
  }
  if (p.peran === "staf") {
    const [surat, tanpa, draf, simpan] = await Promise.all([db.surat.count({ where: { status: { in: ["diajukan", "dikembalikan"] } } }), db.murid.count({ where: TANPA_SETUJU }), db.berita.count({ where: { status: "draf" } }), masaSimpan()]);
    return { surat, tanpa_persetujuan: tanpa, draf_berita: draf, masa_simpan: simpan.reduce((a, x) => a + x.jumlah, 0), tautan: (await pengaturan()).tautan_layanan.filter((t) => t.untuk === "pegawai") };
  }
  const [rapor, koreksi, surat] = await Promise.all([db.rapor.count({ where: MENUNGGU.rapor }), db.koreksi_rapor.count({ where: MENUNGGU.koreksi }), db.surat.findMany({ where: MENUNGGU.surat, orderBy: { dibuat_at: "asc" }, select: { dibuat_at: true } })]);
  return { rapor, koreksi, surat: surat.length, surat_terlama_hari: surat[0] ? Math.floor((Date.now() - surat[0].dibuat_at.getTime()) / 86400_000) : 0, pengumuman };
}

/** LAP-02. Surat izin tidak memengaruhi persentase hadir, jadi hitungannya langsung dari tabel absensi. */
async function ringkasan(semester_id?: string) {
  const s = await ambilSemester(semester_id), kini = iso(acuan(s)), dari = tambahHari(kini, -29);
  const [hari, kelas, belum, g, murid, pegawai] = await Promise.all([
    db.$queryRaw<{ tanggal: Date; hadir: bigint; total: bigint }[]>`SELECT p.tanggal, count(*) FILTER (WHERE a.status = 'hadir') AS hadir, count(*) AS total FROM absensi a JOIN pertemuan p ON p.id = a.pertemuan_id JOIN pengajaran g ON g.id = p.pengajaran_id WHERE g.semester_id = ${s.id}::uuid AND p.tanggal BETWEEN ${dari}::date AND ${kini}::date GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ id: string; nama: string; hadir: bigint; total: bigint }[]>`SELECT k.id, k.nama, count(*) FILTER (WHERE a.status = 'hadir') AS hadir, count(*) AS total FROM absensi a JOIN pertemuan p ON p.id = a.pertemuan_id JOIN pengajaran g ON g.id = p.pengajaran_id JOIN kelas k ON k.id = g.kelas_id WHERE g.semester_id = ${s.id}::uuid AND k.jenis = 'reguler' AND p.tanggal BETWEEN ${dari}::date AND ${kini}::date GROUP BY 1, 2 ORDER BY count(*) FILTER (WHERE a.status = 'hadir')::float / count(*) LIMIT 5`,
    s.aktif ? daftarPertemuan({}, "0000-01-01", hariIni()) : [],
    db.pengajaran.findMany({ where: { semester_id: s.id }, include: { mapel: true, kelas: true } }),
    db.$queryRaw<{ tingkat: number; jumlah: bigint }[]>`SELECT k.tingkat, count(DISTINCT a.murid_id) AS jumlah FROM anggota_kelas a JOIN kelas k ON k.id = a.kelas_id JOIN murid m ON m.id = a.murid_id WHERE k.jenis = 'reguler' AND k.tahun_ajaran_id = ${s.tahun_ajaran_id}::uuid AND a.selesai IS NULL AND m.status = 'aktif' GROUP BY 1 ORDER BY 1`,
    db.pengguna.groupBy({ by: ["peran"], where: { aktif: true, peran: { in: ["guru", "staf"] } }, _count: true })]);
  const akhir = await nilaiAkhirMassal(g.map((x) => x.id), bobotDari(s)), mapel = new Map<string, { mapel: string; tingkat: number; jumlah: number; n: number; bawah: number }>(), peta = new Map(g.map((x) => [x.id, x]));
  for (const [kunci, n] of akhir) {
    if (n == null) continue;
    const x = peta.get(kunci.slice(0, 36))!, id = `${x.mapel.nama}|${x.kelas.tingkat}`, m = mapel.get(id) ?? { mapel: x.mapel.nama, tingkat: x.kelas.tingkat, jumlah: 0, n: 0, bawah: 0 };
    m.jumlah += n; m.n++; if (n < x.mapel.batas_tuntas) m.bawah++; mapel.set(id, m);
  }
  const persen = (h: bigint, t: bigint) => (t ? Math.round((Number(h) * 1000) / Number(t)) / 10 : null), hariIniData = hari.find((h) => iso(h.tanggal) === kini), jam = jamKini();
  const lewat = belum.filter((b) => b.status === "belum" && (b.tanggal < hariIni() || b.jam_selesai <= jam));
  return { semester: `${s.tahun_ajaran.nama} ${s.jenis}`, tanggal: kini, hadir_hari_ini: hariIniData ? persen(hariIniData.hadir, hariIniData.total) : null, tren: hari.map((h) => ({ tanggal: iso(h.tanggal), persen: persen(h.hadir, h.total) })), kelas_terendah: kelas.map((x) => ({ id: x.id, nama: x.nama, persen: persen(x.hadir, x.total) })),
    belum_diisi: { jumlah: lewat.length, per_guru: [...Map.groupBy(lewat, (x) => x.guru)].map(([guru, x]) => ({ guru, jumlah: x.length })).sort((a, b) => b.jumlah - a.jumlah) },
    nilai: [...mapel.values()].map((m) => ({ mapel: m.mapel, tingkat: m.tingkat, rata_rata: Math.round((m.jumlah / m.n) * 10) / 10, di_bawah_tuntas: m.bawah, murid: m.n })).sort((a, b) => a.mapel.localeCompare(b.mapel) || a.tingkat - b.tingkat),
    warga: { murid: murid.map((m) => ({ tingkat: m.tingkat, jumlah: Number(m.jumlah) })), guru: pegawai.find((x) => x.peran === "guru")?._count ?? 0, staf: pegawai.find((x) => x.peran === "staf")?._count ?? 0 } };
}

export const ruteLaporan: Rute[] = [
  rute("GET /dashboard", { peran: SEMUA }, dashboard),
  rute("GET /ringkasan", { peran: ["kepala_sekolah"] }, (k) => ringkasan(k.q.semester_id)),
  rute("GET /laporan/{jenis}", { peran: ["staf", "kepala_sekolah"] }, async (k) => {
    const j = k.param.jenis, s = await ambilSemester(k.q.semester_id), sekolah = await pengaturan(), nama = `${s.tahun_ajaran.nama} semester ${s.jenis}`;
    if (!["kehadiran", "nilai", "warga-sekolah"].includes(j) || (k.p.peran === "staf" && j !== "warga-sekolah")) throw takDitemukan();
    let pdf: Buffer;
    if (j === "warga-sekolah") {
      const w = (await ringkasan(s.id)).warga, total = w.murid.reduce((a, m) => a + m.jumlah, 0);
      pdf = await pdfLaporan(sekolah, "JUMLAH WARGA SEKOLAH", nama, k.p.nama, [{ j: "Kelompok", l: 70 }, { j: "Jumlah aktif", l: 30, r: true }], [...w.murid.map((m) => [`Murid tingkat ${m.tingkat}`, m.jumlah]), ["Jumlah murid", total], ["Guru", w.guru], ["Staf tata usaha", w.staf]]);
    } else {
      if (!k.q.kelas_id) throw isianSalah("kelas_id", "Pilih kelas.");
      const kelas = await db.kelas.findUnique({ where: { id: k.q.kelas_id } });
      if (!kelas) throw takDitemukan();
      const murid = await anggotaKelas(kelas.id, acuan(s)), ids = murid.map((m) => m.murid_id);
      if (j === "kehadiran") {
        const bulan = /^\d{4}-(0[1-9]|1[0-2])$/.test(k.q.bulan ?? "") ? k.q.bulan : hariIni().slice(0, 7), c = Map.groupBy((await catatanHadir(ids, s.id)).filter((x) => x.tanggal.startsWith(bulan)), (x) => x.murid_id);
        pdf = await pdfLaporan(sekolah, `REKAP KEHADIRAN KELAS ${kelas.nama}`, tanggalPanjang(`${bulan}-01`).replace(/^\d+ /, ""), k.p.nama, [{ j: "No", l: 7 }, { j: "Nama", l: 37 }, { j: "Hadir", l: 11, r: true }, { j: "Sakit", l: 11, r: true }, { j: "Izin", l: 11, r: true }, { j: "Alpa", l: 11, r: true }, { j: "Hadir %", l: 12, r: true }], murid.map((m) => { const r = rekapHadir(c.get(m.murid_id) ?? []); return [m.nomor_absen, m.murid.pengguna.nama, r.hadir, r.sakit, r.izin, r.alpa, r.persen == null ? "-" : r.persen.toFixed(1).replace(".", ",")]; }));
      } else {
        const g = await db.pengajaran.findMany({ where: { semester_id: s.id, kelas_id: kelas.id }, include: { mapel: true }, orderBy: { mapel: { urutan_rapor: "asc" } } }), akhir = await nilaiAkhirMassal(g.map((x) => x.id), bobotDari(s)), l = g.length ? 72 / g.length : 72;
        pdf = await pdfLaporan(sekolah, `REKAP NILAI KELAS ${kelas.nama}`, nama, k.p.nama, [{ j: "No", l: 4 }, { j: "Nama", l: 24 }, ...g.map((x) => ({ j: x.mapel.kode, l, r: true })), ...(g.length > 6 ? [] : [])], murid.map((m) => [m.nomor_absen, m.murid.pengguna.nama, ...g.map((x) => akhir.get(x.id + m.murid_id) ?? "-")]));
      }
    }
    await catat(db, k, { aksi: "unduh_laporan", tabel: j });
    return unduh(pdf, `Laporan ${j} ${hariIni()}.pdf`, TIPE_PDF);
  }),
  rute("GET /log", { peran: ["kepala_sekolah"] }, async (k) => {
    const c = k.q.cari?.trim(), where = { ...(k.q.tabel ? { tabel: k.q.tabel } : {}), ...(k.q.pengguna_id ? { pengguna_id: k.q.pengguna_id } : {}), ...(c ? { nama_pengguna: { contains: c, mode: "insensitive" as const } } : {}), ...(k.q.dari || k.q.sampai ? { dibuat_at: { ...(z.iso.date().safeParse(k.q.dari).success ? { gte: new Date(`${k.q.dari}T00:00:00+07:00`) } : {}), ...(z.iso.date().safeParse(k.q.sampai).success ? { lt: new Date(`${tambahHari(k.q.sampai, 1)}T00:00:00+07:00`) } : {}) } } : {}) };
    const [total, data] = await Promise.all([db.log_perubahan.count({ where }), db.log_perubahan.findMany({ where, orderBy: { dibuat_at: "desc" }, ...halaman(k.q) })]);
    return { total, data };
  }),
];
