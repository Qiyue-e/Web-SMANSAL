import { randomUUID } from "node:crypto";
import JSZip from "jszip";
import { z } from "zod";
import { anggotaPada, pastikanMurid } from "./hak";
import { AGAMA, emailMurid } from "./identitas";
import type { Tx } from "./inti/db";
import { cekVersi, Galat, isianSalah, takDitemukan } from "./inti/galat";
import { kirimEmail } from "./inti/email";
import { catat, db, halaman, rute, type Ktx, type Rute } from "./inti/rute";
import { hashSandi, sandiAwal } from "./inti/sesi";
import { hariIni, iso, tgl } from "./inti/waktu";
import { bacaXlsx, buatXlsx, TIPE_XLSX, unduh, type Kolom } from "./inti/xlsx";
import { pdfKartu, TIPE_PDF, type Kartu } from "./pdf";
import { pdfRapor } from "./pdf-rapor";
import { pengaturan } from "./pengaturan";
import type { IsiRapor } from "./rapor-isi";

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tulis tanggal sebagai TTTT-BB-HH.").refine((s) => !Number.isNaN(Date.parse(s)), "Tanggal ini tidak ada.");
const kosong = (s: z.ZodString) => s.trim().transform((v) => v || null).nullish();
const nis = z.string().trim().regex(/^\d{4,20}$/, "NIS berisi 4–20 angka.");
const nisn = z.string().trim().refine((v) => v === "" || /^\d{10}$/.test(v), "NISN harus 10 digit. Kalau diawali angka nol, pastikan kolomnya berformat teks di Excel.").transform((v) => v || null).nullish();
const nik = z.string().trim().refine((v) => v === "" || /^\d{16}$/.test(v), "NIK harus 16 digit. Kalau angka belakangnya berubah menjadi nol, pastikan kolomnya berformat teks di Excel.").transform((v) => v || null).nullish();
const cariAgama = (v: string) => AGAMA.find((a) => a.toLowerCase() === v.toLowerCase());
const agama = z.string().trim().refine((v) => v === "" || !!cariAgama(v), `Isi salah satu: ${AGAMA.join(", ")}.`).transform((v) => cariAgama(v) ?? null).nullish();
const isiMurid = z.object({
  nis, nisn, nik, agama, no_hp: kosong(z.string().max(20)), nama_lengkap: z.string().trim().min(2, "Isi nama lengkap.").max(120), jenis_kelamin: z.enum(["L", "P"], "Isi L atau P."),
  tempat_lahir: kosong(z.string().max(80)), tanggal_lahir: tanggal, alamat: kosong(z.string().max(300)),
  nama_wali: z.string().trim().min(2, "Isi nama orang tua/wali.").max(120), telepon_wali: z.string().trim().min(6, "Isi nomor telepon orang tua/wali.").max(20),
});
const isiPegawai = z.object({
  nama_lengkap: z.string().trim().min(2, "Isi nama lengkap.").max(120), email: z.string().trim().toLowerCase().pipe(z.email("Tulis email yang benar.")),
  peran: z.enum(["guru", "staf"], "Peran harus guru atau staf."), nip: kosong(z.string().max(30)), nuptk: kosong(z.string().max(30)), nik, agama,
  jenis_kelamin: z.enum(["L", "P"]).nullish().or(z.literal("").transform(() => null)), telepon: kosong(z.string().max(20)), jabatan: kosong(z.string().max(80)),
});
type M = z.output<typeof isiMurid>;
type P = z.output<typeof isiPegawai>;

const dataMurid = (m: M) => ({ nis: m.nis, nisn: m.nisn ?? null, nik: m.nik ?? null, agama: m.agama ?? null, no_hp: m.no_hp ?? null, jenis_kelamin: m.jenis_kelamin, tempat_lahir: m.tempat_lahir ?? null, tanggal_lahir: tgl(m.tanggal_lahir), alamat: m.alamat ?? null, nama_wali: m.nama_wali, telepon_wali: m.telepon_wali });
const dataPegawai = (p: P) => ({ nip: p.nip ?? null, nuptk: p.nuptk ?? null, nik: p.nik ?? null, agama: p.agama ?? null, jenis_kelamin: p.jenis_kelamin ?? null, telepon: p.telepon ?? null, jabatan: p.jabatan ?? null });

async function tolakGanda(login_id: string, peran: "murid" | "pegawai", kecuali?: string) {
  const u = await db.pengguna.findUnique({ where: { login_id } });
  if (u && u.id !== kecuali) throw peran === "murid"
    ? new Galat(409, "NIS_SUDAH_ADA", "NIS ini sudah dipakai murid lain.", [{ kolom: "nis", pesan: "NIS ini sudah dipakai murid lain." }])
    : new Galat(409, "EMAIL_SUDAH_ADA", "Email ini sudah dipakai akun lain.", [{ kolom: "email", pesan: "Email ini sudah dipakai akun lain." }]);
}
const dilindungi = () => new Galat(403, "AKUN_DILINDUNGI", "Akun kepala sekolah hanya bisa diubah lewat perintah di server.");

