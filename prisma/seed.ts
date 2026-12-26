/** Data contoh untuk pengujian (PRD 8.9). Semua nama fiktif. Menolak berjalan di produksi. */
import { db } from "../src/fitur/inti/db";
import { hashSandi } from "../src/fitur/inti/sesi";
import { hariIni, hariKe, tambahHari, tgl } from "../src/fitur/inti/waktu";
import { KALIMAT } from "../src/fitur/hitung";
import { susunRapor } from "../src/fitur/rapor-isi";
import { dataSekolah } from "./data-sekolah";

if (process.env.NODE_ENV === "production") throw new Error("Data contoh tidak boleh dibuat di produksi.");
const sandi = process.env.SEED_PASSWORD;
if (!sandi || sandi.length < 10) throw new Error("Isi SEED_PASSWORD minimal 10 karakter di .env.");
if (await db.pengguna.count()) { console.log("Database sudah berisi akun. Data contoh tidak dibuat ulang."); process.exit(0); }

const hash_sandi = await hashSandi(sandi), kini = hariIni(), th = Number(kini.slice(0, 4)) - (kini.slice(5, 7) < "07" ? 1 : 0), ganjil = kini.slice(5, 7) >= "07";
await dataSekolah();
const akun = (peran: "murid" | "guru" | "staf" | "kepala_sekolah", nama: string, login_id: string, lain = {}) => db.pengguna.create({ data: { peran, nama, login_id, hash_sandi, wajib_ganti_sandi: false, ...lain } });
let noPegawai = 0;
// NIK contoh sengaja diawali 0000, karena tidak ada wilayah berkode itu.
const pegawai = async (peran: "guru" | "staf" | "kepala_sekolah", nama: string, email: string, nip?: string, jabatan?: string) => (await db.pegawai.create({ data: { pengguna_id: (await akun(peran, nama, email)).id, nip, jabatan, nik: `000000009${String(++noPegawai).padStart(7, "0")}`, agama: "Islam", telepon: `08140000${String(noPegawai).padStart(4, "0")}` } }));
const staf = await pegawai("staf", "Rina Contoh", "staf.a@contoh.test", undefined, "Kepala tata usaha");
await pegawai("staf", "Dedi Contoh", "staf.b@contoh.test", undefined, "Staf tata usaha");
const kepsek = await pegawai("kepala_sekolah", "Drs. Hasan Contoh, M.Pd.", "kepsek@contoh.test", "196801011994031001", "Kepala sekolah");
const mtk = await pegawai("guru", "Siti Contoh, S.Pd.", "guru.matematika@contoh.test", "198502022010012002"), fis = await pegawai("guru", "Budi Contoh, S.Si.", "guru.fisika@contoh.test", "198703032011011003"), ind = await pegawai("guru", "Yuni Contoh, S.Pd.", "guru.indonesia@contoh.test", "199004042015042004");

const ta = await db.tahun_ajaran.create({ data: { nama: `${th}/${th + 1}`, mulai: tgl(`${th}-07-01`), selesai: tgl(`${th + 1}-06-30`), aktif: true } });
const s1 = await db.semester.create({ data: { tahun_ajaran_id: ta.id, jenis: "ganjil", mulai: tgl(`${th}-07-01`), selesai: tgl(`${th}-12-31`), tanggal_rapor: tgl(`${th}-12-31`), aktif: ganjil } });
const s2 = await db.semester.create({ data: { tahun_ajaran_id: ta.id, jenis: "genap", mulai: tgl(`${th + 1}-01-01`), selesai: tgl(`${th + 1}-06-30`), aktif: !ganjil } });
const s = ganjil ? s1 : s2;
await db.hari_libur.create({ data: { tanggal: tgl(`${th}-08-17`), keterangan: "Hari Kemerdekaan" } });
const mapel = Object.fromEntries((await db.mata_pelajaran.findMany()).map((m) => [m.kode, m]));
const kelas = async (nama: string, tingkat: number, wali?: string, jurusan: "IPA" | "IPS" | null = "IPA") => db.kelas.create({ data: { nama, tingkat, jurusan, jenis: jurusan ? "reguler" : "pilihan", tahun_ajaran_id: ta.id, wali_kelas_id: wali } });
const x1 = await kelas("X-1", 10, mtk.id), xi1 = await kelas("XI-1", 11, ind.id), xi2 = await kelas("XI-2", 11), pil = await kelas("Fisika XI-A", 11, undefined, null);
await kelas("X-2", 10, undefined, "IPS");

