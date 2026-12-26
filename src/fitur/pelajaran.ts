import { z } from "zod";
import { acuan, anggotaKelas, kunciRapor } from "./hak";
import { rekapHadir, statusAkhir, type Status } from "./hitung";
import { Galat, isianSalah, takDitemukan } from "./inti/galat";
import { catat, db, rute, type Ktx, type Rute } from "./inti/rute";
import { hariIni, iso, tgl } from "./inti/waktu";
import { alasanBelumBisaDiisi, ambilJadwal, daftarPertemuan, KET, ringkas } from "./jadwal";

/** Halaman detail pelajaran: RPS, peserta, jurnal pertemuan, dan rekap. Dibuka guru pengampu dan murid kelas itu.
 *  Murid melihat nama dan status kehadiran teman sekelasnya. NIS dan keterangan hanya tampil di jurnal pertemuan. */
export async function buka(k: Ktx, id: string) {
  const g = await db.pengajaran.findUnique({ where: { id }, include: { ...KET.pengajaran.include, semester: true } });
  if (!g) throw takDitemukan();
  const guru = k.p.peran === "guru";
  if (guru && g.guru_id !== k.p.pegawai_id) throw takDitemukan();
  const anggota = await anggotaKelas(g.kelas_id, acuan(g.semester));
  if (!guru && !anggota.some((a) => a.murid_id === k.p.murid_id)) throw takDitemukan();
  return { g, guru, anggota };
}
const orang = (a: Awaited<ReturnType<typeof anggotaKelas>>[number], guru: boolean, saya: string | null) => ({ nomor_absen: a.nomor_absen, nama: a.murid.pengguna.nama, saya: a.murid_id === saya, ...(guru ? { murid_id: a.murid_id, nis: a.murid.nis } : {}) });
async function suratIzin(ids: string[]) {
  const z1 = await db.izin_murid.findMany({ where: { murid_id: { in: ids } } });
  return Map.groupBy(z1.map((x) => ({ murid_id: x.murid_id, jenis: x.jenis, mulai: iso(x.mulai), selesai: iso(x.selesai) })), (x) => x.murid_id);
}
/** Satu pertemuan di jurnal, setelah hak aksesnya diperiksa. */
export async function bukaPertemuan(k: Ktx) {
  const { jadwalId, tanggal: t } = k.param;
  if (!z.iso.date().safeParse(t).success) throw takDitemukan();
  const j = await db.jadwal.findUnique({ where: { id: jadwalId }, include: { pengajaran: { include: { semester: true, mapel: true, kelas: true } } } });
  if (!j) throw takDitemukan();
  const g = j.pengajaran, guru = k.p.peran === "guru";
  if (guru && g.guru_id !== k.p.pegawai_id) throw takDitemukan();
  const anggota = await anggotaKelas(g.kelas_id, tgl(t));
  if (!guru && !anggota.some((a) => a.murid_id === k.p.murid_id)) throw takDitemukan();
  return { j, g, t, guru, anggota, kunci: { jadwal_id_tanggal: { jadwal_id: j.id, tanggal: tgl(t) } } };
}
const teks = (pesan: string, maks = 500) => z.string().trim().min(1, pesan).max(maks, `Paling panjang ${maks} karakter.`);
/** Boleh kosong. Di tabel tampil sebagai tanda "-". */
const boleh = (maks: number) => z.string().trim().max(maks, `Paling panjang ${maks} karakter.`).default("");
const isiRps = z.object({
  materi: z.array(z.object({ id: z.uuid().optional(), cp: teks("Isi capaian pembelajaran."), materi: teks("Isi materi."), metode: boleh(200), alokasi: boleh(60) })).max(40, "Paling banyak 40 baris."),
  evaluasi: z.array(z.object({ aspek: teks("Isi aspek evaluasi.", 120), rencana: teks("Isi rencana evaluasi.") })).max(20, "Paling banyak 20 baris."),
  referensi: z.array(z.object({ referensi: teks("Isi referensi.") })).max(30, "Paling banyak 30 baris."),
});
const RPS = { rps_materi: { orderBy: { urutan: "asc" as const } }, rps_evaluasi: { orderBy: { urutan: "asc" as const } }, rps_referensi: { orderBy: { urutan: "asc" as const } } };

