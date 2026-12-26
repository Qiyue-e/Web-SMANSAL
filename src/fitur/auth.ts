import { z } from "zod";
import { hariIni, iso, tgl } from "./inti/waktu";
import { Galat, takDitemukan } from "./inti/galat";
import { kirimEmail } from "./inti/email";
import { catat, db, rute, SEMUA, type Rute } from "./inti/rute";
import { buatSesi, cocokSandi, hashSandi, NAMA_COOKIE, sidik, tokenAcak, type Pengguna } from "./inti/sesi";
import sandiUmum from "./inti/sandi-umum.json";
import { kelasDiwalikan } from "./hak";
import { emailMurid, idLogin } from "./identitas";

export const TUJUAN = { murid: "/murid", guru: "/guru", staf: "/staf", kepala_sekolah: "/kepsek" } as const;
const umum = new Set<string>(sandiUmum);
const MENIT15 = 15 * 60_000;
const PALSU = hashSandi("pembanding-waktu-saja");

/** Aturan kata sandi AUTH-02. Mengembalikan alasan penolakan, atau null kalau diterima. */
export function alasanSandiDitolak(sandi: string, o: { peran: string; login_id: string; tanggal_lahir?: string | null }) {
  const min = o.peran === "murid" ? 8 : 10, kecil = sandi.toLowerCase();
  if (sandi.length < min) return `Kata sandi minimal ${min} karakter.`;
  if (sandi.length > 200) return "Kata sandi terlalu panjang.";
  if (kecil === o.login_id.toLowerCase() || kecil === emailMurid(o.login_id)) return "Kata sandi tidak boleh sama dengan NIS atau email.";
  if (o.tanggal_lahir) {
    const [t, b, h] = o.tanggal_lahir.split("-"), angka = sandi.replace(/\D/g, "");
    if (angka.length === sandi.replace(/[-/. ]/g, "").length && [t + b + h, h + b + t].includes(angka)) return "Kata sandi tidak boleh berupa tanggal lahir.";
  }
  if (umum.has(kecil) || /^(.)\1+$/.test(sandi) || "01234567890123456789".includes(sandi)) return "Kata sandi ini terlalu sering dipakai orang. Pilih yang lain.";
  return null;
}

export async function gantiSandi(pengguna_id: string, sandi: string, kecualiSesi?: string) {
  const u = await db.pengguna.findUniqueOrThrow({ where: { id: pengguna_id }, include: { murid: true } });
  const alasan = alasanSandiDitolak(sandi, { peran: u.peran, login_id: u.login_id, tanggal_lahir: u.murid && iso(u.murid.tanggal_lahir) })
    ?? ((await cocokSandi(u.hash_sandi, sandi)) ? "Kata sandi baru harus berbeda dari yang sekarang." : null);
  if (alasan) throw new Galat(422, "SANDI_DITOLAK", alasan, [{ kolom: "sandi_baru", pesan: alasan }]);
  const hash_sandi = await hashSandi(sandi);
  await db.$transaction([
    db.pengguna.update({ where: { id: u.id }, data: { hash_sandi, wajib_ganti_sandi: false } }),
    db.sesi_login.deleteMany({ where: { pengguna_id: u.id, ...(kecualiSesi ? { id: { not: kecualiSesi } } : {}) } }),
  ]);
}

/** Murid butuh persetujuan orang tua/wali dan status yang masih boleh login (AKN-03, PRV-01). */
export async function bolehLogin(u: { id: string; peran: string; aktif: boolean }) {
  if (!u.aktif) return false;
  if (u.peran !== "murid") return true;
  const m = await db.murid.findUnique({ where: { pengguna_id: u.id }, include: { persetujuan: { where: { ditarik_at: null }, take: 1 } } });
  if (!m || !m.persetujuan.length) return false;
  if (m.status === "aktif") return true;
  return m.status === "lulus" && tgl(hariIni()).getTime() - m.tanggal_status.getTime() <= 90 * 86400_000;
}