let no = 0;
const murid = async (nama: string, k: { id: string } | null, o: { setuju?: boolean; status?: "lulus"; tanggal_status?: Date; wajib_ganti_sandi?: boolean } = {}) => {
  no++;
  const nis = `26${String(no).padStart(4, "0")}`, u = await akun("murid", nama, nis, { wajib_ganti_sandi: o.wajib_ganti_sandi ?? false });
  const m = await db.murid.create({ data: { pengguna_id: u.id, nis, nisn: `00${String(80000000 + no)}`, jenis_kelamin: no % 2 ? "P" : "L", tempat_lahir: "Serang", tanggal_lahir: tgl(`${th - 15}-0${1 + (no % 9)}-1${no % 9}`), nik: `0000000000${nis}`, agama: "Islam", alamat: "Alamat contoh, Kec. Cikeusal", no_hp: `08130000${String(no).padStart(4, "0")}`, nama_wali: `Wali ${nama}`, telepon_wali: `08120000${String(no).padStart(4, "0")}`, status: o.status ?? "aktif", tanggal_status: o.tanggal_status ?? tgl(`${th}-07-01`) } });
  if (o.setuju !== false) await db.persetujuan_wali.create({ data: { murid_id: m.id, tanggal: tgl(`${th}-07-01`), dicatat_oleh: staf.pengguna_id } });
  if (k) await db.anggota_kelas.create({ data: { kelas_id: k.id, murid_id: m.id, nomor_absen: 1 + (await db.anggota_kelas.count({ where: { kelas_id: k.id } })), mulai: tgl(`${th}-07-01`) } });
  return m;
};
const X: Awaited<ReturnType<typeof murid>>[] = [];
for (const n of ["Aisyah Contoh", "Bagas Contoh", "Citra Contoh", "Dimas Contoh", "Eka Contoh", "Fajar Contoh", "Gita Contoh", "Hadi Contoh", "Intan Contoh", "Joko Contoh"]) X.push(await murid(n, x1));
const a1 = await murid("Kirana Contoh", xi1), a2 = await murid("Lukman Contoh", xi2);
await murid("Maya Tanpa Izin", x1, { setuju: false });
await murid("Nanda Lulus", null, { status: "lulus", tanggal_status: tgl(tambahHari(kini, -91)) });
const awal = await murid("Oki Sandi Awal", x1, { wajib_ganti_sandi: true });
for (const m of [a1, a2]) await db.anggota_kelas.create({ data: { kelas_id: pil.id, murid_id: m.id, nomor_absen: m === a1 ? 1 : 2, mulai: tgl(`${th}-07-01`) } });

const ajar = (kelas_id: string, m: string, guru_id: string) => db.pengajaran.create({ data: { semester_id: s.id, kelas_id, mata_pelajaran_id: mapel[m].id, guru_id } });
const gM = await ajar(x1.id, "MTK", mtk.id), gF = await ajar(x1.id, "FIS", fis.id), gI = await ajar(xi1.id, "IND", ind.id), gP = await ajar(pil.id, "FIS", fis.id);
const jadwal = [];
for (let hari = 1; hari <= 5; hari++) for (const [g, a, b, ruang] of [[gM, "07:30", "08:30", "A1"], [gF, "08:30", "09:30", "A1"], [gI, "07:30", "08:30", "B1"], [gP, "10:30", "11:30", "Lab IPA"]] as const)
  jadwal.push({ g, j: await db.jadwal.create({ data: { pengajaran_id: g.id, hari, jam_mulai: a, jam_selesai: b, ruang, berlaku_mulai: tgl(tambahHari(kini, -21)) < s.mulai ? s.mulai : tgl(tambahHari(kini, -21)) } }) });

// Absensi tiga minggu terakhir untuk X-1. Hari ini sengaja dibiarkan kosong.
const semuaX = await db.anggota_kelas.findMany({ where: { kelas_id: x1.id } });
for (let t = tambahHari(kini, -21); t < kini; t = tambahHari(t, 1)) for (const { g, j } of jadwal) {
  if (j.hari !== hariKe(t) || (g !== gM && g !== gF) || tgl(t) < s.mulai) continue;
  const p = await db.pertemuan.create({ data: { jadwal_id: j.id, pengajaran_id: g.id, tanggal: tgl(t), jam_mulai: j.jam_mulai, jam_selesai: j.jam_selesai, diisi_oleh: g === gM ? mtk.pengguna_id : fis.pengguna_id, diisi_at: new Date(`${t}T0${g === gM ? "0:40" : "1:40"}:00Z`) } });
  const sakit = t >= tambahHari(kini, -10) && t <= tambahHari(kini, -8);
  await db.absensi.createMany({ data: semuaX.map((a) => ({ pertemuan_id: p.id, murid_id: a.murid_id, status: a.murid_id === X[1].id && sakit ? "alpa" as const : a.murid_id === X[3].id && hariKe(t) === 1 && g === gF ? "alpa" as const : "hadir" as const })) });
}
await db.izin_murid.create({ data: { murid_id: X[1].id, jenis: "sakit", mulai: tgl(tambahHari(kini, -10)), selesai: tgl(tambahHari(kini, -8)), keterangan: "Surat dokter menyusul", dicatat_oleh: mtk.pengguna_id } });