export const rutePelajaran: Rute[] = [
  rute("GET /pelajaran/{id}", { peran: ["murid", "guru"] }, async (k) => {
    const { g } = await buka(k, k.param.id), jadwal = await ambilJadwal({ pengajaran_id: g.id }, acuan(g.semester)), p = await db.pertemuan.findMany({ where: { pengajaran_id: g.id, terlaksana: true, lengkap: true }, select: { divalidasi_at: true } }), sah = p.filter((x) => x.divalidasi_at).length;
    return { id: g.id, mapel: g.mapel.nama, kelas: g.kelas.nama, guru: g.guru.pengguna.nama, jadwal: jadwal.map(ringkas), terhitung: sah, belum_divalidasi: p.length - sah };
  }),
  rute("GET /pelajaran/{id}/rps", { peran: ["murid", "guru"] }, async (k) => {
    const { g, guru } = await buka(k, k.param.id), r = await db.pengajaran.findUniqueOrThrow({ where: { id: g.id }, include: RPS });
    const sumber = guru ? await db.pengajaran.findMany({ where: { id: { not: g.id }, guru_id: g.guru_id, mata_pelajaran_id: g.mata_pelajaran_id, rps_materi: { some: {} } }, include: { kelas: { select: { nama: true } }, semester: { include: { tahun_ajaran: { select: { nama: true } } } } }, orderBy: { semester: { mulai: "desc" } }, take: 20 }) : [];
    return { materi: r.rps_materi.map(({ pengajaran_id: _, urutan: _u, ...x }) => x), evaluasi: r.rps_evaluasi.map((x) => ({ aspek: x.aspek, rencana: x.rencana })), referensi: r.rps_referensi.map((x) => ({ referensi: x.referensi })), sumber: sumber.map((x) => ({ id: x.id, nama: `${x.kelas.nama}, ${x.semester.tahun_ajaran.nama} ${x.semester.jenis}` })) };
  }),
  rute("PUT /pelajaran/{id}/rps", { peran: ["guru"], skema: isiRps }, async (k) => {
    const { g } = await buka(k, k.param.id), lama = new Set((await db.rps_materi.findMany({ where: { pengajaran_id: g.id }, select: { id: true } })).map((x) => x.id)), tetap = k.isi.materi.flatMap((x) => (x.id && lama.has(x.id) ? [x.id] : []));
    await db.$transaction(async (tx) => {
      // Baris materi yang tetap ada dipertahankan id-nya, karena jurnal pertemuan menunjuk ke sana.
      await tx.rps_materi.deleteMany({ where: { pengajaran_id: g.id, id: { notIn: tetap } } });
      for (const [i, { id, ...x }] of k.isi.materi.entries()) { if (id && lama.has(id)) await tx.rps_materi.update({ where: { id }, data: { ...x, urutan: i + 1 } }); else await tx.rps_materi.create({ data: { ...x, urutan: i + 1, pengajaran_id: g.id } }); }
      await tx.rps_evaluasi.deleteMany({ where: { pengajaran_id: g.id } }); await tx.rps_evaluasi.createMany({ data: k.isi.evaluasi.map((x, i) => ({ ...x, urutan: i + 1, pengajaran_id: g.id })) });
      await tx.rps_referensi.deleteMany({ where: { pengajaran_id: g.id } }); await tx.rps_referensi.createMany({ data: k.isi.referensi.map((x, i) => ({ ...x, urutan: i + 1, pengajaran_id: g.id })) });
    });
    return { tersimpan: true };
  }),
  /** Menyalin RPS dari kelas lain yang diajar guru ini, supaya tidak mengetik ulang untuk setiap kelas. */
  rute("POST /pelajaran/{id}/rps/salin", { peran: ["guru"], skema: z.object({ dari: z.uuid("Pilih kelas asal.") }) }, async (k) => {
    const { g } = await buka(k, k.param.id), a = await db.pengajaran.findFirst({ where: { id: k.isi.dari, guru_id: g.guru_id, mata_pelajaran_id: g.mata_pelajaran_id }, include: RPS });
    if (!a) throw takDitemukan();
    if (await db.rps_materi.count({ where: { pengajaran_id: g.id } })) throw new Galat(409, "RPS_SUDAH_ADA", "RPS di kelas ini sudah ada isinya.");
    const pindah = <T extends { id: string; pengajaran_id: string }>(x: T[]) => x.map(({ id: _, ...y }) => ({ ...y, pengajaran_id: g.id }));
    await db.$transaction([db.rps_evaluasi.deleteMany({ where: { pengajaran_id: g.id } }), db.rps_referensi.deleteMany({ where: { pengajaran_id: g.id } }), db.rps_materi.createMany({ data: pindah(a.rps_materi) }), db.rps_evaluasi.createMany({ data: pindah(a.rps_evaluasi) }), db.rps_referensi.createMany({ data: pindah(a.rps_referensi) })]);
    return { tersimpan: true };
  }),

  /** Peserta dan rekap. Hanya pertemuan yang sudah divalidasi murid yang dihitung. Rapor tetap memakai semua absensi guru. */
  rute("GET /pelajaran/{id}/rekap", { peran: ["murid", "guru"] }, async (k) => {
    const { g, guru, anggota } = await buka(k, k.param.id), ids = anggota.map((a) => a.murid_id);
    const [pertemuan, surat] = await Promise.all([db.pertemuan.findMany({ where: { pengajaran_id: g.id, terlaksana: true }, orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }], include: { absensi: { where: { murid_id: { in: ids } }, select: { murid_id: true, status: true } } } }), suratIzin(ids)]);
    const status = new Map(pertemuan.flatMap((p) => p.absensi.map((a) => [p.id + a.murid_id, statusAkhir(a.status, iso(p.tanggal), surat.get(a.murid_id) ?? [])] as const)));
    return {
      pertemuan: pertemuan.map((p) => ({ id: p.id, tanggal: iso(p.tanggal), jam_mulai: p.jam_mulai, divalidasi: !!p.divalidasi_at, ...(guru ? { jadwal_id: p.jadwal_id } : {}) })),
      murid: anggota.map((a) => {
        const isi = (hanyaSah: boolean) => pertemuan.flatMap((p) => { const s = status.get(p.id + a.murid_id); return s && (!hanyaSah || p.divalidasi_at) ? [{ id: p.id, tanggal: iso(p.tanggal), status: s }] : []; }), { hadir, sakit, izin, alpa, total, persen } = rekapHadir(isi(true));
        return { ...orang(a, guru, k.p.murid_id), hadir, sakit, izin, alpa, total, persen, status: Object.fromEntries(isi(false).map((x) => [x.id, x.status])) };
      }),
    };
  }),
  rute("GET /pelajaran/{id}/jurnal", { peran: ["murid", "guru"] }, async (k) => {
    const { g } = await buka(k, k.param.id), p = await daftarPertemuan({ id: g.id }, "0000-01-01", hariIni());
    return { data: p.reverse().map((x) => ({ jadwal_id: x.jadwal_id, tanggal: x.tanggal, jam_mulai: x.jam_mulai, jam_selesai: x.jam_selesai, ruang: x.ruang, status: x.status, divalidasi: x.divalidasi })) };
  }),
  /** Dibaca berulang setiap beberapa detik oleh halaman jurnal, jadi isinya hanya satu pertemuan. */
  rute("GET /jurnal/{jadwalId}/{tanggal}", { peran: ["murid", "guru"] }, async (k) => {
    const { j, g, t, guru, anggota, kunci } = await bukaPertemuan(k), ids = anggota.map((a) => a.murid_id);
    const [p, surat, terbuka, belum] = await Promise.all([db.pertemuan.findUnique({ where: kunci, include: { absensi: true, rps_materi: { select: { id: true, materi: true } } } }), suratIzin(ids), kunciRapor(ids, g.semester), alasanBelumBisaDiisi(j, g.semester, t)]);
    const batal = p && !p.terlaksana;
    return {
      tanggal: t, jam_mulai: p?.jam_mulai ?? j.jam_mulai, jam_selesai: p?.jam_selesai ?? j.jam_selesai, ruang: j.ruang, terlaksana: !batal, lengkap: !!p?.lengkap && !batal, topik: p?.topik ?? "", rps_materi: p?.rps_materi ?? null,
      // Siapa yang memvalidasi hanya tercatat di log, tidak ditampilkan ke murid atau guru.
      divalidasi: !!p?.divalidasi_at,
      ...(guru ? { alasan: batal ? "Pertemuan ini ditandai tidak terlaksana. Ubah di menu Absensi." : belum } : {}),
      murid: anggota.map((a) => {
        const s = p?.absensi.find((x) => x.murid_id === a.murid_id), z1 = surat.get(a.murid_id) ?? [];
        return { ...orang(a, guru, k.p.murid_id), status: s ? statusAkhir(s.status, t, z1) : null, keterangan: s?.catatan ?? "", ...(guru ? { surat: z1.find((x) => x.mulai <= t && t <= x.selesai)?.jenis ?? null, terkunci: !terbuka(a.murid_id).kehadiran } : {}) };
      }),
    };
  }),
  /** Guru mengabsen satu murid atau lebih, atau mengisi topik. Setiap klik langsung tersimpan dan terlihat murid. */
  rute("PATCH /jurnal/{jadwalId}/{tanggal}", { peran: ["guru"], skema: z.object({ murid: z.array(z.object({ murid_id: z.uuid(), status: z.enum(["hadir", "sakit", "izin", "alpa"]).optional(), keterangan: z.string().trim().max(200, "Paling panjang 200 karakter.").optional() })).max(60).optional(), topik: z.string().trim().max(1000, "Paling panjang 1.000 karakter.").optional(), rps_materi_id: z.uuid().nullable().optional() }) }, async (k) => {
    const { j, g, t, anggota, kunci } = await bukaPertemuan(k), ids = anggota.map((a) => a.murid_id), belum = await alasanBelumBisaDiisi(j, g.semester, t);
    if (belum) throw new Galat(422, "TANGGAL_TIDAK_SESUAI", belum);
    const daftar = k.isi.murid ?? [], terbuka = await kunciRapor(ids, g.semester);
    if (daftar.some((m) => !ids.includes(m.murid_id))) throw new Galat(409, "DATA_BERUBAH", "Daftar murid di kelas ini berubah. Muat ulang halaman.");
    if (daftar.some((m) => !terbuka(m.murid_id).kehadiran)) throw new Galat(409, "ABSENSI_TERKUNCI", "Rapor murid ini sudah diajukan, jadi absensinya terkunci.");
    if (k.isi.rps_materi_id && !(await db.rps_materi.count({ where: { id: k.isi.rps_materi_id, pengajaran_id: g.id } }))) throw isianSalah("rps_materi_id", "Pilih materi dari RPS pelajaran ini.");
    const surat = await suratIzin(daftar.map((m) => m.murid_id));
    return db.$transaction(async (tx) => {
      const p = await tx.pertemuan.upsert({ where: kunci, update: {}, create: { jadwal_id: j.id, pengajaran_id: g.id, tanggal: tgl(t), jam_mulai: j.jam_mulai, jam_selesai: j.jam_selesai, diisi_oleh: k.p.id, lengkap: false } });
      // Dikunci supaya dua klik yang datang bersamaan tidak saling melewatkan saat menghitung kelengkapan.
      await tx.$queryRaw`SELECT 1 FROM pertemuan WHERE id = ${p.id}::uuid FOR UPDATE`;
      if (!p.terlaksana) throw new Galat(409, "TIDAK_TERLAKSANA", "Pertemuan ini ditandai tidak terlaksana. Ubah di menu Absensi.");
      const asli = new Map((await tx.absensi.findMany({ where: { pertemuan_id: p.id } })).map((a) => [a.murid_id, a.status as Status]));
      if (daftar.some((m) => !m.status && !asli.has(m.murid_id))) throw isianSalah("murid", "Pilih status kehadiran dulu sebelum menulis keterangan.");
      const ubah = daftar.flatMap(({ murid_id, status }) => (status ? [{ murid_id, status }] : [])).map((m) => {
        // Status yang sama dengan surat wali kelas disimpan sebagai alpa, supaya tetap mengikuti suratnya.
        const bersurat = (surat.get(m.murid_id) ?? []).some((x) => x.jenis === m.status && x.mulai <= t && t <= x.selesai);
        return { murid_id: m.murid_id, dari: asli.get(m.murid_id) ?? null, menjadi: bersurat && (asli.get(m.murid_id) ?? "alpa") === "alpa" ? ("alpa" as const) : m.status };
      }).filter((m) => m.dari !== m.menjadi);
      for (const m of ubah) { asli.set(m.murid_id, m.menjadi); await tx.absensi.upsert({ where: { pertemuan_id_murid_id: { pertemuan_id: p.id, murid_id: m.murid_id } }, update: { status: m.menjadi }, create: { pertemuan_id: p.id, murid_id: m.murid_id, status: m.menjadi } }); }
      for (const m of daftar) if (m.keterangan !== undefined) await tx.absensi.update({ where: { pertemuan_id_murid_id: { pertemuan_id: p.id, murid_id: m.murid_id } }, data: { catatan: m.keterangan || null } });
      // Murid yang rapornya terkunci dan belum tercatat tidak bisa diabsen lagi, jadi tidak ditunggu.
      const lengkap = asli.size > 0 && ids.every((id) => asli.has(id) || !terbuka(id).kehadiran);
      await tx.pertemuan.update({ where: { id: p.id }, data: { lengkap, ...(k.isi.topik !== undefined ? { topik: k.isi.topik || null } : {}), ...(k.isi.rps_materi_id !== undefined ? { rps_materi_id: k.isi.rps_materi_id } : {}) } });
      const penting = ubah.filter((m) => m.dari || m.menjadi !== "hadir");
      if (penting.length) await catat(tx, k, { aksi: penting.some((m) => m.dari) ? "ubah" : "isi", tabel: "absensi", baris_id: p.id, sesudah: { kelas: g.kelas.nama, mapel: g.mapel.nama, tanggal: t, perubahan: penting } });
      return { tersimpan: true, lengkap };
    });
  }),
  /** Murid menulis topik, memilih RPS materi, dan menyatakan pertemuan memang berlangsung. Cukup satu murid per pertemuan. Absensinya tidak ikut berubah,
   *  dan setelah divalidasi hanya guru yang bisa memperbaiki topiknya. */
  rute("POST /jurnal/{jadwalId}/{tanggal}/validasi", { peran: ["murid"], skema: z.object({ topik: teks("Isi topik yang dibahas.", 1000), rps_materi_id: z.uuid("Pilih RPS materi.") }) }, async (k) => {
    const { kunci, g, t } = await bukaPertemuan(k), p = await db.pertemuan.findUnique({ where: kunci });
    if (!p || !p.terlaksana || !p.lengkap) throw new Galat(409, "ABSENSI_BELUM_LENGKAP", p && !p.terlaksana ? "Pertemuan ini ditandai tidak terlaksana oleh guru." : "Guru belum selesai mengabsen pertemuan ini.");
    if (!(await db.rps_materi.count({ where: { id: k.isi.rps_materi_id, pengajaran_id: g.id } }))) throw isianSalah("rps_materi_id", "Pilih materi dari RPS pelajaran ini.");
    const n = (await db.pertemuan.updateMany({ where: { id: p.id, divalidasi_at: null }, data: { topik: k.isi.topik, rps_materi_id: k.isi.rps_materi_id, divalidasi_oleh: k.p.murid_id, divalidasi_at: new Date() } })).count;
    if (!n) throw new Galat(409, "SUDAH_DIVALIDASI", "Pertemuan ini baru saja divalidasi teman sekelas Anda.");
    await catat(db, k, { aksi: "validasi", tabel: "absensi", baris_id: p.id, sesudah: { kelas: g.kelas.nama, mapel: g.mapel.nama, tanggal: t, topik: k.isi.topik } });
    return { divalidasi: true };
  }),
];
