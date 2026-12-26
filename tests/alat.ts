import { db } from "@/fitur/inti/db";
import { layani } from "@/fitur/inti/rute";
import { semuaRute } from "@/fitur/semua-rute";
export { db, semuaRute };
export const SANDI = process.env.SEED_PASSWORD!;
export const AKUN = { staf: "staf.a@contoh.test", kepsek: "kepsek@contoh.test", mtk: "guru.matematika@contoh.test", fis: "guru.fisika@contoh.test", ind: "guru.indonesia@contoh.test", m1: "260001", m2: "260002", m3: "260003", m4: "260004", m5: "260005" };
const cookie = new Map<string, string>();
export async function minta(akun: string | null, alamat: string, isi?: unknown, lain: Record<string, string> = {}) {
  const [metode, jalur] = alamat.split(" "), form = isi instanceof FormData;
  const r = await layani(semuaRute, new Request(`http://uji.test/api${jalur}`, { method: metode, headers: { host: "uji.test", ...(metode === "GET" ? {} : { origin: "http://uji.test" }), ...(akun ? { cookie: akun.startsWith("sesi=") ? akun : await masuk(akun) } : {}), ...(isi && !form ? { "content-type": "application/json" } : {}), ...lain }, body: isi === undefined ? undefined : form ? (isi as FormData) : JSON.stringify(isi) }));
  const tipe = r.headers.get("content-type") ?? "", badan = tipe.includes("json") ? await r.json() : r.status === 204 ? null : new Uint8Array(await r.arrayBuffer());
  return { status: r.status, badan: badan as any, kepala: r.headers };
}
export async function login(login_id: string, kata_sandi = SANDI, lain = {}) { return minta(null, "POST /auth/login", { login_id, kata_sandi, ...lain }, { "x-forwarded-for": `10.0.${Math.floor(Math.random() * 250)}.1` }); }
async function masuk(login_id: string) {
  if (!cookie.has(login_id)) { const r = await login(login_id); if (r.status !== 200) throw new Error(`Login ${login_id} gagal: ${JSON.stringify(r.badan)}`); cookie.set(login_id, r.kepala.get("set-cookie")!.split(";")[0]); }
  return cookie.get(login_id)!;
}
export const lupakan = (id: string) => cookie.delete(id);
export const muridNis = (nis: string) => db.murid.findUniqueOrThrow({ where: { nis } });
export const kelasNama = (nama: string) => db.kelas.findFirstOrThrow({ where: { nama } });
export const ajar = (guru: string, kelas: string) => db.pengajaran.findFirstOrThrow({ where: { kelas: { nama: kelas }, guru: { pengguna: { login_id: guru } } } });
