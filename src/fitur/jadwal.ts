import { z } from "zod";
import { acuan, anggotaKelas, anggotaPada, kunciRapor, pastikanMurid, pastikanWali, semesterAktif, ambilSemester } from "./hak";
import { rekapHadir, statusAkhir, type Status } from "./hitung";
import { Galat, isianSalah, takDitemukan } from "./inti/galat";
import { catat, db, rute, SEMUA, type Ktx, type Rute } from "./inti/rute";
import { jamPada } from "./jam";
import { alasanJamDitolak } from "./jam-sekolah";
import { hariIni, hariKe, iso, jamKini, menit, tambahHari, tgl } from "./inti/waktu";

const jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Tulis jam sebagai JJ:MM.");
const tanggal = z.iso.date("Isi tanggal yang benar.");
const isiJadwal = z.object({ pengajaran_id: z.uuid("Pilih mata pelajaran."), hari: z.number().int().min(1, "Pilih hari.").max(5, "Sekolah masuk Senin sampai Jumat."), jam_mulai: jam, jam_selesai: jam, ruang: z.string().trim().min(1, "Isi ruang.").max(40), berlaku_mulai: tanggal.optional() });
/** Kode jadwal: dua angka tahun, satu angka semester, lalu tujuh angka nomor pelajaran. Tetap sama selama semester berjalan. */
const kodeJadwal = (g: { nomor: number; semester: { jenis: string; tahun_ajaran: { nama: string } } }) => `${g.semester.tahun_ajaran.nama.slice(2, 4)}${g.semester.jenis === "ganjil" ? 1 : 2}${String(g.nomor).padStart(7, "0")}`;
export const KET = { pengajaran: { include: { mapel: true, kelas: true, semester: { include: { tahun_ajaran: { select: { nama: true } } } }, guru: { include: { pengguna: { select: { nama: true } } } } } } } as const;
const berlakuPada = (d: Date) => ({ berlaku_mulai: { lte: d }, OR: [{ berlaku_selesai: null }, { berlaku_selesai: { gt: d } }] });

/** JDW-01: bentrok kelas, guru, ruang, dan murid (untuk kelas pilihan). */
async function cekBentrok(j: z.output<typeof isiJadwal>, mulai: string, kecuali?: string) {
  if (menit(j.jam_selesai) <= menit(j.jam_mulai)) throw isianSalah("jam_selesai", "Jam selesai harus setelah jam mulai.");
  const ditolak = alasanJamDitolak(await jamPada(mulai), j);
  if (ditolak) throw isianSalah("jam_mulai", ditolak);
  const p = await db.pengajaran.findUnique({ where: { id: j.pengajaran_id }, include: { kelas: { include: { anggota: { where: { selesai: null } } } } } });
  if (!p) throw takDitemukan();
  const lain = await db.jadwal.findMany({ where: { hari: j.hari, id: { not: kecuali }, jam_mulai: { lt: j.jam_selesai }, jam_selesai: { gt: j.jam_mulai }, OR: [{ berlaku_selesai: null }, { berlaku_selesai: { gt: tgl(mulai) } }], pengajaran: { semester_id: p.semester_id } }, include: { pengajaran: { include: { mapel: true, kelas: { include: { anggota: { where: { selesai: null } } } }, guru: { include: { pengguna: true } } } } } });
  const murid = new Set(p.kelas.anggota.map((a) => a.murid_id));
  for (const l of lain) {
    const x = l.pengajaran, alasan = x.kelas_id === p.kelas_id ? `Kelas ${x.kelas.nama}` : x.guru_id === p.guru_id ? x.guru.pengguna.nama : l.ruang.toLowerCase() === j.ruang.toLowerCase() ? `Ruang ${l.ruang}` : x.kelas.jenis !== p.kelas.jenis || p.kelas.jenis === "pilihan" ? (x.kelas.anggota.some((a) => murid.has(a.murid_id)) ? `Sebagian murid ${p.kelas.nama}` : null) : null;
    if (alasan) throw new Galat(409, "JADWAL_BENTROK", `${alasan} sudah punya jadwal ${x.mapel.nama} (${x.kelas.nama}) pukul ${l.jam_mulai}–${l.jam_selesai}.`);
  }
}
type J = Awaited<ReturnType<typeof ambilJadwal>>[number];
export const ambilJadwal = (where: object, d: Date) => db.jadwal.findMany({ where: { AND: [where, berlakuPada(d)] }, include: KET, orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }] });
export const ringkas = (j: J) => ({ id: j.id, hari: j.hari, jam_mulai: j.jam_mulai, jam_selesai: j.jam_selesai, ruang: j.ruang, pengajaran_id: j.pengajaran_id, mapel: j.pengajaran.mapel.nama, kode: j.pengajaran.mapel.kode, kode_jadwal: kodeJadwal(j.pengajaran), kelas: j.pengajaran.kelas.nama, kelas_id: j.pengajaran.kelas_id, jenis: j.pengajaran.kelas.jenis, guru: j.pengajaran.guru.pengguna.nama });

