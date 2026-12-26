import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { anggotaKelas, kunciRapor } from "./hak";
import { Galat, takDitemukan } from "./inti/galat";
import { catat, db, rute, type Rute } from "./inti/rute";
import { tokenAcak } from "./inti/sesi";
import { iso, tgl } from "./inti/waktu";
import { alasanBelumBisaDiisi } from "./jadwal";
import { buka, bukaPertemuan } from "./pelajaran";

/** Kode berganti setiap 15 detik dan hanya kode sekarang dan sebelumnya yang diterima, supaya foto QR cepat tidak berlaku. */
const GANTI = 15_000;
/** Halaman guru memperbarui sesi setiap beberapa detik. Kalau berhenti, misalnya tab ditutup, QR mati sendiri setelah ini. */
const HIDUP = 20_000;
const langkah = () => Math.floor(Date.now() / GANTI), AWALAN = "ABSEN";
const cap = (rahasia: string, id: string, n: number) => createHmac("sha256", rahasia).update(`${id}.${n}`).digest("base64url").slice(0, 22);
const sama = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ditutup = () => new Galat(409, "QR_DITUTUP", "QR absensi sudah ditutup guru.");

export const ruteQr: Rute[] = [
  /** Guru memunculkan QR ("mulai") atau memperpanjangnya selama masih ditampilkan. */
  rute("POST /jurnal/{jadwalId}/{tanggal}/qr", { peran: ["guru"], skema: z.object({ mulai: z.boolean().default(false) }) }, async (k) => {
    const { j, g, t, anggota, kunci } = await bukaPertemuan(k), belum = await alasanBelumBisaDiisi(j, g.semester, t), sampai = new Date(Date.now() + HIDUP);
    if (belum) throw new Galat(422, "TANGGAL_TIDAK_SESUAI", belum);
    if (k.isi.mulai) {
      const p = await db.pertemuan.upsert({ where: kunci, update: {}, create: { jadwal_id: j.id, pengajaran_id: g.id, tanggal: tgl(t), jam_mulai: j.jam_mulai, jam_selesai: j.jam_selesai, diisi_oleh: k.p.id, lengkap: false } });
      if (!p.terlaksana) throw new Galat(409, "TIDAK_TERLAKSANA", "Pertemuan ini ditandai tidak terlaksana. Ubah di menu Absensi.");
      // Satu pelajaran hanya punya satu QR pada satu waktu.
      await db.$transaction([db.pertemuan.updateMany({ where: { pengajaran_id: g.id, qr_rahasia: { not: null } }, data: { qr_rahasia: null, qr_sampai: null } }), db.pertemuan.update({ where: { id: p.id }, data: { qr_rahasia: tokenAcak(), qr_sampai: sampai } })]);
      await catat(db, k, { aksi: "buka_qr", tabel: "absensi", baris_id: p.id, sesudah: { kelas: g.kelas.nama, mapel: g.mapel.nama, tanggal: t } });
    } else if (!(await db.pertemuan.updateMany({ where: { jadwal_id: j.id, tanggal: tgl(t), qr_rahasia: { not: null } }, data: { qr_sampai: sampai } })).count) throw ditutup();
    const p = await db.pertemuan.findUnique({ where: kunci, omit: { qr_rahasia: false }, include: { absensi: { select: { murid_id: true, status: true } } } });
    if (!p?.qr_rahasia) throw ditutup();
    const n = langkah(), ada = new Map(p.absensi.map((a) => [a.murid_id, a.status])), terbuka = await kunciRapor(anggota.map((a) => a.murid_id), g.semester);
    return { kode: `${AWALAN}.${p.id}.${n}.${cap(p.qr_rahasia, p.id, n)}`, hadir: [...ada.values()].filter((s) => s === "hadir").length, jumlah: anggota.length, belum: anggota.filter((a) => !ada.has(a.murid_id) && terbuka(a.murid_id).kehadiran).map((a) => ({ murid_id: a.murid_id, nama: a.murid.pengguna.nama })) };
  }),
  rute("DELETE /jurnal/{jadwalId}/{tanggal}/qr", { peran: ["guru"] }, async (k) => {
    const { j, t } = await bukaPertemuan(k);
    await db.pertemuan.updateMany({ where: { jadwal_id: j.id, tanggal: tgl(t) }, data: { qr_rahasia: null, qr_sampai: null } });
  }),
  /** Tombol pindai di akun murid hanya muncul kalau jawabannya aktif. */
  rute("GET /pelajaran/{id}/qr", { peran: ["murid"] }, async (k) => {
    const { g } = await buka(k, k.param.id), p = await db.pertemuan.findFirst({ where: { pengajaran_id: g.id, qr_sampai: { gt: new Date() } }, include: { absensi: { where: { murid_id: k.p.murid_id! }, select: { status: true } } } });
    return p ? { aktif: true, tanggal: iso(p.tanggal), jam_mulai: p.jam_mulai, status: p.absensi[0]?.status ?? null } : { aktif: false };
  }),
  rute("POST /pelajaran/{id}/qr", { peran: ["murid"], skema: z.object({ kode: z.string().max(200) }) }, async (k) => {
    const { g } = await buka(k, k.param.id), [awalan, id, n, tanda] = k.isi.kode.split("."), salah = (p: string) => new Galat(422, "QR_TIDAK_BERLAKU", p), murid = k.p.murid_id!;
    if (awalan !== AWALAN || !z.uuid().safeParse(id).success || !tanda) throw salah("Ini bukan QR absensi.");
    const p = await db.pertemuan.findUnique({ where: { id }, omit: { qr_rahasia: false }, include: { pengajaran: { include: { mapel: true } } } });
    if (!p) throw salah("Ini bukan QR absensi.");
    if (p.pengajaran_id !== g.id) throw salah("QR ini untuk pelajaran atau kelas lain.");
    if (!p.qr_rahasia || !p.qr_sampai || p.qr_sampai < new Date()) throw ditutup();
    if (![langkah(), langkah() - 1].some((x) => String(x) === n && sama(cap(p.qr_rahasia!, p.id, x), tanda))) throw salah("QR ini sudah berganti. Pindai QR yang sedang tampil di layar guru.");
    const anggota = (await anggotaKelas(g.kelas_id, p.tanggal)).map((a) => a.murid_id), terbuka = await kunciRapor(anggota, g.semester);
    if (!anggota.includes(murid)) throw takDitemukan();
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM pertemuan WHERE id = ${p.id}::uuid FOR UPDATE`;
      const ada = new Map((await tx.absensi.findMany({ where: { pertemuan_id: p.id } })).map((a) => [a.murid_id, a.status])), saya = ada.get(murid);
      if (saya === "hadir") return { hadir: true };
      // Absensi yang sudah diisi guru lebih kuat daripada QR.
      if (saya) throw new Galat(409, "SUDAH_DIABSEN", "Guru sudah mengisi absensi Anda dengan status lain. Hubungi guru kalau ini keliru.");
      if (!terbuka(murid).kehadiran) throw new Galat(409, "ABSENSI_TERKUNCI", "Rapor Anda sudah diajukan, jadi absensinya terkunci.");
      await tx.absensi.create({ data: { pertemuan_id: p.id, murid_id: murid, status: "hadir" } }); ada.set(murid, "hadir");
      if (anggota.every((x) => ada.has(x) || !terbuka(x).kehadiran)) await tx.pertemuan.update({ where: { id: p.id }, data: { lengkap: true } });
      return { hadir: true };
    });
  }),
];
