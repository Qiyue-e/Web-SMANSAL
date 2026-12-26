import { z } from "zod";
import { acuan, ambilSemester, anggotaKelas, anggotaPada, kunciRapor, pastikanPengampu, pengajaranMurid } from "./hak";
import { KALIMAT, nilaiAkhir, nilaiPraktik, predikat, rataRata, type Bobot } from "./hitung";
import type { Tx } from "./inti/db";
import { cekVersi, Galat, isianSalah, statusTakSesuai, takDitemukan } from "./inti/galat";
import { catat, catatBanyak, db, rute, type Ktx, type Rute } from "./inti/rute";
import { hariIni, tgl } from "./inti/waktu";
import { buatXlsx, TIPE_XLSX, unduh } from "./inti/xlsx";

const isiPenilaian = z.object({ judul: z.string().trim().min(2, "Isi judul.").max(100), kategori: z.enum(["tugas", "ulangan", "tengah_semester", "akhir_semester", "praktik"]), tanggal: z.iso.date("Isi tanggal."), dihitung: z.boolean() });
export const skorSah = z.number("Skor harus angka.").min(0, "Skor paling kecil 0.").max(100, "Skor paling besar 100.").refine((n) => /^\d+(\.\d{1,2})?$/.test(String(n)), "Skor paling banyak dua angka di belakang koma.");
const terkunci = () => new Galat(409, "NILAI_TERKUNCI", "Rapor murid ini sudah diajukan, jadi nilainya terkunci.");
export const bobotDari = (s: { bobot_tugas: number; bobot_ulangan: number; bobot_tengah: number; bobot_akhir: number }): Bobot => ({ tugas: s.bobot_tugas, ulangan: s.bobot_ulangan, tengah_semester: s.bobot_tengah, akhir_semester: s.bobot_akhir });

/** Nilai pengetahuan dan praktik sementara setiap murid untuk satu atau beberapa pengajaran. Kunci peta: pengajaran_id + murid_id. */
export async function nilaiMassal(pengajaran_ids: string[], bobot: Bobot, murid_ids?: string[]) {
  const n = await db.nilai.findMany({ where: { penilaian: { pengajaran_id: { in: pengajaran_ids }, dihitung: true }, ...(murid_ids ? { murid_id: { in: murid_ids } } : {}) }, select: { murid_id: true, skor: true, dikecualikan: true, penilaian: { select: { pengajaran_id: true, kategori: true } } } });
  const g = Map.groupBy(n, (x) => x.penilaian.pengajaran_id + x.murid_id);
  return new Map([...g].map(([k, v]) => { const s = v.map((x) => ({ kategori: x.penilaian.kategori, dihitung: true, dikecualikan: x.dikecualikan, skor: x.skor?.toString() ?? null })); return [k, { pengetahuan: nilaiAkhir(bobot, s), praktik: nilaiPraktik(s) }] as const; }));
}
/** Nilai pengetahuan saja. Ini yang dipakai sebagai nilai akhir di beranda, riwayat akademik, dan rekap. */
export const nilaiAkhirMassal = async (...a: Parameters<typeof nilaiMassal>) => new Map([...(await nilaiMassal(...a))].map(([k, v]) => [k, v.pengetahuan]));