/** Pertemuan guru dalam rentang tanggal, dari jadwal dikurangi hari libur. */
export async function daftarPertemuan(where: object, dari: string, sampai: string) {
  const s = await semesterAktif();
  const a = dari < iso(s.mulai) ? iso(s.mulai) : dari, b = sampai > iso(s.selesai) ? iso(s.selesai) : sampai;
  if (a > b) return [];
  const [jadwal, libur, isi] = await Promise.all([
    db.jadwal.findMany({ where: { pengajaran: { semester_id: s.id, ...where } }, include: KET }),
    db.hari_libur.findMany({ where: { tanggal: { gte: tgl(a), lte: tgl(b) } } }),
    db.pertemuan.findMany({ where: { tanggal: { gte: tgl(a), lte: tgl(b) }, pengajaran: { semester_id: s.id, ...where } }, include: { absensi: { where: { status: { not: "hadir" } }, select: { id: true } } } }),
  ]);
  const off = new Set(libur.map((l) => iso(l.tanggal))), ada = new Map(isi.map((p) => [`${p.jadwal_id}${iso(p.tanggal)}`, p])), hasil = [];
  for (let t = a; t <= b; t = tambahHari(t, 1)) {
    if (off.has(t)) continue;
    for (const j of jadwal) if (j.hari === hariKe(t) && iso(j.berlaku_mulai) <= t && (!j.berlaku_selesai || iso(j.berlaku_selesai) > t)) {
      const p = ada.get(j.id + t);
      hasil.push({ ...ringkas(j), jadwal_id: j.id, tanggal: t, status: p ? (!p.terlaksana ? "tidak_terlaksana" : p.lengkap ? "terisi" : "belum") : "belum", divalidasi: !!p?.divalidasi_at, tidak_hadir: p?.absensi.length ?? null, terlambat: p ? hariIni(p.diisi_at) !== t : false });
    }
  }
  return hasil.sort((x, y) => x.tanggal.localeCompare(y.tanggal) || x.jam_mulai.localeCompare(y.jam_mulai));
}

/** Catatan kehadiran murid pada satu semester, dengan surat izin sudah diperhitungkan. */
export async function catatanHadir(murid_ids: string[], semester_id: string) {
  const [a, z] = await Promise.all([
    db.absensi.findMany({ where: { murid_id: { in: murid_ids }, pertemuan: { terlaksana: true, pengajaran: { semester_id } } }, select: { murid_id: true, status: true, catatan: true, pertemuan: { select: { tanggal: true, jam_mulai: true, pengajaran: { select: { mapel: { select: { nama: true } } } } } } }, orderBy: [{ pertemuan: { tanggal: "desc" } }, { pertemuan: { jam_mulai: "asc" } }] }),
    db.izin_murid.findMany({ where: { murid_id: { in: murid_ids } } }),
  ]);
  const izin = Map.groupBy(z.map((i) => ({ murid_id: i.murid_id, jenis: i.jenis, mulai: iso(i.mulai), selesai: iso(i.selesai) })), (i) => i.murid_id);
  return a.map((x) => ({ murid_id: x.murid_id, tanggal: iso(x.pertemuan.tanggal), jam: x.pertemuan.jam_mulai, mapel: x.pertemuan.pengajaran.mapel.nama, asli: x.status, catatan: x.catatan, status: statusAkhir(x.status, iso(x.pertemuan.tanggal), izin.get(x.murid_id) ?? []) as Status }));
}