export async function kelasRegulerAktif(tx: Tx, murid_id: string) {
  return tx.anggota_kelas.findFirst({ where: { murid_id, selesai: null, kelas: { jenis: "reguler" } }, include: { kelas: { select: { id: true, nama: true, tingkat: true } } } });
}
async function resetSandi(k: Ktx, daftar: { pengguna_id: string; nama: string; login_id: string; kelas?: string }[]): Promise<Kartu[]> {
  const kartu = await Promise.all(daftar.map(async (d) => { const sandi = sandiAwal(); return { ...d, sandi, hash: await hashSandi(sandi) }; }));
  await db.$transaction(async (tx) => {
    for (const x of kartu) await tx.pengguna.update({ where: { id: x.pengguna_id }, data: { hash_sandi: x.hash, wajib_ganti_sandi: true } });
    await tx.sesi_login.deleteMany({ where: { pengguna_id: { in: daftar.map((d) => d.pengguna_id) } } });
    await tx.percobaan_login.deleteMany({ where: { login_id: { in: daftar.map((d) => d.login_id) }, berhasil: false } });
    for (const d of daftar) await catat(tx, k, { aksi: "reset_sandi", tabel: "pengguna", baris_id: d.pengguna_id });
  }, { timeout: 30_000 });
  return kartu.map(({ nama, login_id, sandi, kelas }) => ({ nama, login_id, sandi, kelas }));
}

const KOLOM_MURID: Kolom[] = [{ kunci: "nis", teks: true }, { kunci: "nisn", teks: true }, { kunci: "nik", teks: true, lebar: 20 }, { kunci: "nama_lengkap", lebar: 30 }, { kunci: "jenis_kelamin" }, { kunci: "tempat_lahir" }, { kunci: "tanggal_lahir", teks: true }, { kunci: "agama" }, { kunci: "alamat", lebar: 36 }, { kunci: "no_hp", teks: true }, { kunci: "kelas" }, { kunci: "nama_wali", lebar: 26 }, { kunci: "telepon_wali", teks: true }, { kunci: "tanggal_persetujuan_wali", teks: true, lebar: 26 }];
const KOLOM_PEGAWAI: Kolom[] = [{ kunci: "nama_lengkap", lebar: 30 }, { kunci: "email", lebar: 32 }, { kunci: "peran" }, { kunci: "nip", teks: true, lebar: 22 }, { kunci: "nuptk", teks: true, lebar: 22 }, { kunci: "nik", teks: true, lebar: 20 }, { kunci: "agama" }, { kunci: "jenis_kelamin" }, { kunci: "telepon", teks: true }, { kunci: "jabatan" }];

async function periksaImpor(jenis: "murid" | "pegawai", baris: { no: number; data: Record<string, string> }[]) {
  const salah: { baris: number; kolom: string; pesan: string }[] = [], sah: Record<string, unknown>[] = [];
  const kunci = jenis === "murid" ? "nis" : "email", terlihat = new Map<string, number>();
  const ada = new Set((await db.pengguna.findMany({ where: { login_id: { in: baris.map((b) => (b.data[kunci] ?? "").toLowerCase()) } }, select: { login_id: true } })).map((u) => u.login_id));
  const nisnAda = new Set((await db.murid.findMany({ where: { nisn: { in: baris.map((b) => b.data.nisn).filter(Boolean) } }, select: { nisn: true } })).map((u) => u.nisn));
  const nikAda = new Set((await db.murid.findMany({ where: { nik: { in: baris.map((b) => b.data.nik).filter(Boolean) } }, select: { nik: true } })).map((u) => u.nik));
  const kelas = new Map((await db.kelas.findMany({ where: { jenis: "reguler", tahun_ajaran: { aktif: true } } })).map((x) => [x.nama.toLowerCase(), x.id]));
  for (const { no, data } of baris) {
    const h = (jenis === "murid" ? isiMurid : isiPegawai).safeParse({ ...Object.fromEntries((jenis === "murid" ? KOLOM_MURID : KOLOM_PEGAWAI).map((k) => [k.kunci, ""])), ...data });
    if (!h.success) for (const i of h.error.issues) salah.push({ baris: no, kolom: i.path.join("."), pesan: i.message });
    const id = (data[kunci] ?? "").toLowerCase();
    if (id && ada.has(id)) salah.push({ baris: no, kolom: kunci, pesan: `${kunci === "nis" ? "NIS" : "Email"} ${id} sudah punya akun.` });
    if (id && terlihat.has(id)) salah.push({ baris: no, kolom: kunci, pesan: `Sama dengan baris ${terlihat.get(id)}.` });
    terlihat.set(id, no);
    if (jenis === "murid") {
      if (data.nisn && (nisnAda.has(data.nisn) || terlihat.has("nisn" + data.nisn))) salah.push({ baris: no, kolom: "nisn", pesan: "NISN ini sudah dipakai murid lain." });
      if (data.nisn) terlihat.set("nisn" + data.nisn, no);
      if (data.nik && (nikAda.has(data.nik) || terlihat.has("nik" + data.nik))) salah.push({ baris: no, kolom: "nik", pesan: "NIK ini sudah dipakai murid lain." });
      if (data.nik) terlihat.set("nik" + data.nik, no);
      if (!data.kelas) salah.push({ baris: no, kolom: "kelas", pesan: "Isi nama kelas." });
      else if (!kelas.has(data.kelas.toLowerCase())) salah.push({ baris: no, kolom: "kelas", pesan: `Kelas ${data.kelas} belum dibuat di tahun ajaran aktif.` });
      if (data.tanggal_persetujuan_wali && !tanggal.safeParse(data.tanggal_persetujuan_wali).success) salah.push({ baris: no, kolom: "tanggal_persetujuan_wali", pesan: "Tulis tanggal sebagai TTTT-BB-HH." });
    }
    if (h.success) sah.push({ ...h.data, kelas: data.kelas, kelas_id: kelas.get((data.kelas ?? "").toLowerCase()), tanggal_persetujuan_wali: data.tanggal_persetujuan_wali || null });
  }
  return { salah, sah };
}