// Nilai X-1. Skor Aisyah di Matematika mengikuti contoh NIL-02: 80, 75, 70, 85 menghasilkan 78.
const rencana = [["Latihan persamaan", "tugas"], ["Ulangan bab 1", "ulangan"], ["Sumatif tengah semester", "tengah_semester"], ["Sumatif akhir semester", "akhir_semester"], ["Praktik semester ini", "praktik"]] as const;
for (const g of [gM, gF]) {
  for (const [i, [judul, kategori]] of rencana.entries()) {
    const p = await db.penilaian.create({ data: { pengajaran_id: g.id, judul, kategori, tanggal: tgl(tambahHari(kini, -20 + i * 4)), terbit_at: new Date() } });
    await db.nilai.createMany({ data: semuaX.map((a, n) => ({ penilaian_id: p.id, murid_id: a.murid_id, skor: n === 0 && g === gM ? [80, 75, 70, 85, 88][i] : 66 + ((n * 7 + i * 5 + (g === gM ? 0 : 3)) % 30) })) });
  }
  await db.pengajaran.update({ where: { id: g.id }, data: { selesai_at: new Date() } });
}
const isiRapor = { spiritual_predikat: "B" as const, spiritual_deskripsi: KALIMAT.spiritual.B, sosial_predikat: "B" as const, sosial_deskripsi: KALIMAT.sosial.B, catatan_wali: "Pertahankan semangat belajar dan tingkatkan ketelitian saat mengerjakan soal.", ekstrakurikuler: [{ nama: "Pramuka", nilai: "B", keterangan: "Aktif dan disiplin" }], ...(ganjil ? {} : { keputusan: "naik" as const }) };
for (const a of semuaX) {
  const n = X.findIndex((x) => x.id === a.murid_id), status = n === 0 ? "disetujui" : n === 1 ? "dikembalikan" : n === 2 || n === 3 ? "diajukan" : "draf";
  const r = await db.rapor.create({ data: { murid_id: a.murid_id, semester_id: s.id, kelas_id: x1.id, status, ...(n >= 0 && n < 6 ? isiRapor : {}), alasan_kembali: n === 1 ? "Catatan wali kelas perlu menyebut kehadiran murid." : null } });
  if (n === 0) for (const versi of [1, 2]) await db.rapor_versi.create({ data: { rapor_id: r.id, versi, isi: (await susunRapor(r.id, versi)) as object, disetujui_oleh: kepsek.pengguna_id } });
}
const besok = (n: number) => new Date(Date.now() + n * 86400_000);
const tugas = async (g: { id: string }, judul: string, batas_waktu: Date) => { const p = await db.penilaian.create({ data: { pengajaran_id: g.id, judul, kategori: "tugas", tanggal: tgl(kini), dihitung: false } }); return db.tugas.create({ data: { pengajaran_id: g.id, penilaian_id: p.id, judul, instruksi: "Kerjakan di buku tulis, lalu foto dan unggah hasilnya. Tulis nama dan kelas di halaman pertama.", batas_waktu } }); };
const t1 = await tugas(gM, "Soal cerita persamaan linear", besok(5)); await tugas(gF, "Grafik gerak lurus", besok(2));
await db.pengumpulan.create({ data: { tugas_id: t1.id, murid_id: X[2].id, dikumpulkan_at: new Date(), terlambat: false, catatan: "Halaman kedua menyusul" } });
await db.materi.create({ data: { pengajaran_id: gM.id, judul: "Ringkasan persamaan linear", deskripsi: "Baca sebelum mengerjakan tugas.", tautan: "https://id.wikipedia.org/wiki/Persamaan_linear" } });
await db.surat.create({ data: { murid_id: X[2].id, keperluan: "Syarat pendaftaran beasiswa", status: "diajukan", dibuat_at: besok(-2) } });
await db.surat.create({ data: { murid_id: X[3].id, keperluan: "Syarat pembuatan rekening tabungan", status: "menunggu_persetujuan" } });
for (const [i, peringkat, kegiatan, tingkat, lalu] of [[0, "Juara 1", "Olimpiade Matematika", "kabupaten", 30], [3, "Juara 2", "Pencak silat putra", "provinsi", 60]] as const) await db.prestasi.create({ data: { murid_id: X[i].id, peringkat, kegiatan, tingkat, tanggal: tgl(tambahHari(kini, -lalu)) } });
await db.pengumuman.create({ data: { judul: "Pembagian rapor semester ini", isi: "Rapor bisa diunduh dari portal setelah disetujui kepala sekolah.", sasaran: "semua", mulai: tgl(kini), selesai: tgl(tambahHari(kini, 14)), pembuat_id: staf.pengguna_id } });
await db.pengumuman.create({ data: { judul: "Kerja bakti kelas X-1", isi: "Bawa alat kebersihan pada hari Sabtu pagi.", sasaran: "kelas", kelas_id: x1.id, mulai: tgl(kini), selesai: tgl(tambahHari(kini, 7)), pembuat_id: staf.pengguna_id } });
console.log(`Data contoh dibuat. Murid: ${no}. NIS pertama ${X[0].nis}, kata sandi awal: ${awal.nis}. Kata sandi semua akun ada di SEED_PASSWORD pada .env.`);
await db.$disconnect();