/** Aturan ABS-01: absensi hanya untuk tanggal yang ada jadwalnya, bukan hari libur, dan paling cepat 15 menit sebelum pelajaran. Null berarti boleh diisi. */
export async function alasanBelumBisaDiisi(j: { hari: number; jam_mulai: string; berlaku_mulai: Date; berlaku_selesai: Date | null }, s: { mulai: Date; selesai: Date }, t: string) {
  const kini = hariIni();
  if (j.hari !== hariKe(t) || t < iso(j.berlaku_mulai) || (j.berlaku_selesai && t >= iso(j.berlaku_selesai)) || t < iso(s.mulai) || t > iso(s.selesai)) return "Tidak ada jadwal pelajaran ini di tanggal tersebut.";
  if (await db.hari_libur.findUnique({ where: { tanggal: tgl(t) } })) return "Tanggal ini hari libur.";
  if (t > kini || (t === kini && menit(jamKini()) < menit(j.jam_mulai) - 15)) return "Absensi baru bisa diisi 15 menit sebelum pelajaran.";
  return null;
}
async function lihatPertemuan(k: Ktx) {
  const { jadwalId, tanggal: t } = k.param;
  if (!tanggal.safeParse(t).success) throw takDitemukan();
  const j = await db.jadwal.findUnique({ where: { id: jadwalId }, include: { pengajaran: { include: { mapel: true, kelas: true, semester: true } } } });
  if (!j) throw takDitemukan();
  const g = j.pengajaran, pengampu = g.guru_id === k.p.pegawai_id && k.p.peran === "guru";
  if (!pengampu && k.p.peran !== "kepala_sekolah" && g.kelas.wali_kelas_id !== (k.p.pegawai_id ?? "")) throw takDitemukan();
  return { j, g, t, pengampu };
}