/** Menyimpan skor dengan riwayat (NIL-03). Dipakai tabel nilai dan penilaian tugas. */
export async function simpanSkor(tx: Tx, k: Ktx, p: { id: string; judul: string; terbit_at: Date | null; pengajaran_id: string }, baris: { murid_id: string; skor: number | null; dikecualikan?: boolean; diubah_at?: string | null }[], alasan?: string | null) {
  const lama = new Map((await tx.nilai.findMany({ where: { penilaian_id: p.id, murid_id: { in: baris.map((b) => b.murid_id) } } })).map((n) => [n.murid_id, n]));
  const ubah: { b: (typeof baris)[number]; l: (typeof lama extends Map<string, infer V> ? V : never) | undefined; skor: number | null; kec: boolean }[] = [];
  for (const b of new Map(baris.map((x) => [x.murid_id, x])).values()) {
    const l = lama.get(b.murid_id), kec = !!b.dikecualikan, skor = kec ? null : b.skor;
    if ((l?.skor == null ? null : Number(l.skor)) === skor && (l?.dikecualikan ?? false) === kec) continue;
    if (l) { cekVersi(l.diubah_at, b.diubah_at); if (b.diubah_at === null) throw new Galat(409, "DATA_BERUBAH", "Skor ini baru saja diisi orang lain. Muat ulang halaman."); }
    if (p.terbit_at && l && (l.skor != null || l.dikecualikan) && !alasan) throw new Galat(422, "ALASAN_WAJIB", "Penilaian ini sudah terbit. Isi alasan perubahan.", [{ kolom: "alasan", pesan: "Isi alasan perubahan." }]);
    ubah.push({ b, l, skor, kec });
  }
  if (!ubah.length) return 0;
  // Satu kelas disimpan dalam satu perintah, bukan satu per murid, supaya tetap cepat saat banyak guru menyimpan bersamaan.
  const id = new Map((await tx.$queryRaw<{ id: string; murid_id: string }[]>`
    INSERT INTO nilai (id, penilaian_id, murid_id, skor, dikecualikan, diubah_at)
    SELECT gen_random_uuid(), ${p.id}::uuid, x.murid_id, x.skor, x.dikecualikan, ${new Date()}
    FROM jsonb_to_recordset(${JSON.stringify(ubah.map((u) => ({ murid_id: u.b.murid_id, skor: u.skor, dikecualikan: u.kec })))}::jsonb) AS x(murid_id uuid, skor numeric(5,2), dikecualikan boolean)
    ON CONFLICT (penilaian_id, murid_id) DO UPDATE SET skor = EXCLUDED.skor, dikecualikan = EXCLUDED.dikecualikan, diubah_at = EXCLUDED.diubah_at
    RETURNING id, murid_id`).map((x) => [x.murid_id, x.id]));
  await catatBanyak(tx, k, ubah.map(({ b, l, skor, kec }) => ({ aksi: l ? "ubah" : "isi", tabel: "nilai", baris_id: id.get(b.murid_id), sebelum: l ? { skor: l.skor, dikecualikan: l.dikecualikan } : undefined, sesudah: { skor, dikecualikan: kec, penilaian: p.judul, murid_id: b.murid_id }, alasan })));
  return ubah.length;
}
export async function pastikanTerbuka(murid_ids: string[], semester: { id: string; aktif: boolean }, pengajaran_id: string) {
  const buka = await kunciRapor(murid_ids, semester);
  if (murid_ids.some((id) => !buka(id).nilai(pengajaran_id))) throw terkunci();
}

/** Daftar kekurangan sebelum nilai bisa ditandai selesai (RPR-01). */
export async function kekuranganNilai(id: string) {
  const g = await db.pengajaran.findUniqueOrThrow({ where: { id }, include: { semester: true, penilaian: { where: { dihitung: true }, include: { nilai: true } } } });
  const murid = await anggotaKelas(g.kelas_id, acuan(g.semester)), bobot = bobotDari(g.semester), hasil: string[] = [];
  const NAMA = { tugas: "tugas", ulangan: "ulangan", tengah_semester: "tengah semester", akhir_semester: "akhir semester" };
  for (const k of Object.keys(bobot) as (keyof Bobot)[]) if (bobot[k] > 0 && !g.penilaian.some((p) => p.kategori === k)) hasil.push(`Belum ada penilaian ${NAMA[k]} yang dihitung.`);
  if (!g.penilaian.some((p) => p.kategori === "praktik")) hasil.push("Belum ada penilaian praktik yang dihitung.");
  for (const p of g.penilaian) {
    const isi = new Set(p.nilai.filter((n) => n.skor != null || n.dikecualikan).map((n) => n.murid_id)), kurang = murid.filter((m) => !isi.has(m.murid_id));
    if (kurang.length) hasil.push(`${p.judul}: skor ${kurang.map((m) => m.murid.pengguna.nama).join(", ")} belum diisi.`);
  }
  return hasil;
}

