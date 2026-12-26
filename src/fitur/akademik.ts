import { z } from "zod";
import { anggotaPada } from "./hak";
import type { Tx } from "./inti/db";
import { cekVersi, Galat, isianSalah, statusTakSesuai, takDitemukan } from "./inti/galat";
import { catat, db, rute, type Rute } from "./inti/rute";
import { hariIni, iso, tgl } from "./inti/waktu";

const tanggal = z.iso.date("Isi tanggal yang benar.");
const bobot = z.number().int("Bobot harus bilangan bulat.").min(0).max(100);
const isiSemester = z.object({ mulai: tanggal, selesai: tanggal, tanggal_rapor: tanggal.nullish(), bobot_tugas: bobot, bobot_ulangan: bobot, bobot_tengah: bobot, bobot_akhir: bobot });
const BACA = ["staf", "kepala_sekolah"] as const;
const cek100 = (b: { bobot_tugas: number; bobot_ulangan: number; bobot_tengah: number; bobot_akhir: number }) => {
  const n = b.bobot_tugas + b.bobot_ulangan + b.bobot_tengah + b.bobot_akhir;
  if (n !== 100) throw new Galat(422, "BOBOT_BUKAN_100", `Total bobot harus 100%. Sekarang ${n}%.`);
};
const isiKelas = z.object({ nama: z.string().trim().min(1, "Isi nama kelas.").max(40), tingkat: z.number().int().min(10, "Tingkat 10, 11, atau 12.").max(12, "Tingkat 10, 11, atau 12."), jenis: z.enum(["reguler", "pilihan"]), jurusan: z.enum(["IPA", "IPS"], "Pilih IPA atau IPS.").nullish(), wali_kelas_id: z.uuid().nullish() });
async function cekWali(tahun_ajaran_id: string, wali?: string | null, kecuali?: string) {
  if (!wali) return;
  if (!(await db.pegawai.findFirst({ where: { id: wali, pengguna: { peran: "guru", aktif: true } } }))) throw isianSalah("wali_kelas_id", "Wali kelas harus guru yang aktif.");
  const lain = await db.kelas.findFirst({ where: { tahun_ajaran_id, wali_kelas_id: wali, id: { not: kecuali } } });
  if (lain) throw new Galat(409, "WALI_SUDAH_DIPAKAI", `Guru ini sudah menjadi wali kelas ${lain.nama}.`);
}
async function masukkan(tx: Tx, kelas: { id: string; jenis: string; tahun_ajaran_id: string }, murid_id: string, mulai: string) {
  const ada = await tx.anggota_kelas.findFirst({ where: { murid_id, selesai: null, ...(kelas.jenis === "reguler" ? { kelas: { jenis: "reguler" } } : { kelas_id: kelas.id }) }, include: { kelas: true } });
  if (ada) throw new Galat(409, "SUDAH_PUNYA_KELAS", `Murid ini masih terdaftar di ${ada.kelas.nama}. Pakai pindah kelas.`);
  const akhir = await tx.anggota_kelas.aggregate({ where: { kelas_id: kelas.id }, _max: { nomor_absen: true } });
  return tx.anggota_kelas.create({ data: { kelas_id: kelas.id, murid_id, mulai: tgl(mulai), nomor_absen: (akhir._max.nomor_absen ?? 0) + 1 } });
}