const cookie = (token: string, detik?: number) => `${NAMA_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${process.env.APP_URL?.startsWith("https") ? "; Secure" : ""}${detik === undefined ? "" : `; Max-Age=${detik}`}`;

export const ruteAuth: Rute[] = [
  rute("POST /auth/login", { peran: "publik", skema: z.object({ login_id: z.string().trim().min(1, "Isi email.").max(200), kata_sandi: z.string().min(1, "Isi kata sandi.").max(200) }) }, async (k) => {
    const login_id = idLogin(k.isi.login_id), sejak = new Date(Date.now() - MENIT15);
    const terakhirBerhasil = await db.percobaan_login.findFirst({ where: { login_id, berhasil: true }, orderBy: { dibuat_at: "desc" } });
    const batas = terakhirBerhasil && terakhirBerhasil.dibuat_at > sejak ? terakhirBerhasil.dibuat_at : sejak;
    const [gagal, gagalIp] = await Promise.all([
      db.percobaan_login.findMany({ where: { login_id, berhasil: false, dibuat_at: { gt: batas } }, orderBy: { dibuat_at: "desc" }, take: 5 }),
      db.percobaan_login.count({ where: { ip: k.ip, berhasil: false, dibuat_at: { gt: sejak } } }),
    ]);
    if (gagal.length >= 5 || gagalIp >= 100) {
      const sisa = gagal.length >= 5 ? Math.max(1, Math.ceil((gagal[0].dibuat_at.getTime() + MENIT15 - Date.now()) / 60_000)) : 15;
      throw new Galat(429, "LOGIN_TERKUNCI", `Terlalu banyak percobaan. Coba lagi dalam ${sisa} menit.`);
    }
    const u = await db.pengguna.findUnique({ where: { login_id } });
    const benar = await cocokSandi(u?.hash_sandi ?? (await PALSU), k.isi.kata_sandi);
    if (!u || !benar) {
      await db.percobaan_login.create({ data: { login_id, ip: k.ip, berhasil: false } });
      await catat(db, { p: null, ip: k.ip }, { aksi: "login_gagal", tabel: "pengguna", baris_id: u?.id });
      throw new Galat(401, "LOGIN_GAGAL", "Email atau kata sandi salah.");
    }
    if (!(await bolehLogin(u))) throw new Galat(403, "AKUN_BELUM_AKTIF", "Akun belum aktif. Hubungi tata usaha.");
    const token = await buatSesi(u, k.ip, k.perangkat);
    await db.percobaan_login.create({ data: { login_id, ip: k.ip, berhasil: true } });
    await db.pengguna.update({ where: { id: u.id }, data: { login_terakhir_at: new Date() } });
    await catat(db, { p: { id: u.id, nama: u.nama } as Pengguna, ip: k.ip }, { aksi: "login", tabel: "pengguna", baris_id: u.id });
    return Response.json({ peran: u.peran, wajib_ganti_sandi: u.wajib_ganti_sandi, tujuan: TUJUAN[u.peran] }, { headers: { "Set-Cookie": cookie(token), "Cache-Control": "no-store" } });
  }),
  rute("POST /auth/logout", { peran: SEMUA, sandiAwalBoleh: true }, async (k) => {
    await db.sesi_login.deleteMany({ where: { id: k.p.sesi_id } });
    return new Response(null, { status: 204, headers: { "Set-Cookie": cookie("", 0) } });
  }),
  /** Dipanggil browser selama pengguna masih bergerak atau mengetik. Membaca sesinya sudah memperpanjang batas waktunya. */
  rute("POST /auth/aktif", { peran: SEMUA, sandiAwalBoleh: true }, async () => {}),
  rute("GET /auth/saya", { peran: SEMUA, sandiAwalBoleh: true }, async (k) => {
    const m = k.p.murid_id ? await db.murid.findUnique({ where: { id: k.p.murid_id }, omit: { nik: false } }) : null;
    const g = k.p.pegawai_id ? await db.pegawai.findUnique({ where: { id: k.p.pegawai_id }, omit: { nik: false } }) : null;
    const a = m && (await db.anggota_kelas.findFirst({ where: { murid_id: m.id, selesai: null, kelas: { jenis: "reguler", tahun_ajaran: { aktif: true } } }, include: { kelas: { include: { wali_kelas: { include: { pengguna: { select: { nama: true } } } } } } } }));
    return { nama: k.p.nama, login_id: k.p.login_id, peran: k.p.peran, wajib_ganti_sandi: k.p.wajib_ganti_sandi, murid: m, kelas: a ? { nama: a.kelas.nama, wali: a.kelas.wali_kelas?.pengguna.nama ?? null } : null, pegawai: g, kelas_wali: await kelasDiwalikan(k.p) };
  }),
  rute("POST /auth/ganti-sandi", { peran: SEMUA, sandiAwalBoleh: true, skema: z.object({ sandi_lama: z.string().max(200), sandi_baru: z.string().max(200) }) }, async (k) => {
    const u = await db.pengguna.findUniqueOrThrow({ where: { id: k.p.id } });
    if (!(await cocokSandi(u.hash_sandi, k.isi.sandi_lama))) throw new Galat(422, "SANDI_DITOLAK", "Kata sandi sekarang salah.", [{ kolom: "sandi_lama", pesan: "Kata sandi sekarang salah." }]);
    await gantiSandi(u.id, k.isi.sandi_baru, k.p.sesi_id);
    await catat(db, k, { aksi: "ganti_sandi", tabel: "pengguna", baris_id: u.id });
  }),
  rute("POST /auth/lupa-sandi", { peran: "publik", skema: z.object({ email: z.string().trim().max(200) }) }, async (k) => {
    const u = await db.pengguna.findUnique({ where: { login_id: k.isi.email.toLowerCase() } });
    if (u && u.aktif && u.peran !== "murid" && (await db.token_reset.count({ where: { pengguna_id: u.id, dibuat_at: { gt: new Date(Date.now() - 3600_000) } } })) < 3) {
      const token = tokenAcak();
      await db.token_reset.create({ data: { pengguna_id: u.id, hash_token: sidik(token), kedaluwarsa_at: new Date(Date.now() + 30 * 60_000) } });
      kirimEmail(u.login_id, "Atur ulang kata sandi", `Halo ${u.nama},\n\nBuka tautan ini untuk membuat kata sandi baru. Tautan berlaku 30 menit dan hanya bisa dipakai sekali.\n\n${process.env.APP_URL}/reset-kata-sandi/${token}\n\nKalau Anda tidak memintanya, abaikan email ini.`).catch((e) => console.error("Email reset gagal dikirim:", e.message));
    }
    return Response.json({ pesan: "Kalau email terdaftar, tautan sudah dikirim." }, { status: 202 });
  }),
  rute("POST /auth/reset-sandi", { peran: "publik", skema: z.object({ token: z.string().max(200), sandi_baru: z.string().max(200) }) }, async (k) => {
    const t = await db.token_reset.findUnique({ where: { hash_token: sidik(k.isi.token) }, include: { pengguna: true } });
    if (!t || t.dipakai_at || t.kedaluwarsa_at < new Date() || !t.pengguna.aktif) throw new Galat(410, "TAUTAN_KEDALUWARSA", "Tautan ini sudah dipakai atau kedaluwarsa. Minta tautan baru.");
    await gantiSandi(t.pengguna_id, k.isi.sandi_baru);
    await db.token_reset.updateMany({ where: { pengguna_id: t.pengguna_id, dipakai_at: null }, data: { dipakai_at: new Date() } });
    await db.percobaan_login.deleteMany({ where: { login_id: t.pengguna.login_id, berhasil: false } });
    await catat(db, { p: { id: t.pengguna_id, nama: t.pengguna.nama } as Pengguna, ip: k.ip }, { aksi: "reset_sandi", tabel: "pengguna", baris_id: t.pengguna_id });
  }),
];