export const ruteNilai: Rute[] = [
  rute("GET /pengajaran/{id}/nilai", { peran: ["guru", "kepala_sekolah"] }, async (k) => {
    const g = await db.pengajaran.findUnique({ where: { id: k.param.id }, include: { mapel: true, kelas: true, semester: { include: { tahun_ajaran: true } }, penilaian: { orderBy: [{ tanggal: "asc" }, { dibuat_at: "asc" }], include: { nilai: true, tugas: { select: { id: true } } } }, capaian: true } });
    if (!g) throw takDitemukan();
    let murid = await anggotaKelas(g.kelas_id, acuan(g.semester));
    const pengampu = k.p.peran === "guru" && g.guru_id === k.p.pegawai_id;
    if (!pengampu && k.p.peran === "guru") {
      const wali = await db.anggota_kelas.findMany({ where: { murid_id: { in: murid.map((m) => m.murid_id) }, kelas: { jenis: "reguler", wali_kelas_id: k.p.pegawai_id!, tahun_ajaran_id: g.kelas.tahun_ajaran_id }, ...anggotaPada(acuan(g.semester)) } });
      const boleh = new Set(wali.map((w) => w.murid_id));
      murid = murid.filter((m) => boleh.has(m.murid_id));
      if (!murid.length) throw takDitemukan();
    }
    const ids = murid.map((m) => m.murid_id), [akhir, buka, rapor] = await Promise.all([nilaiMassal([g.id], bobotDari(g.semester), ids), kunciRapor(ids, g.semester), db.rapor.findMany({ where: { semester_id: g.semester_id, murid_id: { in: ids } }, select: { id: true, murid_id: true, status: true } })]);
    const tampil = new Set(ids);
    return { id: g.id, mapel: g.mapel.nama, batas_tuntas: g.mapel.batas_tuntas, kelas: g.kelas.nama, semester: g.semester, selesai_at: g.selesai_at, bisa_diubah: pengampu, kekurangan: pengampu && !g.selesai_at ? await kekuranganNilai(g.id) : [],
      penilaian: g.penilaian.map((p) => ({ id: p.id, judul: p.judul, kategori: p.kategori, tanggal: p.tanggal, dihitung: p.dihitung, terbit_at: p.terbit_at, tugas_id: p.tugas?.id ?? null, skor: Object.fromEntries(p.nilai.filter((n) => tampil.has(n.murid_id)).map((n) => [n.murid_id, { id: n.id, skor: n.skor == null ? null : Number(n.skor), dikecualikan: n.dikecualikan, diubah_at: n.diubah_at }])) })),
      murid: murid.map((m) => { const r = rapor.find((x) => x.murid_id === m.murid_id); return { murid_id: m.murid_id, nomor_absen: m.nomor_absen, nama: m.murid.pengguna.nama, nis: m.murid.nis, nilai_akhir: akhir.get(g.id + m.murid_id)?.pengetahuan ?? null, nilai_praktik: akhir.get(g.id + m.murid_id)?.praktik ?? null, capaian: g.capaian.find((c) => c.murid_id === m.murid_id)?.deskripsi ?? "", rapor_id: r?.id ?? null, status_rapor: r?.status ?? "draf", terkunci: !buka(m.murid_id).nilai(g.id) }; }) };
  }),
  rute("POST /pengajaran/{id}/penilaian", { peran: ["guru"], skema: isiPenilaian }, async (k) => {
    const g = await pastikanPengampu(k.p, k.param.id);
    if (!g.semester.aktif) throw statusTakSesuai("Semester ini sudah lewat.");
    if (k.isi.dihitung && (await db.rapor.count({ where: { semester_id: g.semester_id, status: { in: ["diajukan", "disetujui"] }, murid: { keanggotaan: { some: { kelas_id: g.kelas_id, selesai: null } } } } }))) throw terkunci();
    const p = await db.$transaction(async (tx) => {
      if (k.isi.dihitung) await tx.pengajaran.update({ where: { id: g.id }, data: { selesai_at: null } });
      return tx.penilaian.create({ data: { ...k.isi, tanggal: tgl(k.isi.tanggal), pengajaran_id: g.id } });
    });
    return p;
  }),
  rute("PATCH /penilaian/{id}", { peran: ["guru"], skema: isiPenilaian.partial() }, async (k) => {
    const p = await milik(k, k.param.id);
    if ((k.isi.kategori && k.isi.kategori !== p.kategori) || (k.isi.dihitung !== undefined && k.isi.dihitung !== p.dihitung)) {
      if (p.tugas && k.isi.kategori && k.isi.kategori !== "tugas") throw isianSalah("kategori", "Penilaian dari tugas selalu berkategori tugas.");
      await pastikanTerbuka((await anggotaKelas(p.pengajaran.kelas_id, acuan(p.pengajaran.semester))).map((m) => m.murid_id), p.pengajaran.semester, p.pengajaran_id);
      await db.pengajaran.update({ where: { id: p.pengajaran_id }, data: { selesai_at: null } });
    }
    const baru = await db.penilaian.update({ where: { id: p.id }, data: { ...k.isi, ...(k.isi.tanggal ? { tanggal: tgl(k.isi.tanggal) } : {}) } });
    await catat(db, k, { aksi: "ubah", tabel: "penilaian", baris_id: p.id, sebelum: { judul: p.judul, kategori: p.kategori, dihitung: p.dihitung }, sesudah: { judul: baru.judul, kategori: baru.kategori, dihitung: baru.dihitung } });
    return baru;
  }),
  rute("DELETE /penilaian/{id}", { peran: ["guru"] }, async (k) => {
    const p = await milik(k, k.param.id);
    if (p.tugas) throw statusTakSesuai("Penilaian ini milik sebuah tugas. Hapus lewat halaman tugas.");
    if (await db.nilai.count({ where: { penilaian_id: p.id } })) throw new Galat(409, "SUDAH_ADA_SKOR", "Penilaian yang sudah punya skor tidak bisa dihapus.");
    await db.penilaian.delete({ where: { id: p.id } });
  }),
  rute("POST /penilaian/{id}/terbitkan", { peran: ["guru"] }, async (k) => {
    const p = await milik(k, k.param.id);
    const b = await db.penilaian.update({ where: { id: p.id }, data: { terbit_at: p.terbit_at ?? new Date() } });
    if (!p.terbit_at) await catat(db, k, { aksi: "terbitkan", tabel: "penilaian", baris_id: p.id });
    return { terbit_at: b.terbit_at };
  }),
  rute("PUT /penilaian/{id}/skor", { peran: ["guru"], skema: z.object({ skor: z.array(z.object({ murid_id: z.uuid(), skor: skorSah.nullable(), dikecualikan: z.boolean().default(false), diubah_at: z.string().nullish() })).max(60), alasan: z.string().trim().max(300).nullish() }) }, async (k) => {
    const p = await milik(k, k.param.id), g = p.pengajaran, anggota = new Set((await anggotaKelas(g.kelas_id, acuan(g.semester))).map((m) => m.murid_id));
    if (k.isi.skor.some((s) => !anggota.has(s.murid_id))) throw takDitemukan();
    const kini = new Map((await db.nilai.findMany({ where: { penilaian_id: p.id } })).map((n) => [n.murid_id, n]));
    const ubah = k.isi.skor.filter((s) => { const l = kini.get(s.murid_id); return (l?.skor == null ? null : Number(l.skor)) !== (s.dikecualikan ? null : s.skor) || (l?.dikecualikan ?? false) !== s.dikecualikan; });
    await pastikanTerbuka(ubah.map((s) => s.murid_id), g.semester, g.id);
    const n = await db.$transaction((tx) => simpanSkor(tx, k, p, ubah, k.isi.alasan));
    if (g.selesai_at && p.dihitung && ubah.some((s) => s.skor == null && !s.dikecualikan)) await db.pengajaran.update({ where: { id: g.id }, data: { selesai_at: null } });
    const akhir = await nilaiAkhirMassal([g.id], bobotDari(g.semester), [...anggota]);
    return { berubah: n, nilai_akhir: Object.fromEntries([...anggota].map((id) => [id, akhir.get(g.id + id) ?? null])) };
  }),
  rute("PUT /pengajaran/{id}/capaian", { peran: ["guru"], skema: z.object({ capaian: z.array(z.object({ murid_id: z.uuid(), deskripsi: z.string().trim().max(300, "Paling panjang 300 karakter.").refine((s) => s === "" || s.length >= 20, "Paling pendek 20 karakter.") })).max(60) }) }, async (k) => {
    const g = await pastikanPengampu(k.p, k.param.id), anggota = new Set((await anggotaKelas(g.kelas_id, acuan(g.semester))).map((m) => m.murid_id)), lama = new Map((await db.capaian.findMany({ where: { pengajaran_id: g.id } })).map((c) => [c.murid_id, c.deskripsi]));
    if (k.isi.capaian.some((c) => !anggota.has(c.murid_id))) throw takDitemukan();
    const ubah = k.isi.capaian.filter((c) => (lama.get(c.murid_id) ?? "") !== c.deskripsi);
    await pastikanTerbuka(ubah.map((c) => c.murid_id), g.semester, g.id);
    await db.$transaction([...ubah.map((c) => db.capaian.upsert({ where: { pengajaran_id_murid_id: { pengajaran_id: g.id, murid_id: c.murid_id } }, create: { pengajaran_id: g.id, ...c }, update: { deskripsi: c.deskripsi } }))]);
    return { berubah: ubah.length };
  }),
  rute("POST /pengajaran/{id}/selesai", { peran: ["guru"] }, async (k) => {
    const g = await pastikanPengampu(k.p, k.param.id);
    if (!g.semester.aktif) throw statusTakSesuai("Semester ini sudah lewat.");
    const kurang = await kekuranganNilai(g.id);
    if (kurang.length) throw new Galat(409, "NILAI_BELUM_LENGKAP", "Nilai belum lengkap.", kurang.map((pesan) => ({ pesan })));
    return { selesai_at: (await db.pengajaran.update({ where: { id: g.id }, data: { selesai_at: new Date() } })).selesai_at };
  }),
  rute("GET /pengajaran/{id}/ekspor", { peran: ["guru"] }, async (k) => {
    const g = await pastikanPengampu(k.p, k.param.id), murid = await anggotaKelas(g.kelas_id, acuan(g.semester));
    const akhir = await nilaiMassal([g.id], bobotDari(g.semester)), c = new Map((await db.capaian.findMany({ where: { pengajaran_id: g.id } })).map((x) => [x.murid_id, x.deskripsi]));
    await catat(db, k, { aksi: "ekspor", tabel: "nilai", baris_id: g.id, sesudah: { jumlah_baris: murid.length } });
    return unduh(await buatXlsx("Nilai", [{ kunci: "nisn", judul: "NISN", teks: true }, { kunci: "nama", judul: "Nama", lebar: 32 }, { kunci: "nilai", judul: "Nilai pengetahuan" }, { kunci: "praktik", judul: "Nilai praktik" }, { kunci: "capaian", judul: "Deskripsi pengetahuan", lebar: 70 }, { kunci: "capaian_praktik", judul: "Deskripsi praktik", lebar: 70 }], murid.map((m) => { const n = akhir.get(g.id + m.murid_id), p = predikat(n?.pengetahuan ?? null, g.mapel.batas_tuntas), q = predikat(n?.praktik ?? null, g.mapel.batas_tuntas); return { nisn: m.murid.nisn, nama: m.murid.pengguna.nama, nilai: n?.pengetahuan, praktik: n?.praktik, capaian: c.get(m.murid_id) || (p && KALIMAT.pengetahuan[p]), capaian_praktik: q && KALIMAT.praktik[q] }; })), `Nilai ${g.mapel.nama} ${g.kelas.nama}.xlsx`, TIPE_XLSX);
  }),
  rute("GET /nilai/{id}/riwayat", { peran: ["guru", "kepala_sekolah"] }, async (k) => {
    const n = await db.nilai.findFirst({ where: { id: k.param.id, ...(k.p.peran === "guru" ? { penilaian: { pengajaran: { guru_id: k.p.pegawai_id! } } } : {}) } });
    if (!n) throw takDitemukan();
    return { data: (await db.log_perubahan.findMany({ where: { tabel: "nilai", baris_id: n.id }, orderBy: { dibuat_at: "asc" } })).map((l) => ({ oleh: l.nama_pengguna, kapan: l.dibuat_at, dari: l.sebelum, menjadi: l.sesudah, alasan: l.alasan })) };
  }),
  rute("GET /nilai-saya", { peran: ["murid"] }, async (k) => {
    const s = await ambilSemester(k.q.semester_id), id = k.p.murid_id!;
    const g = await db.pengajaran.findMany({ where: { semester_id: s.id, kelas: { anggota: { some: { murid_id: id } } } }, orderBy: { mapel: { urutan_rapor: "asc" } }, include: { mapel: true, guru: { include: { pengguna: { select: { nama: true } } } }, penilaian: { where: { terbit_at: { not: null } }, orderBy: { tanggal: "asc" }, include: { nilai: { where: { murid_id: id } } } } } });
    const v = await db.rapor_versi.findFirst({ where: { rapor: { murid_id: id, semester_id: s.id } }, orderBy: { versi: "desc" } });
    // Rapor lama belum menyimpan kode, jadi dicocokkan lewat nama.
    const isi = (v?.isi as { mapel?: { kode?: string; nama: string; nilai_akhir: number | null }[] })?.mapel ?? [], akhir = (m: { kode: string; nama: string }) => isi.find((x) => (x.kode ? x.kode === m.kode : x.nama === m.nama))?.nilai_akhir ?? null;
    return { nilai: rataRata(isi.map((m) => m.nilai_akhir)), data: g.map((x) => ({ id: x.id, mapel: x.mapel.nama, kode: x.mapel.kode, guru: x.guru.pengguna.nama, nilai_akhir: akhir(x.mapel), rapor_terbit: !!v, penilaian: x.penilaian.map((p) => ({ judul: p.judul, kategori: p.kategori, tanggal: p.tanggal, skor: p.nilai[0]?.skor == null ? null : Number(p.nilai[0].skor), dikecualikan: p.nilai[0]?.dikecualikan ?? false })) })) };
  }),
  /** Semua semester yang pernah diikuti murid. Nilainya dari rapor yang sudah disetujui, jadi selalu sama dengan rapor resmi. */
  rute("GET /riwayat-akademik", { peran: ["murid"] }, async (k) => {
    const id = k.p.murid_id!, kini = tgl(hariIni());
    const semester = await db.semester.findMany({ where: { tahun_ajaran: { kelas: { some: { anggota: { some: { murid_id: id } } } } } }, orderBy: { mulai: "asc" }, include: { tahun_ajaran: true, rapor: { where: { murid_id: id }, include: { versi: { orderBy: { versi: "desc" }, take: 1 } } } } });
    const data = await Promise.all(semester.map(async (s) => {
      const isi = s.rapor[0]?.versi[0]?.isi as { mapel: { nama: string; nilai_akhir: number | null }[] } | undefined, belum_mulai = s.mulai > kini;
      const pelajaran = isi ? isi.mapel.map((m) => ({ nama: m.nama, nilai: m.nilai_akhir })) : belum_mulai ? [] : (await pengajaranMurid(id, s)).map((g) => ({ nama: g.mapel.nama, nilai: null }));
      return { id: s.id, nama: `${s.tahun_ajaran.nama} ${s.jenis}`, tahun_aktif: s.tahun_ajaran.aktif, belum_mulai, rapor_terbit: !!isi, pelajaran, nilai: rataRata(pelajaran.map((p) => p.nilai)) };
    }));
    // Semester tanpa pelajaran tidak ditampilkan, kecuali semester berikutnya di tahun ajaran ini.
    return { data: data.filter((s) => s.pelajaran.length || (s.belum_mulai && s.tahun_aktif)).map(({ tahun_aktif: _, ...s }) => s) };
  }),
];
async function milik(k: Ktx, id: string) {
  const p = await db.penilaian.findFirst({ where: { id, pengajaran: { guru_id: k.p.pegawai_id! } }, include: { tugas: true, pengajaran: { include: { semester: true } } } });
  if (!p) throw takDitemukan();
  return p;
}