const KELOMPOK = z.enum(["A", "B", "C"], "Pilih kelompok."), NAMA_RAPOR = z.string().trim().max(80).nullish().transform((s) => (s === undefined ? undefined : s || null));
export const ruteAkademik: Rute[] = [
  rute("GET /tahun-ajaran", { peran: [...BACA] }, async () => ({ data: await db.tahun_ajaran.findMany({ orderBy: { mulai: "desc" }, include: { semester: { orderBy: { mulai: "asc" } } } }) })),
  rute("POST /tahun-ajaran", { peran: ["staf"], skema: z.object({ nama: z.string().regex(/^\d{4}\/\d{4}$/, "Tulis seperti 2026/2027."), mulai: tanggal, selesai: tanggal }) }, async (k) => {
    if (k.isi.selesai <= k.isi.mulai) throw isianSalah("selesai", "Tanggal selesai harus setelah tanggal mulai.");
    const t = await db.tahun_ajaran.create({ data: { nama: k.isi.nama, mulai: tgl(k.isi.mulai), selesai: tgl(k.isi.selesai) } });
    await catat(db, k, { aksi: "tambah", tabel: "tahun_ajaran", baris_id: t.id, sesudah: t });
    return t;
  }),
  rute("GET /semester", { peran: ["guru", ...BACA] }, async () => ({ data: await db.semester.findMany({ orderBy: { mulai: "desc" }, include: { tahun_ajaran: { select: { nama: true } } } }) })),
  rute("POST /semester", { peran: ["staf"], skema: isiSemester.extend({ tahun_ajaran_id: z.uuid(), jenis: z.enum(["ganjil", "genap"]) }) }, async (k) => {
    cek100(k.isi);
    if (k.isi.selesai <= k.isi.mulai) throw isianSalah("selesai", "Tanggal selesai harus setelah tanggal mulai.");
    const s = await db.semester.create({ data: { ...k.isi, mulai: tgl(k.isi.mulai), selesai: tgl(k.isi.selesai), tanggal_rapor: k.isi.tanggal_rapor ? tgl(k.isi.tanggal_rapor) : null } });
    await catat(db, k, { aksi: "tambah", tabel: "semester", baris_id: s.id, sesudah: s });
    return s;
  }),
  rute("PATCH /semester/{id}", { peran: ["staf"], skema: isiSemester.partial().extend({ aktif: z.literal(true).optional(), diubah_at: z.string().optional() }) }, async (k) => {
    const s = await db.semester.findUnique({ where: { id: k.param.id } });
    if (!s) throw takDitemukan();
    cekVersi(s.diubah_at, k.isi.diubah_at);
    const { aktif, diubah_at: _, mulai, selesai, tanggal_rapor, ...b } = k.isi, gabung = { ...s, ...b };
    const berubah = (["bobot_tugas", "bobot_ulangan", "bobot_tengah", "bobot_akhir"] as const).some((x) => gabung[x] !== s[x]);
    if (berubah) {
      cek100(gabung);
      if (await db.rapor.count({ where: { semester_id: s.id, status: { not: "draf" } } })) throw new Galat(409, "BOBOT_TERKUNCI", "Bobot tidak bisa diubah karena sudah ada rapor yang diajukan di semester ini.");
    }
    return db.$transaction(async (tx) => {
      if (aktif && !s.aktif) {
        await tx.semester.updateMany({ where: { aktif: true }, data: { aktif: false } });
        await tx.tahun_ajaran.updateMany({ where: { aktif: true, id: { not: s.tahun_ajaran_id } }, data: { aktif: false } });
        await tx.tahun_ajaran.update({ where: { id: s.tahun_ajaran_id }, data: { aktif: true } });
      }
      const baru = await tx.semester.update({ where: { id: s.id }, data: { ...b, ...(aktif ? { aktif } : {}), ...(mulai ? { mulai: tgl(mulai) } : {}), ...(selesai ? { selesai: tgl(selesai) } : {}), ...(tanggal_rapor !== undefined ? { tanggal_rapor: tanggal_rapor ? tgl(tanggal_rapor) : null } : {}) } });
      await catat(tx, k, { aksi: aktif ? "aktifkan" : "ubah", tabel: "semester", baris_id: s.id, sebelum: s, sesudah: baru });
      return baru;
    });
  }),
  rute("GET /hari-libur", { peran: [...BACA] }, async () => ({ data: await db.hari_libur.findMany({ orderBy: { tanggal: "asc" } }) })),
  rute("POST /hari-libur", { peran: ["staf"], skema: z.object({ tanggal, keterangan: z.string().trim().min(2, "Isi keterangan.").max(120) }) }, async (k) => db.hari_libur.create({ data: { tanggal: tgl(k.isi.tanggal), keterangan: k.isi.keterangan } })),
  rute("DELETE /hari-libur/{id}", { peran: ["staf"] }, async (k) => { await db.hari_libur.delete({ where: { id: k.param.id } }); }),

  rute("GET /kelas", { peran: [...BACA] }, async (k) => ({ data: (await db.kelas.findMany({ where: k.q.tahun_ajaran_id ? { tahun_ajaran_id: k.q.tahun_ajaran_id } : { tahun_ajaran: { aktif: true } }, orderBy: [{ jenis: "asc" }, { tingkat: "asc" }, { nama: "asc" }], include: { wali_kelas: { include: { pengguna: { select: { nama: true } } } }, _count: { select: { anggota: { where: { selesai: null } } } } } })).map((x) => ({ id: x.id, nama: x.nama, tingkat: x.tingkat, jenis: x.jenis, jurusan: x.jurusan, wali_kelas_id: x.wali_kelas_id, wali: x.wali_kelas?.pengguna.nama ?? null, jumlah: x._count.anggota })).sort((a, b) => a.jenis.localeCompare(b.jenis) * -1 || a.nama.localeCompare(b.nama, "id", { numeric: true })) })),
  rute("POST /kelas", { peran: ["staf"], skema: isiKelas.extend({ tahun_ajaran_id: z.uuid().optional() }) }, async (k) => {
    const t = k.isi.tahun_ajaran_id ?? (await db.tahun_ajaran.findFirst({ where: { aktif: true } }))?.id;
    if (!t) throw statusTakSesuai("Aktifkan tahun ajaran dulu.");
    if (k.isi.jenis === "reguler" && !k.isi.jurusan) throw isianSalah("jurusan", "Pilih IPA atau IPS.");
    const wali = k.isi.jenis === "reguler" ? k.isi.wali_kelas_id : null;
    await cekWali(t, wali);
    const x = await db.kelas.create({ data: { ...k.isi, jurusan: k.isi.jenis === "reguler" ? k.isi.jurusan : null, wali_kelas_id: wali ?? null, tahun_ajaran_id: t } });
    await catat(db, k, { aksi: "tambah", tabel: "kelas", baris_id: x.id, sesudah: x });
    return x;
  }),
  rute("GET /kelas/{id}", { peran: ["guru", ...BACA] }, async (k) => {
    const x = await db.kelas.findFirst({ where: { id: k.param.id, ...(k.p.peran === "guru" ? { wali_kelas_id: k.p.pegawai_id } : {}) }, include: { tahun_ajaran: true, wali_kelas: { include: { pengguna: { select: { nama: true } } } }, anggota: { where: { selesai: null }, orderBy: { nomor_absen: "asc" }, include: { murid: { select: { id: true, nis: true, nisn: true, pengguna: { select: { nama: true } } } } } }, pengajaran: { where: { semester: { aktif: true } }, include: { mapel: true, guru: { include: { pengguna: { select: { nama: true } } } } }, orderBy: { mapel: { urutan_rapor: "asc" } } } } });
    if (!x) throw takDitemukan();
    return x;
  }),
  rute("PATCH /kelas/{id}", { peran: ["staf"], skema: isiKelas.omit({ jenis: true }).partial() }, async (k) => {
    const x = await db.kelas.findUnique({ where: { id: k.param.id } });
    if (!x) throw takDitemukan();
    if (x.jenis === "pilihan" && k.isi.wali_kelas_id) throw isianSalah("wali_kelas_id", "Kelas pilihan tidak punya wali kelas.");
    if (x.jenis === "pilihan" && k.isi.jurusan) throw isianSalah("jurusan", "Kelas pilihan tidak punya jurusan.");
    await cekWali(x.tahun_ajaran_id, k.isi.wali_kelas_id, x.id);
    const baru = await db.kelas.update({ where: { id: x.id }, data: k.isi });
    await catat(db, k, { aksi: "ubah", tabel: "kelas", baris_id: x.id, sebelum: x, sesudah: baru });
    return baru;
  }),
  rute("POST /kelas/{id}/anggota", { peran: ["staf"], skema: z.object({ murid_id: z.uuid("Pilih murid."), mulai: tanggal.optional() }) }, async (k) => db.$transaction(async (tx) => {
    const x = await tx.kelas.findUnique({ where: { id: k.param.id } }), m = await tx.murid.findUnique({ where: { id: k.isi.murid_id } });
    if (!x || !m) throw takDitemukan();
    if (m.status !== "aktif") throw statusTakSesuai("Murid ini tidak berstatus aktif.");
    const a = await masukkan(tx, x, m.id, k.isi.mulai ?? hariIni());
    await catat(tx, k, { aksi: "tambah", tabel: "anggota_kelas", baris_id: a.id, sesudah: a });
    return a;
  })),
  rute("PATCH /anggota-kelas/{id}", { peran: ["staf"], skema: z.object({ nomor_absen: z.number().int().min(1).max(99).optional(), selesai: tanggal.optional() }) }, async (k) => {
    const a = await db.anggota_kelas.findUnique({ where: { id: k.param.id }, include: { kelas: true } });
    if (!a) throw takDitemukan();
    if (k.isi.selesai && a.kelas.jenis === "reguler") throw statusTakSesuai("Murid harus punya kelas reguler. Pakai pindah kelas.");
    return db.anggota_kelas.update({ where: { id: a.id }, data: { nomor_absen: k.isi.nomor_absen, ...(k.isi.selesai ? { selesai: tgl(k.isi.selesai) } : {}) } });
  }),
  rute("POST /anggota-kelas/{id}/pindah", { peran: ["staf"], skema: z.object({ kelas_tujuan_id: z.uuid("Pilih kelas tujuan."), mulai: tanggal }) }, async (k) => db.$transaction(async (tx) => {
    const a = await tx.anggota_kelas.findFirst({ where: { id: k.param.id, selesai: null }, include: { kelas: true } });
    const tujuan = await tx.kelas.findUnique({ where: { id: k.isi.kelas_tujuan_id } });
    if (!a || !tujuan) throw takDitemukan();
    if (tujuan.id === a.kelas_id || tujuan.jenis !== a.kelas.jenis || tujuan.tahun_ajaran_id !== a.kelas.tahun_ajaran_id) throw isianSalah("kelas_tujuan_id", "Pilih kelas lain dengan jenis dan tahun ajaran yang sama.");
    if (k.isi.mulai < iso(a.mulai)) throw isianSalah("mulai", "Tanggal pindah tidak boleh sebelum murid masuk kelas lama.");
    await tx.anggota_kelas.update({ where: { id: a.id }, data: { selesai: tgl(k.isi.mulai) } });
    const baru = await masukkan(tx, tujuan, a.murid_id, k.isi.mulai);
    if (tujuan.jenis === "reguler") await tx.rapor.updateMany({ where: { murid_id: a.murid_id, kelas_id: a.kelas_id, semester: { aktif: true }, status: { in: ["draf", "dikembalikan"] } }, data: { kelas_id: tujuan.id } });
    await catat(tx, k, { aksi: "pindah_kelas", tabel: "anggota_kelas", baris_id: a.murid_id, sebelum: { kelas: a.kelas.nama }, sesudah: { kelas: tujuan.nama, mulai: k.isi.mulai } });
    return baru;
  })),
  rute("GET /mapel", { peran: [...BACA] }, async () => ({ data: await db.mata_pelajaran.findMany({ orderBy: [{ urutan_rapor: "asc" }, { nama: "asc" }] }) })),
  rute("POST /mapel", { peran: ["staf"], skema: z.object({ kode: z.string().trim().min(2, "Isi kode.").max(12).toUpperCase(), nama: z.string().trim().min(2, "Isi nama.").max(80), batas_tuntas: z.number().int().min(0).max(100).default(75), urutan_rapor: z.number().int().min(0).max(999).default(50), kelompok: KELOMPOK.default("A"), nama_rapor: NAMA_RAPOR }) }, async (k) => db.mata_pelajaran.create({ data: k.isi })),
  rute("PATCH /mapel/{id}", { peran: ["staf"], skema: z.object({ nama: z.string().trim().min(2).max(80), batas_tuntas: z.number().int().min(0).max(100), urutan_rapor: z.number().int().min(0).max(999), kelompok: KELOMPOK, nama_rapor: NAMA_RAPOR, aktif: z.boolean() }).partial() }, async (k) => {
    const lama = await db.mata_pelajaran.findUniqueOrThrow({ where: { id: k.param.id } }), baru = await db.mata_pelajaran.update({ where: { id: lama.id }, data: k.isi });
    await catat(db, k, { aksi: "ubah", tabel: "mata_pelajaran", baris_id: lama.id, sebelum: lama, sesudah: baru });
    return baru;
  }),
  rute("GET /pengajaran", { peran: ["guru", ...BACA] }, async (k) => ({ data: (await db.pengajaran.findMany({ where: { ...(k.p.peran === "guru" ? { guru_id: k.p.pegawai_id! } : {}), ...(k.q.semester_id ? { semester_id: k.q.semester_id } : { semester: { aktif: true } }), ...(k.q.kelas_id ? { kelas_id: k.q.kelas_id } : {}) }, include: { mapel: true, kelas: true, guru: { include: { pengguna: { select: { nama: true } } } } } })).map((x) => ({ id: x.id, mapel: x.mapel.nama, batas_tuntas: x.mapel.batas_tuntas, kelas: x.kelas.nama, kelas_id: x.kelas_id, jenis: x.kelas.jenis, guru_id: x.guru_id, guru: x.guru.pengguna.nama, selesai_at: x.selesai_at })).sort((a, b) => a.kelas.localeCompare(b.kelas, "id", { numeric: true }) || a.mapel.localeCompare(b.mapel)) })),
  rute("POST /pengajaran", { peran: ["staf"], skema: z.object({ semester_id: z.uuid().optional(), kelas_id: z.uuid("Pilih kelas."), mata_pelajaran_id: z.uuid("Pilih mata pelajaran."), guru_id: z.uuid("Pilih guru.") }) }, async (k) => {
    const s = k.isi.semester_id ?? (await db.semester.findFirst({ where: { aktif: true } }))?.id;
    if (!s) throw statusTakSesuai("Aktifkan semester dulu.");
    if (!(await db.pegawai.findFirst({ where: { id: k.isi.guru_id, pengguna: { peran: "guru", aktif: true } } }))) throw isianSalah("guru_id", "Pilih guru yang aktif.");
    if (await db.pengajaran.findFirst({ where: { semester_id: s, kelas_id: k.isi.kelas_id, mata_pelajaran_id: k.isi.mata_pelajaran_id } })) throw new Galat(409, "PENGAMPU_SUDAH_ADA", "Mata pelajaran ini sudah punya guru di kelas itu. Ganti gurunya, jangan menambah yang baru.");
    const x = await db.pengajaran.create({ data: { ...k.isi, semester_id: s } });
    await catat(db, k, { aksi: "tambah", tabel: "pengajaran", baris_id: x.id, sesudah: x });
    return x;
  }),
  rute("PATCH /pengajaran/{id}", { peran: ["staf"], skema: z.object({ guru_id: z.uuid("Pilih guru.") }) }, async (k) => {
    if (!(await db.pegawai.findFirst({ where: { id: k.isi.guru_id, pengguna: { peran: "guru", aktif: true } } }))) throw isianSalah("guru_id", "Pilih guru yang aktif.");
    const lama = await db.pengajaran.findUniqueOrThrow({ where: { id: k.param.id }, include: { semester: true } });
    if (!lama.semester.aktif) throw statusTakSesuai("Semester ini sudah lewat.");
    const bentrok = await db.jadwal.findMany({ where: { pengajaran_id: lama.id, berlaku_selesai: null } });
    for (const j of bentrok) {
      const b = await db.jadwal.findFirst({ where: { hari: j.hari, berlaku_selesai: null, jam_mulai: { lt: j.jam_selesai }, jam_selesai: { gt: j.jam_mulai }, pengajaran: { guru_id: k.isi.guru_id, semester_id: lama.semester_id, id: { not: lama.id } } }, include: { pengajaran: { include: { kelas: true } } } });
      if (b) throw new Galat(409, "JADWAL_BENTROK", `Guru ini sudah mengajar ${b.pengajaran.kelas.nama} pukul ${b.jam_mulai}–${b.jam_selesai} di hari yang sama.`);
    }
    const baru = await db.pengajaran.update({ where: { id: lama.id }, data: { guru_id: k.isi.guru_id } });
    await catat(db, k, { aksi: "ganti_guru", tabel: "pengajaran", baris_id: lama.id, sebelum: { guru_id: lama.guru_id }, sesudah: { guru_id: baru.guru_id } });
    return baru;
  }),
  rute("POST /naik-kelas", { peran: ["staf"], skema: z.object({ kelas_asal_id: z.uuid(), mulai: tanggal, murid: z.array(z.object({ murid_id: z.uuid(), kelas_tujuan_id: z.uuid().nullable() })).min(1) }) }, async (k) => db.$transaction(async (tx) => {
    const asal = await tx.kelas.findFirst({ where: { id: k.isi.kelas_asal_id, jenis: "reguler" }, include: { anggota: { where: { selesai: null } } } });
    if (!asal) throw takDitemukan();
    const rapor = await tx.rapor.findMany({ where: { kelas_id: asal.id, semester: { jenis: "genap", tahun_ajaran_id: asal.tahun_ajaran_id }, status: "disetujui" } });
    const peta = new Map(rapor.map((r) => [r.murid_id, r])), belum = asal.anggota.filter((a) => !peta.get(a.murid_id)?.keputusan);
    if (belum.length) throw new Galat(409, "RAPOR_BELUM_DISETUJUI", `${belum.length} rapor semester genap di ${asal.nama} belum disetujui.`);
    const tujuan = new Map((await tx.kelas.findMany({ where: { id: { in: k.isi.murid.flatMap((m) => m.kelas_tujuan_id ?? []) }, jenis: "reguler" } })).map((x) => [x.id, x]));
    let pindah = 0, lulus = 0;
    for (const m of k.isi.murid) {
      const a = asal.anggota.find((x) => x.murid_id === m.murid_id), r = peta.get(m.murid_id);
      if (!a || !r) throw takDitemukan();
      if (r.keputusan === "lulus") {
        await tx.anggota_kelas.updateMany({ where: { murid_id: m.murid_id, selesai: null }, data: { selesai: tgl(k.isi.mulai) } });
        await tx.murid.update({ where: { id: m.murid_id }, data: { status: "lulus", tanggal_status: tgl(k.isi.mulai) } });
        lulus++; continue;
      }
      const t = m.kelas_tujuan_id && tujuan.get(m.kelas_tujuan_id);
      if (!t || t.tahun_ajaran_id === asal.tahun_ajaran_id || t.tingkat !== asal.tingkat + (r.keputusan === "naik" ? 1 : 0)) throw isianSalah("kelas_tujuan_id", `Kelas tujuan harus kelas tingkat ${asal.tingkat + (r.keputusan === "naik" ? 1 : 0)} di tahun ajaran baru.`);
      await tx.anggota_kelas.updateMany({ where: { murid_id: m.murid_id, selesai: null }, data: { selesai: tgl(k.isi.mulai) } });
      await masukkan(tx, t, m.murid_id, k.isi.mulai);
      pindah++;
    }
    await catat(tx, k, { aksi: "naik_kelas", tabel: "kelas", baris_id: asal.id, sesudah: { pindah, lulus } });
    return { pindah, lulus };
  }, { timeout: 30_000 })),
];
export { anggotaPada };