export const ruteOrang: Rute[] = [
  rute("GET /murid", { peran: ["staf", "kepala_sekolah"] }, async (k) => {
    const c = k.q.cari?.trim();
    const where = { ...(c ? { OR: [{ nis: { startsWith: c } }, { nisn: c }, { pengguna: { nama: { contains: c, mode: "insensitive" as const } } }] } : {}), ...(k.q.status ? { status: k.q.status as "aktif" } : {}), ...(k.q.kelas_id ? { keanggotaan: { some: { kelas_id: k.q.kelas_id, selesai: null } } } : {}), ...(k.q.tanpa_persetujuan ? { status: "aktif" as const, persetujuan: { none: { ditarik_at: null } } } : {}) };
    const [total, data] = await Promise.all([db.murid.count({ where }), db.murid.findMany({ where, ...halaman(k.q), orderBy: { pengguna: { nama: "asc" } }, include: { pengguna: { select: { nama: true, aktif: true, login_terakhir_at: true } }, persetujuan: { where: { ditarik_at: null }, take: 1 }, keanggotaan: { where: { selesai: null, kelas: { jenis: "reguler" } }, include: { kelas: { select: { nama: true } } } } } })]);
    return { total, data: data.map((m) => ({ id: m.id, nama: m.pengguna.nama, nis: m.nis, nisn: m.nisn, status: m.status, kelas: m.keanggotaan[0]?.kelas.nama ?? null, aktif: m.pengguna.aktif, persetujuan: m.persetujuan.length > 0, login_terakhir_at: m.pengguna.login_terakhir_at })) };
  }),
  rute("POST /murid", { peran: ["staf"], skema: isiMurid.extend({ kelas_id: z.uuid("Pilih kelas.") }) }, async (k) => {
    await tolakGanda(k.isi.nis, "murid");
    const kelas = await db.kelas.findFirst({ where: { id: k.isi.kelas_id, jenis: "reguler", tahun_ajaran: { aktif: true } } });
    if (!kelas) throw isianSalah("kelas_id", "Pilih kelas reguler di tahun ajaran aktif.");
    const sandi = sandiAwal(), hash_sandi = await hashSandi(sandi);
    const m = await db.$transaction(async (tx) => {
      const u = await tx.pengguna.create({ data: { peran: "murid", nama: k.isi.nama_lengkap, login_id: k.isi.nis, hash_sandi } });
      const m = await tx.murid.create({ data: { ...dataMurid(k.isi), pengguna_id: u.id, tanggal_status: tgl(hariIni()) } });
      const akhir = await tx.anggota_kelas.aggregate({ where: { kelas_id: kelas.id }, _max: { nomor_absen: true } });
      await tx.anggota_kelas.create({ data: { kelas_id: kelas.id, murid_id: m.id, mulai: tgl(hariIni()), nomor_absen: (akhir._max.nomor_absen ?? 0) + 1 } });
      await catat(tx, k, { aksi: "tambah", tabel: "murid", baris_id: m.id, sesudah: m });
      return m;
    });
    return { id: m.id, kartu: { nama: k.isi.nama_lengkap, login_id: k.isi.nis, sandi, kelas: kelas.nama } };
  }),
  rute("GET /murid/{id}", { peran: ["murid", "guru", "staf", "kepala_sekolah"] }, async (k) => {
    await pastikanMurid(k.p, k.param.id, true);
    const m = await db.murid.findUnique({ where: { id: k.param.id }, omit: { nik: k.p.peran !== "staf" && k.p.murid_id !== k.param.id }, include: { pengguna: { select: { id: true, nama: true, aktif: true, login_terakhir_at: true } }, persetujuan: { orderBy: { dibuat_at: "desc" } }, permintaan: { orderBy: { dibuat_at: "desc" } }, keanggotaan: { orderBy: { mulai: "desc" }, include: { kelas: { include: { tahun_ajaran: { select: { nama: true } } } } } } } });
    if (!m) throw takDitemukan();
    if (k.p.peran === "staf") return m;
    const { permintaan: _, ...tanpa } = m;
    return tanpa;
  }),
  rute("PATCH /murid/{id}", { peran: ["staf"], skema: isiMurid.partial().extend({ status: z.enum(["aktif", "lulus", "pindah", "keluar"]).optional(), tanggal_status: tanggal.optional(), diubah_at: z.string().optional() }) }, async (k) => {
    const m = await db.murid.findUnique({ where: { id: k.param.id }, include: { pengguna: true } });
    if (!m) throw takDitemukan();
    cekVersi(m.diubah_at, k.isi.diubah_at);
    if (k.isi.nis && k.isi.nis !== m.nis) await tolakGanda(k.isi.nis, "murid", m.pengguna_id);
    const { nama_lengkap, status, tanggal_status, diubah_at: _, tanggal_lahir, ...lain } = k.isi;
    return db.$transaction(async (tx) => {
      await tx.pengguna.update({ where: { id: m.pengguna_id }, data: { ...(nama_lengkap ? { nama: nama_lengkap } : {}), ...(lain.nis ? { login_id: lain.nis } : {}) } });
      const baru = await tx.murid.update({ where: { id: m.id }, data: { ...lain, ...(tanggal_lahir ? { tanggal_lahir: tgl(tanggal_lahir) } : {}), ...(status && status !== m.status ? { status, tanggal_status: tgl(tanggal_status ?? hariIni()) } : {}) } });
      if (status && status !== m.status && status !== "aktif") {
        await tx.anggota_kelas.updateMany({ where: { murid_id: m.id, selesai: null }, data: { selesai: tgl(tanggal_status ?? hariIni()) } });
        if (status !== "lulus") await tx.sesi_login.deleteMany({ where: { pengguna_id: m.pengguna_id } });
      }
      await catat(tx, k, { aksi: "ubah", tabel: "murid", baris_id: m.id, sebelum: { ...m, pengguna: undefined, nama: m.pengguna.nama }, sesudah: { ...baru, nama: nama_lengkap ?? m.pengguna.nama } });
      return baru;
    });
  }),
  rute("PUT /murid/{id}/persetujuan", { peran: ["staf"], skema: z.object({ tanggal: tanggal.optional(), file_id: z.uuid().nullish(), foto_publik: z.boolean().default(false), ditarik: z.boolean().default(false) }) }, async (k) => {
    const m = await db.murid.findUnique({ where: { id: k.param.id } });
    if (!m) throw takDitemukan();
    if (!k.isi.ditarik && (!k.isi.tanggal || k.isi.tanggal > hariIni())) throw isianSalah("tanggal", "Isi tanggal formulir ditandatangani. Tanggalnya tidak boleh di masa depan.");
    await db.$transaction(async (tx) => {
      await tx.persetujuan_wali.updateMany({ where: { murid_id: m.id, ditarik_at: null }, data: { ditarik_at: new Date() } });
      if (k.isi.ditarik) await tx.sesi_login.deleteMany({ where: { pengguna_id: m.pengguna_id } });
      else await tx.persetujuan_wali.create({ data: { murid_id: m.id, tanggal: tgl(k.isi.tanggal!), file_id: k.isi.file_id ?? null, foto_publik: k.isi.foto_publik, dicatat_oleh: k.p.id } });
      await catat(tx, k, { aksi: k.isi.ditarik ? "tarik_persetujuan" : "catat_persetujuan", tabel: "persetujuan_wali", baris_id: m.id, sesudah: k.isi });
    });
    return { berlaku: !k.isi.ditarik };
  }),
  rute("POST /murid/{id}/reset-sandi", { peran: ["staf"] }, async (k) => {
    const m = await db.murid.findUnique({ where: { id: k.param.id }, include: { pengguna: true } });
    if (!m) throw takDitemukan();
    return { kartu: (await resetSandi(k, [{ pengguna_id: m.pengguna_id, nama: m.pengguna.nama, login_id: m.nis }]))[0] };
  }),
  rute("POST /kelas/{id}/reset-sandi", { peran: ["staf"] }, async (k) => {
    const kelas = await db.kelas.findUnique({ where: { id: k.param.id }, include: { anggota: { where: { selesai: null }, orderBy: { nomor_absen: "asc" }, include: { murid: { include: { pengguna: true } } } } } });
    if (!kelas?.anggota.length) throw takDitemukan();
    const kartu = await resetSandi(k, kelas.anggota.map((a) => ({ pengguna_id: a.murid.pengguna_id, nama: a.murid.pengguna.nama, login_id: a.murid.nis, kelas: kelas.nama })));
    return unduh(await pdfKartu(await pengaturan(), kartu), `Kartu akun ${kelas.nama}.pdf`, TIPE_PDF);
  }),
  rute("GET /murid/{id}/salinan-data", { peran: ["staf"] }, async (k) => {
    const m = await db.murid.findUnique({ where: { id: k.param.id }, omit: { nik: false }, include: { pengguna: true, keanggotaan: { include: { kelas: true } }, absensi: { include: { pertemuan: { include: { pengajaran: { include: { mapel: true } } } } } }, izin: true, nilai: { include: { penilaian: { include: { pengajaran: { include: { mapel: true } } } } } }, rapor: { include: { versi: true } }, surat: true, prestasi: true } });
    if (!m) throw takDitemukan();
    const zip = new JSZip(), x = (n: string, kol: string[], b: Record<string, unknown>[]) => buatXlsx(n, kol.map((kunci) => ({ kunci, teks: true })), b).then((f) => zip.file(`${n}.xlsx`, f));
    await x("Data pokok", ["kolom", "isi"], Object.entries({ Nama: m.pengguna.nama, NIS: m.nis, NISN: m.nisn, NIK: m.nik, Email: emailMurid(m.nis), "No. HP": m.no_hp, Agama: m.agama, "Jenis kelamin": m.jenis_kelamin, "Tempat lahir": m.tempat_lahir, "Tanggal lahir": iso(m.tanggal_lahir), Alamat: m.alamat, "Orang tua/wali": m.nama_wali, "Telepon orang tua/wali": m.telepon_wali, Status: m.status }).map(([kolom, isi]) => ({ kolom, isi })));
    await x("Kehadiran", ["tanggal", "mata_pelajaran", "status", "catatan"], m.absensi.map((a) => ({ tanggal: iso(a.pertemuan.tanggal), mata_pelajaran: a.pertemuan.pengajaran.mapel.nama, status: a.status, catatan: a.catatan })));
    await x("Nilai", ["mata_pelajaran", "penilaian", "kategori", "skor"], m.nilai.filter((n) => n.penilaian.terbit_at).map((n) => ({ mata_pelajaran: n.penilaian.pengajaran.mapel.nama, penilaian: n.penilaian.judul, kategori: n.penilaian.kategori, skor: n.dikecualikan ? "dikecualikan" : n.skor })));
    await x("Surat", ["tanggal", "keperluan", "status", "nomor"], m.surat.map((s) => ({ tanggal: iso(s.dibuat_at), keperluan: s.keperluan, status: s.status, nomor: s.nomor })));
    await x("Prestasi", ["tanggal", "peringkat", "kegiatan", "tingkat"], m.prestasi.map((p) => ({ tanggal: iso(p.tanggal), peringkat: p.peringkat, kegiatan: p.kegiatan, tingkat: p.tingkat })));
    for (const r of m.rapor) for (const v of r.versi) zip.file(`Rapor ${(v.isi as unknown as IsiRapor).tahun_ajaran.replace("/", "-")} ${(v.isi as unknown as IsiRapor).semester} v${v.versi}.pdf`, await pdfRapor([v.isi as unknown as IsiRapor]));
    await catat(db, k, { aksi: "unduh_salinan_data", tabel: "murid", baris_id: m.id });
    return unduh(await zip.generateAsync({ type: "uint8array" }), `Salinan data ${m.nis}.zip`, "application/zip");
  }),
  rute("GET /permintaan-data", { peran: ["staf"] }, async (k) => ({ data: await db.permintaan_data.findMany({ where: k.q.murid_id ? { murid_id: k.q.murid_id } : {}, orderBy: { dibuat_at: "desc" }, ...halaman(k.q) }) })),
  rute("POST /permintaan-data", { peran: ["staf"], skema: z.object({ murid_id: z.uuid(), pemohon: z.string().trim().min(2, "Isi nama pemohon.").max(120), jenis: z.enum(["salinan", "perbaikan", "penarikan"]), catatan: z.string().trim().max(1000).default("") }) }, async (k) => db.permintaan_data.create({ data: { ...k.isi, ditangani_oleh: k.p.id } })),
  rute("PATCH /permintaan-data/{id}", { peran: ["staf"], skema: z.object({ catatan: z.string().max(1000).optional(), selesai: z.boolean().optional() }) }, async (k) => db.permintaan_data.update({ where: { id: k.param.id }, data: { ...(k.isi.catatan !== undefined ? { catatan: k.isi.catatan } : {}), ...(k.isi.selesai ? { selesai_at: new Date(), ditangani_oleh: k.p.id } : {}) } })),

  rute("GET /pegawai", { peran: ["staf", "kepala_sekolah"] }, async (k) => {
    const c = k.q.cari?.trim();
    const where = { ...(c ? { OR: [{ nip: { startsWith: c } }, { pengguna: { nama: { contains: c, mode: "insensitive" as const } } }, { pengguna: { login_id: { contains: c.toLowerCase() } } }] } : {}), ...(k.q.peran ? { pengguna: { peran: k.q.peran as "guru" } } : {}), ...(k.q.id ? { id: k.q.id } : {}) };
    const [total, data] = await Promise.all([db.pegawai.count({ where }), db.pegawai.findMany({ where, omit: { nik: !(k.p.peran === "staf" && k.q.id) }, ...halaman(k.q), orderBy: { pengguna: { nama: "asc" } }, include: { pengguna: { select: { id: true, nama: true, login_id: true, peran: true, aktif: true, login_terakhir_at: true } } } })]);
    return { total, data: data.map(({ pengguna: u, ...p }) => ({ ...p, pengguna_id: u.id, nama: u.nama, email: u.login_id, peran: u.peran, aktif: u.aktif, login_terakhir_at: u.login_terakhir_at })) };
  }),
  rute("POST /pegawai", { peran: ["staf"], skema: isiPegawai.extend({ peran: z.enum(["guru", "staf", "kepala_sekolah"]) }) }, async (k) => {
    if (k.isi.peran === "kepala_sekolah") throw dilindungi();
    await tolakGanda(k.isi.email, "pegawai");
    const sandi = sandiAwal(), hash_sandi = await hashSandi(sandi), isi = k.isi as P;
    const p = await db.$transaction(async (tx) => {
      const u = await tx.pengguna.create({ data: { peran: isi.peran, nama: isi.nama_lengkap, login_id: isi.email, hash_sandi } });
      const p = await tx.pegawai.create({ data: { ...dataPegawai(isi), pengguna_id: u.id } });
      await catat(tx, k, { aksi: "tambah", tabel: "pegawai", baris_id: p.id, sesudah: { ...p, nama: u.nama, email: u.login_id, peran: u.peran } });
      return p;
    });
    return { id: p.id, kartu: { nama: isi.nama_lengkap, login_id: isi.email, sandi } };
  }),
  rute("PATCH /pegawai/{id}", { peran: ["staf"], skema: isiPegawai.omit({ peran: true }).partial().extend({ diubah_at: z.string().optional() }) }, async (k) => {
    const p = await db.pegawai.findUnique({ where: { id: k.param.id }, include: { pengguna: true } });
    if (!p) throw takDitemukan();
    // Akun kepala sekolah tetap dilindungi. Staf hanya boleh melengkapi biodatanya.
    if (p.pengguna.peran === "kepala_sekolah" && Object.entries(k.isi).some(([n, v]) => v !== undefined && !["nik", "agama", "telepon", "diubah_at"].includes(n))) throw dilindungi();
    cekVersi(p.diubah_at, k.isi.diubah_at);
    const { nama_lengkap, email, diubah_at: _, ...lain } = k.isi, gantiEmail = email && email !== p.pengguna.login_id;
    if (gantiEmail) await tolakGanda(email, "pegawai", p.pengguna_id);
    const baru = await db.$transaction(async (tx) => {
      await tx.pengguna.update({ where: { id: p.pengguna_id }, data: { ...(nama_lengkap ? { nama: nama_lengkap } : {}), ...(email ? { login_id: email } : {}) } });
      const baru = await tx.pegawai.update({ where: { id: p.id }, data: lain });
      await catat(tx, k, { aksi: "ubah", tabel: "pegawai", baris_id: p.id, sebelum: { ...p, pengguna: undefined, nama: p.pengguna.nama, email: p.pengguna.login_id }, sesudah: { ...baru, nama: nama_lengkap ?? p.pengguna.nama, email: email ?? p.pengguna.login_id } });
      return baru;
    });
    if (gantiEmail) await kirimEmail(p.pengguna.login_id, "Email akun Anda diubah", `Halo ${p.pengguna.nama},\n\nEmail login akun Anda di website sekolah diubah menjadi ${email}. Kalau Anda tidak memintanya, segera hubungi kepala sekolah.`).catch((e) => console.error("Email pemberitahuan gagal:", e.message));
    return baru;
  }),
  rute("POST /akun/{id}/nonaktifkan", { peran: ["staf"], skema: z.object({ alasan: z.string().trim().min(3, "Isi alasan.").max(300) }) }, async (k) => {
    const u = await db.pengguna.findUnique({ where: { id: k.param.id } });
    if (!u) throw takDitemukan();
    if (u.peran === "kepala_sekolah") throw dilindungi();
    if (u.id === k.p.id || (u.peran === "staf" && (await db.pengguna.count({ where: { peran: "staf", aktif: true, id: { not: u.id } } })) === 0)) throw new Galat(409, "STAF_TERAKHIR", u.id === k.p.id ? "Anda tidak bisa menonaktifkan akun sendiri." : "Ini akun staf terakhir yang aktif.");
    await db.$transaction(async (tx) => {
      await tx.pengguna.update({ where: { id: u.id }, data: { aktif: false } });
      await tx.sesi_login.deleteMany({ where: { pengguna_id: u.id } });
      await catat(tx, k, { aksi: "nonaktifkan", tabel: "pengguna", baris_id: u.id, alasan: k.isi.alasan });
    });
    return { aktif: false };
  }),
  rute("POST /akun/{id}/aktifkan", { peran: ["staf"] }, async (k) => {
    const u = await db.pengguna.findUnique({ where: { id: k.param.id }, include: { murid: { include: { persetujuan: { where: { ditarik_at: null } } } } } });
    if (!u) throw takDitemukan();
    if (u.peran === "kepala_sekolah") throw dilindungi();
    if (u.murid && !u.murid.persetujuan.length) throw new Galat(409, "PERSETUJUAN_BELUM_ADA", "Catat persetujuan orang tua/wali dulu.");
    await db.pengguna.update({ where: { id: u.id }, data: { aktif: true } });
    await catat(db, k, { aksi: "aktifkan", tabel: "pengguna", baris_id: u.id });
    return { aktif: true };
  }),

  rute("GET /impor/template/{jenis}", { peran: ["staf"] }, async (k) => {
    if (k.param.jenis !== "murid" && k.param.jenis !== "pegawai") throw takDitemukan();
    return unduh(await buatXlsx(k.param.jenis, k.param.jenis === "murid" ? KOLOM_MURID : KOLOM_PEGAWAI, [], 1500), `Template ${k.param.jenis}.xlsx`, TIPE_XLSX);
  }),
  rute("POST /impor/periksa", { peran: ["staf"] }, async (k) => {
    const f = k.form?.get("file"), jenis = String(k.form?.get("jenis") ?? "");
    if (!(f instanceof File)) throw isianSalah("file", "Pilih file Excel dulu.");
    if (jenis !== "murid" && jenis !== "pegawai") throw isianSalah("jenis", "Pilih murid atau pegawai.");
    if (f.size > 5 * 1024 * 1024) throw new Galat(413, "FILE_TERLALU_BESAR", "File paling besar 5 MB.");
    const baris = await bacaXlsx(await f.arrayBuffer());
    if (!baris.length) throw isianSalah("file", "File ini tidak berisi data.");
    if (baris.length > 1500) throw isianSalah("file", "Paling banyak 1.500 baris per file.");
    const { salah, sah } = await periksaImpor(jenis, baris);
    await db.impor.deleteMany({ where: { dibuat_at: { lt: new Date(Date.now() - 86400_000) } } });
    const i = await db.impor.create({ data: { jenis, jumlah_baris: baris.length, baris: (salah.length ? [] : sah) as object[], kesalahan: salah, pengunggah_id: k.p.id } });
    return { impor_id: i.id, jumlah_baris: baris.length, kesalahan: salah };
  }),
  rute("POST /impor/{id}/simpan", { peran: ["staf"] }, async (k) => {
    const i = await db.impor.findFirst({ where: { id: k.param.id, pengunggah_id: k.p.id } });
    if (!i) throw takDitemukan();
    if (i.status !== "diperiksa" || i.dibuat_at.getTime() < Date.now() - 86400_000) throw new Galat(410, "IMPOR_KEDALUWARSA", "Impor ini sudah dipakai atau kedaluwarsa. Unggah ulang filenya.");
    if ((i.kesalahan as unknown[]).length) throw new Galat(409, "MASIH_ADA_KESALAHAN", "Perbaiki semua kesalahan dulu.");
    const baris = i.baris as unknown as (M & P & { kelas: string; kelas_id: string; tanggal_persetujuan_wali: string | null })[];
    const siap = await Promise.all(baris.map(async (b) => { const sandi = sandiAwal(); return { b, sandi, hash_sandi: await hashSandi(sandi), uid: randomUUID(), id: randomUUID() }; }));
    const kini = tgl(hariIni());
    await db.$transaction(async (tx) => {
      await tx.pengguna.createMany({ data: siap.map((s) => ({ id: s.uid, peran: i.jenis === "murid" ? "murid" as const : s.b.peran, nama: s.b.nama_lengkap, login_id: i.jenis === "murid" ? s.b.nis : s.b.email, hash_sandi: s.hash_sandi })) });
      if (i.jenis === "murid") {
        await tx.murid.createMany({ data: siap.map((s) => ({ ...dataMurid(s.b), id: s.id, pengguna_id: s.uid, tanggal_status: kini })) });
        const setuju = siap.filter((s) => s.b.tanggal_persetujuan_wali);
        await tx.persetujuan_wali.createMany({ data: setuju.map((s) => ({ murid_id: s.id, tanggal: tgl(s.b.tanggal_persetujuan_wali!), dicatat_oleh: k.p.id })) });
        for (const [kelas_id, isi] of Map.groupBy(siap, (s) => s.b.kelas_id)) {
          const lama = await tx.anggota_kelas.aggregate({ where: { kelas_id }, _max: { nomor_absen: true } });
          isi.sort((a, b) => a.b.nama_lengkap.localeCompare(b.b.nama_lengkap, "id"));
          await tx.anggota_kelas.createMany({ data: isi.map((s, n) => ({ kelas_id, murid_id: s.id, mulai: kini, nomor_absen: (lama._max.nomor_absen ?? 0) + n + 1 })) });
        }
      } else await tx.pegawai.createMany({ data: siap.map((s) => ({ ...dataPegawai(s.b), id: s.id, pengguna_id: s.uid })) });
      await tx.impor.update({ where: { id: i.id }, data: { status: "tersimpan", baris: [] } });
      await catat(tx, k, { aksi: "impor", tabel: i.jenis, sesudah: { jumlah: siap.length } });
    }, { timeout: 60_000 });
    const kartu = siap.map((s) => ({ nama: s.b.nama_lengkap, login_id: i.jenis === "murid" ? s.b.nis : s.b.email, sandi: s.sandi, kelas: i.jenis === "murid" ? s.b.kelas : undefined })).sort((a, b) => (a.kelas ?? "").localeCompare(b.kelas ?? "", "id", { numeric: true }) || a.nama.localeCompare(b.nama, "id"));
    return unduh(await pdfKartu(await pengaturan(), kartu), `Kartu akun ${i.jenis}.pdf`, TIPE_PDF);
  }),
  rute("GET /ekspor/{jenis}", { peran: ["staf"] }, async (k) => {
    const kini = tgl(hariIni());
    const pembuat: Record<string, () => Promise<[Kolom[], Record<string, unknown>[]]>> = {
      murid: async () => [[...KOLOM_MURID.slice(0, 13), { kunci: "status" }], (await db.murid.findMany({ omit: { nik: false }, orderBy: { pengguna: { nama: "asc" } }, include: { pengguna: true, keanggotaan: { where: { selesai: null, kelas: { jenis: "reguler" } }, include: { kelas: true } } } })).map((m) => ({ ...m, nama_lengkap: m.pengguna.nama, tanggal_lahir: iso(m.tanggal_lahir), kelas: m.keanggotaan[0]?.kelas.nama }))],
      pegawai: async () => [KOLOM_PEGAWAI, (await db.pegawai.findMany({ omit: { nik: false }, orderBy: { pengguna: { nama: "asc" } }, include: { pengguna: true } })).map((p) => ({ ...p, nama_lengkap: p.pengguna.nama, email: p.pengguna.login_id, peran: p.pengguna.peran }))],
      kelas: async () => [[{ kunci: "kelas" }, { kunci: "jurusan" }, { kunci: "jenis" }, { kunci: "wali_kelas", lebar: 30 }, { kunci: "nomor_absen" }, { kunci: "nis", teks: true }, { kunci: "nisn", teks: true }, { kunci: "nama", lebar: 30 }], (await db.kelas.findMany({ where: { tahun_ajaran: { aktif: true } }, orderBy: { nama: "asc" }, include: { wali_kelas: { include: { pengguna: true } }, anggota: { where: anggotaPada(kini), orderBy: { nomor_absen: "asc" }, include: { murid: { include: { pengguna: true } } } } } })).flatMap((x) => x.anggota.map((a) => ({ kelas: x.nama, jurusan: x.jurusan, jenis: x.jenis, wali_kelas: x.wali_kelas?.pengguna.nama, nomor_absen: a.nomor_absen, nis: a.murid.nis, nisn: a.murid.nisn, nama: a.murid.pengguna.nama })))],
      jadwal: async () => [["kelas", "hari", "jam_mulai", "jam_selesai", "mata_pelajaran", "guru", "ruang"].map((kunci) => ({ kunci, teks: true })), (await db.jadwal.findMany({ where: { berlaku_selesai: null, pengajaran: { semester: { aktif: true } } }, orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }], include: { pengajaran: { include: { kelas: true, mapel: true, guru: { include: { pengguna: true } } } } } })).map((j) => ({ ...j, hari: ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][j.hari], kelas: j.pengajaran.kelas.nama, mata_pelajaran: j.pengajaran.mapel.nama, guru: j.pengajaran.guru.pengguna.nama }))],
    };
    if (!Object.hasOwn(pembuat, k.param.jenis)) throw takDitemukan();
    const [kolom, baris] = await pembuat[k.param.jenis]();
    await catat(db, k, { aksi: "ekspor", tabel: k.param.jenis, sesudah: { jumlah_baris: baris.length } });
    return unduh(await buatXlsx(k.param.jenis, kolom, baris), `${k.param.jenis} ${hariIni()}.xlsx`, TIPE_XLSX);
  }),
];