export const ruteJadwal: Rute[] = [
  rute("GET /jadwal", { peran: SEMUA }, async (k) => {
    const s = await semesterAktif(), d = k.q.minggu && tanggal.safeParse(k.q.minggu).success ? tgl(k.q.minggu) : acuan(s);
    let where: object = { pengajaran: { semester_id: s.id, ...(k.q.kelas_id ? { kelas_id: k.q.kelas_id } : {}) } };
    if (k.p.peran === "murid") {
      const a = await db.anggota_kelas.findMany({ where: { murid_id: k.p.murid_id!, ...anggotaPada(d) } });
      where = { pengajaran: { semester_id: s.id, kelas_id: { in: a.map((x) => x.kelas_id) } } };
    } else if (k.p.peran === "guru") {
      if (k.q.kelas_id) await pastikanWali(k.p, k.q.kelas_id);
      else where = { pengajaran: { semester_id: s.id, guru_id: k.p.pegawai_id! } };
    }
    const senin = tambahHari(iso(d), 1 - (d.getUTCDay() || 7));
    return { data: (await ambilJadwal(where, d)).map(ringkas), senin, jam: await jamPada(iso(d)), libur: (await db.hari_libur.findMany({ where: { tanggal: { gte: tgl(senin), lte: tgl(tambahHari(senin, 6)) } } })).map((l) => ({ tanggal: iso(l.tanggal), keterangan: l.keterangan })) };
  }),
  rute("POST /jadwal", { peran: ["staf"], skema: isiJadwal }, async (k) => {
    const mulai = k.isi.berlaku_mulai ?? iso((await semesterAktif()).mulai);
    await cekBentrok(k.isi, mulai);
    const j = await db.jadwal.create({ data: { ...k.isi, berlaku_mulai: tgl(mulai) } });
    await catat(db, k, { aksi: "tambah", tabel: "jadwal", baris_id: j.id, sesudah: j });
    return j;
  }),
  rute("PATCH /jadwal/{id}", { peran: ["staf"], skema: isiJadwal.omit({ pengajaran_id: true }) }, async (k) => {
    const lama = await db.jadwal.findFirst({ where: { id: k.param.id, berlaku_selesai: null } });
    if (!lama) throw takDitemukan();
    const mulai = k.isi.berlaku_mulai ?? hariIni(), isi = { ...k.isi, pengajaran_id: lama.pengajaran_id };
    if (mulai < iso(lama.berlaku_mulai)) throw isianSalah("berlaku_mulai", "Tanggal berlaku tidak boleh sebelum jadwal lama dimulai.");
    await cekBentrok(isi, mulai, lama.id);
    return db.$transaction(async (tx) => {
      const terpakai = await tx.pertemuan.count({ where: { jadwal_id: lama.id } });
      const j = terpakai ? await tx.jadwal.create({ data: { ...isi, berlaku_mulai: tgl(mulai) } }) : await tx.jadwal.update({ where: { id: lama.id }, data: { ...isi, berlaku_mulai: mulai === iso(lama.berlaku_mulai) ? lama.berlaku_mulai : tgl(mulai) } });
      if (terpakai) await tx.jadwal.update({ where: { id: lama.id }, data: { berlaku_selesai: tgl(mulai) } });
      await catat(tx, k, { aksi: "ubah", tabel: "jadwal", baris_id: j.id, sebelum: lama, sesudah: j });
      return j;
    });
  }),
  rute("DELETE /jadwal/{id}", { peran: ["staf"] }, async (k) => {
    const j = await db.jadwal.findFirst({ where: { id: k.param.id, berlaku_selesai: null }, include: { _count: { select: { pertemuan: true } } } });
    if (!j) throw takDitemukan();
    if (j._count.pertemuan) await db.jadwal.update({ where: { id: j.id }, data: { berlaku_selesai: tgl(tambahHari(hariIni(), 1)) } });
    else await db.jadwal.delete({ where: { id: j.id } });
    await catat(db, k, { aksi: "hapus", tabel: "jadwal", baris_id: j.id, sebelum: j });
  }),

  rute("GET /absensi", { peran: ["guru"] }, async (k) => {
    if (k.q.belum_diisi) {
      const kini = jamKini(), t = hariIni();
      return { data: (await daftarPertemuan({ guru_id: k.p.pegawai_id! }, "0000-01-01", t)).filter((p) => p.status === "belum" && (p.tanggal < t || p.jam_selesai <= kini)) };
    }
    const t = tanggal.safeParse(k.q.tanggal).success ? k.q.tanggal : hariIni();
    const libur = await db.hari_libur.findUnique({ where: { tanggal: tgl(t) } });
    return { tanggal: t, libur: libur?.keterangan ?? null, data: await daftarPertemuan({ guru_id: k.p.pegawai_id! }, t, t) };
  }),
  rute("GET /absensi/{jadwalId}/{tanggal}", { peran: ["guru", "kepala_sekolah"] }, async (k) => {
    const { j, g, t, pengampu } = await lihatPertemuan(k);
    const murid = await anggotaKelas(g.kelas_id, tgl(t)), ids = murid.map((m) => m.murid_id);
    const [p, izin, kunci] = await Promise.all([
      db.pertemuan.findUnique({ where: { jadwal_id_tanggal: { jadwal_id: j.id, tanggal: tgl(t) } }, include: { absensi: true } }),
      db.izin_murid.findMany({ where: { murid_id: { in: ids }, mulai: { lte: tgl(t) }, selesai: { gte: tgl(t) } } }), kunciRapor(ids, g.semester)]);
    return { mapel: g.mapel.nama, kelas: g.kelas.nama, tanggal: t, jam_mulai: p?.jam_mulai ?? j.jam_mulai, jam_selesai: p?.jam_selesai ?? j.jam_selesai, ruang: j.ruang, terisi: !!p?.lengkap, terlaksana: p?.terlaksana ?? true, bisa_diubah: pengampu, murid: murid.map((m) => {
      const a = p?.absensi.find((x) => x.murid_id === m.murid_id), z = izin.find((x) => x.murid_id === m.murid_id);
      return { murid_id: m.murid_id, nomor_absen: m.nomor_absen, nama: m.murid.pengguna.nama, nis: m.murid.nis, status: a ? statusAkhir(a.status, t, z ? [{ jenis: z.jenis, mulai: t, selesai: t }] : []) : z?.jenis ?? "hadir", catatan: a?.catatan ?? "", surat: z?.jenis ?? null, terkunci: !kunci(m.murid_id).kehadiran, tercatat: !!a };
    }) };
  }),
  rute("PUT /absensi/{jadwalId}/{tanggal}", { peran: ["guru"], skema: z.object({ terlaksana: z.boolean().default(true), murid: z.array(z.object({ murid_id: z.uuid(), status: z.enum(["hadir", "sakit", "izin", "alpa"]), catatan: z.string().trim().max(200).nullish() })).default([]) }) }, async (k) => {
    const { j, g, t, pengampu } = await lihatPertemuan(k);
    if (!pengampu) throw takDitemukan();
    const belum = await alasanBelumBisaDiisi(j, g.semester, t);
    if (belum) throw new Galat(422, "TANGGAL_TIDAK_SESUAI", belum);
    const anggota = await anggotaKelas(g.kelas_id, tgl(t)), ids = new Set(anggota.map((a) => a.murid_id));
    if (k.isi.terlaksana && (k.isi.murid.length !== ids.size || k.isi.murid.some((m) => !ids.has(m.murid_id)) || new Set(k.isi.murid.map((m) => m.murid_id)).size !== ids.size)) throw new Galat(409, "DATA_BERUBAH", "Daftar murid di kelas ini berubah. Muat ulang halaman.");
    const lama = await db.pertemuan.findUnique({ where: { jadwal_id_tanggal: { jadwal_id: j.id, tanggal: tgl(t) } }, include: { absensi: true } });
    const kunci = await kunciRapor([...ids], g.semester), asli = new Map(lama?.absensi.map((a) => [a.murid_id, a]));
    // Status sakit/izin yang berasal dari surat wali kelas disimpan sebagai alpa, supaya tetap mengikuti suratnya.
    const surat = new Set((await db.izin_murid.findMany({ where: { murid_id: { in: [...ids] }, mulai: { lte: tgl(t) }, selesai: { gte: tgl(t) } } })).map((z) => z.murid_id + z.jenis));
    // Murid yang rapornya terkunci dan belum punya catatan di pertemuan ini dilewati, supaya murid lain tetap bisa diabsen.
    const isi = k.isi.murid.filter((m) => asli.has(m.murid_id) || kunci(m.murid_id).kehadiran).map((m) => ({ ...m, catatan: m.catatan || null, status: surat.has(m.murid_id + m.status) && (asli.get(m.murid_id)?.status ?? "alpa") === "alpa" ? ("alpa" as const) : m.status }));
    const berubah = k.isi.terlaksana ? isi.filter((m) => asli.get(m.murid_id)?.status !== m.status || (asli.get(m.murid_id)?.catatan ?? null) !== m.catatan) : [...asli.values()];
    const wajibBuka = berubah.map((b) => b.murid_id);
    if ((k.isi.terlaksana && !isi.length) || wajibBuka.some((id) => !kunci(id).kehadiran)) throw new Galat(409, "ABSENSI_TERKUNCI", "Rapor murid di kelas ini sudah diajukan, jadi absensinya terkunci.");
    await db.$transaction(async (tx) => {
      const p = lama ? await tx.pertemuan.update({ where: { id: lama.id }, data: { terlaksana: k.isi.terlaksana, lengkap: true, diisi_oleh: k.p.id } }) : await tx.pertemuan.create({ data: { jadwal_id: j.id, pengajaran_id: g.id, tanggal: tgl(t), jam_mulai: j.jam_mulai, jam_selesai: j.jam_selesai, terlaksana: k.isi.terlaksana, diisi_oleh: k.p.id } });
      if (!k.isi.terlaksana) await tx.absensi.deleteMany({ where: { pertemuan_id: p.id } });
      else if (berubah.length) await tx.$executeRaw`
        INSERT INTO absensi (id, pertemuan_id, murid_id, status, catatan, diubah_at)
        SELECT gen_random_uuid(), ${p.id}::uuid, x.murid_id, x.status::"StatusHadir", x.catatan, ${new Date()}
        FROM jsonb_to_recordset(${JSON.stringify((berubah as typeof isi).map((m) => ({ murid_id: m.murid_id, status: m.status, catatan: m.catatan })))}::jsonb) AS x(murid_id uuid, status text, catatan text)
        ON CONFLICT (pertemuan_id, murid_id) DO UPDATE SET status = EXCLUDED.status, catatan = EXCLUDED.catatan, diubah_at = EXCLUDED.diubah_at`;
      const ubah = lama ? berubah.map((m) => ({ murid_id: m.murid_id, dari: asli.get(m.murid_id)?.status ?? null, menjadi: k.isi.terlaksana ? m.status : null })) : isi.filter((m) => m.status !== "hadir").map((m) => ({ murid_id: m.murid_id, dari: null, menjadi: m.status }));
      await catat(tx, k, { aksi: lama ? "ubah" : "isi", tabel: "absensi", baris_id: p.id, sesudah: { kelas: g.kelas.nama, mapel: g.mapel.nama, tanggal: t, terlaksana: k.isi.terlaksana, perubahan: ubah } });
    });
    return { tersimpan: true, tidak_hadir: isi.filter((m) => m.status !== "hadir").length, dilewati: k.isi.terlaksana ? k.isi.murid.length - isi.length : 0 };
  }),
  rute("GET /kehadiran", { peran: ["murid", "guru", "kepala_sekolah"] }, async (k) => {
    const s = await ambilSemester(k.q.semester_id);
    if (k.q.kelas_id) {
      if (k.p.peran === "murid") throw takDitemukan();
      if (k.p.peran === "guru") await pastikanWali(k.p, k.q.kelas_id);
      const a = await anggotaKelas(k.q.kelas_id, acuan(s)), c = Map.groupBy(await catatanHadir(a.map((x) => x.murid_id), s.id), (x) => x.murid_id);
      return { data: a.map((x) => { const isi = c.get(x.murid_id) ?? []; return { murid_id: x.murid_id, nomor_absen: x.nomor_absen, nama: x.murid.pengguna.nama, nis: x.murid.nis, ...rekapHadir(isi), bolos_sebagian: [...Map.groupBy(isi, (i) => i.tanggal).values()].filter((h) => h.some((i) => i.status === "hadir") && h.some((i) => i.status === "alpa")).length }; }) };
    }
    const id = k.p.murid_id ?? k.q.murid_id;
    if (!id || (k.q.murid_id && k.q.murid_id !== id)) throw takDitemukan();
    await pastikanMurid(k.p, id);
    const c = await catatanHadir([id], s.id);
    return { ...rekapHadir(c), rincian: c.filter((x) => x.status !== "hadir").map(({ murid_id: _, ...x }) => x), surat_izin: await db.izin_murid.findMany({ where: { murid_id: id, mulai: { lte: s.selesai }, selesai: { gte: s.mulai } }, orderBy: { mulai: "desc" } }) };
  }),
  rute("GET /izin", { peran: ["murid", "guru", "kepala_sekolah"] }, async (k) => {
    let murid = [k.p.murid_id ?? k.q.murid_id];
    if (k.p.murid_id && k.q.murid_id && k.q.murid_id !== k.p.murid_id) throw takDitemukan();
    if (k.p.peran !== "murid" && k.q.kelas_id) { if (k.p.peran === "guru") await pastikanWali(k.p, k.q.kelas_id); murid = (await anggotaKelas(k.q.kelas_id, tgl(hariIni()))).map((a) => a.murid_id); }
    else { if (!murid[0]) throw takDitemukan(); await pastikanMurid(k.p, murid[0]); }
    return { data: await db.izin_murid.findMany({ where: { murid_id: { in: murid as string[] } }, orderBy: { mulai: "desc" }, include: { murid: { select: { nis: true, pengguna: { select: { nama: true } } } } } }) };
  }),
  rute("POST /izin", { peran: ["guru"], skema: z.object({ murid_id: z.uuid("Pilih murid."), jenis: z.enum(["sakit", "izin"]), mulai: tanggal, selesai: tanggal, keterangan: z.string().trim().min(3, "Isi keterangan.").max(300), file_id: z.uuid().nullish() }) }, async (k) => {
    await wajibWali(k, k.isi.murid_id, k.isi.mulai, k.isi.selesai);
    const z1 = await db.izin_murid.create({ data: { ...k.isi, mulai: tgl(k.isi.mulai), selesai: tgl(k.isi.selesai), dicatat_oleh: k.p.id } });
    await catat(db, k, { aksi: "tambah", tabel: "izin_murid", baris_id: z1.id, sesudah: { ...z1, keterangan: undefined } });
    return z1;
  }),
  rute("PATCH /izin/{id}", { peran: ["guru"], skema: z.object({ jenis: z.enum(["sakit", "izin"]), mulai: tanggal, selesai: tanggal, keterangan: z.string().trim().min(3).max(300), file_id: z.uuid().nullish() }).partial() }, async (k) => {
    const z1 = await db.izin_murid.findUnique({ where: { id: k.param.id } });
    if (!z1) throw takDitemukan();
    await wajibWali(k, z1.murid_id, iso(z1.mulai), iso(z1.selesai));
    const mulai = k.isi.mulai ?? iso(z1.mulai), selesai = k.isi.selesai ?? iso(z1.selesai);
    await wajibWali(k, z1.murid_id, mulai, selesai);
    const baru = await db.izin_murid.update({ where: { id: z1.id }, data: { ...k.isi, mulai: tgl(mulai), selesai: tgl(selesai) } });
    await catat(db, k, { aksi: "ubah", tabel: "izin_murid", baris_id: z1.id, sebelum: { ...z1, keterangan: undefined }, sesudah: { ...baru, keterangan: undefined } });
    return baru;
  }),
  rute("DELETE /izin/{id}", { peran: ["guru"] }, async (k) => {
    const z1 = await db.izin_murid.findUnique({ where: { id: k.param.id } });
    if (!z1) throw takDitemukan();
    await wajibWali(k, z1.murid_id, iso(z1.mulai), iso(z1.selesai));
    await db.izin_murid.delete({ where: { id: z1.id } });
    await catat(db, k, { aksi: "hapus", tabel: "izin_murid", baris_id: z1.id, sebelum: { ...z1, keterangan: undefined } });
  }),
];
async function wajibWali(k: Ktx, murid_id: string, mulai: string, selesai: string) {
  const a = await db.anggota_kelas.findFirst({ where: { murid_id, selesai: null, kelas: { jenis: "reguler", wali_kelas_id: k.p.pegawai_id! } } });
  if (!a) throw takDitemukan();
  if (selesai < mulai) throw isianSalah("selesai", "Tanggal selesai tidak boleh sebelum tanggal mulai.");
  const semester = await db.semester.findMany({ where: { mulai: { lte: tgl(selesai) }, selesai: { gte: tgl(mulai) } } });
  for (const s of semester) if (!(await kunciRapor([murid_id], s))(murid_id).kehadiran) throw new Galat(409, "ABSENSI_TERKUNCI", "Rapor murid ini sudah diajukan, jadi kehadirannya terkunci.");
}
