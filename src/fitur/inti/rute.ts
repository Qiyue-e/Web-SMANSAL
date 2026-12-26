import type { ZodType } from "zod";
import type { Peran } from "@/generated/prisma/enums";
import { db, type Tx } from "./db";
import { Galat, takDitemukan } from "./galat";
import { catatGalat } from "./kejadian";
import { bacaSesi, NAMA_COOKIE, type Pengguna } from "./sesi";

export type Ktx<I = unknown> = { p: Pengguna; param: Record<string, string>; q: Record<string, string>; isi: I; form: FormData | null; ip: string; perangkat: string };
type Metode = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type Rute = { metode: Metode; jalur: string; peran: Peran[] | "publik"; skema?: ZodType; sandiAwalBoleh?: boolean; jalankan: (k: Ktx<any>) => Promise<unknown> };
type Opsi<I> = { peran: Peran[] | "publik"; skema?: ZodType<I>; sandiAwalBoleh?: boolean };

export const SEMUA: Peran[] = ["murid", "guru", "staf", "kepala_sekolah"];
export function rute<I = unknown>(alamat: `${Metode} /${string}`, opsi: Opsi<I>, jalankan: (k: Ktx<I>) => Promise<unknown>): Rute {
  const [metode, jalur] = alamat.split(" ") as [Metode, string];
  return { metode, jalur, ...opsi, jalankan };
}

type Catatan = { aksi: string; tabel: string; baris_id?: string | null; sebelum?: unknown; sesudah?: unknown; alasan?: string | null };
export const catat = (tx: Tx, k: { p: Pengguna | null; ip: string }, d: Catatan) => catatBanyak(tx, k, [d]);
export async function catatBanyak(tx: Tx, k: { p: Pengguna | null; ip: string }, daftar: Catatan[]) {
  const json = (v: unknown) => (v == null ? undefined : JSON.parse(JSON.stringify(v)));
  await tx.log_perubahan.createMany({ data: daftar.map((d) => ({ pengguna_id: k.p?.id ?? null, nama_pengguna: k.p?.nama ?? null, ip: k.ip, aksi: d.aksi, tabel: d.tabel, baris_id: d.baris_id ?? null, sebelum: json(d.sebelum), sesudah: json(d.sesudah), alasan: d.alasan ?? null })) });
}

export function halaman(q: Record<string, string>) {
  const h = Math.max(1, Number(q.halaman) || 1), n = Math.min(100, Math.max(1, Number(q.per_halaman) || 25));
  return { skip: (h - 1) * n, take: n };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cocok(pola: string, jalur: string) {
  const a = pola.split("/"), b = jalur.split("/");
  if (a.length !== b.length) return null;
  const param: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith("{")) param[a[i].slice(1, -1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return param;
}

const jendela = new Map<string, { mulai: number; n: number }>();
function batasi(kunci: string, maks: number) {
  const kini = Date.now(), j = jendela.get(kunci);
  if (!j || kini - j.mulai > 60_000) { if (jendela.size > 5000) jendela.clear(); jendela.set(kunci, { mulai: kini, n: 1 }); return; }
  if (++j.n > maks) throw new Galat(429, "TERLALU_SERING", "Terlalu banyak permintaan. Tunggu satu menit lalu coba lagi.");
}

const jawabGalat = (g: Galat) => Response.json({ kode: g.kode, pesan: g.message, rincian: g.rincian }, { status: g.http, headers: { "Cache-Control": "no-store" } });

export async function layani(daftar: Rute[], req: Request): Promise<Response> {
  let pola = "";
  try {
    const url = new URL(req.url), jalur = url.pathname.replace(/^\/api/, "").replace(/\/$/, "");
    let r: Rute | undefined, param: Record<string, string> | null = null;
    // Jalur tetap didahulukan dari jalur berparameter.
    for (const c of daftar.filter((x) => x.metode === req.method).sort((a, b) => a.jalur.split("{").length - b.jalur.split("{").length)) if ((param = cocok(c.jalur, jalur))) { r = c; break; }
    if (!r || !param) throw takDitemukan();
    pola = r.jalur;
    if (req.method !== "GET") {
      const asal = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
      if (!asal || new URL(asal).host !== host) throw new Galat(403, "ASAL_DITOLAK", "Permintaan ini tidak berasal dari situs sekolah.");
    }
    const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "127.0.0.1").trim();
    const token = req.headers.get("cookie")?.match(new RegExp(`(?:^|; )${NAMA_COOKIE}=([^;]+)`))?.[1];
    const p = await bacaSesi(token);
    if (r.peran !== "publik") {
      if (!p) throw new Galat(401, "BELUM_LOGIN", "Silakan login lagi.");
      batasi(p.sesi_id, 300);
      if (p.wajib_ganti_sandi && !r.sandiAwalBoleh) throw new Galat(403, "WAJIB_GANTI_SANDI", "Ganti kata sandi awal dulu.");
      if (!r.peran.includes(p.peran)) throw new Galat(403, "TIDAK_DIIZINKAN", "Akun Anda tidak punya akses ke fitur ini.");
    }
    for (const [n, v] of Object.entries(param)) if (/id$/i.test(n) && !UUID.test(v)) throw takDitemukan();
    const q = Object.fromEntries(url.searchParams);
    for (const [n, v] of Object.entries(q)) if (/_id$/.test(n) && v && !UUID.test(v)) throw takDitemukan();
    const multipart = req.headers.get("content-type")?.startsWith("multipart/form-data");
    const form = multipart ? await req.formData() : null;
    let isi: unknown = {};
    if (!multipart && req.method !== "GET") { const teks = await req.text(); try { isi = teks ? JSON.parse(teks) : {}; } catch { throw new Galat(422, "ISIAN_TIDAK_VALID", "Isi permintaan bukan JSON yang benar."); } }
    if (r.skema) {
      const h = r.skema.safeParse(isi);
      if (!h.success) {
        const rincian = h.error.issues.map((i) => ({ kolom: i.path.join("."), pesan: i.message }));
        throw new Galat(422, "ISIAN_TIDAK_VALID", rincian[0]?.pesan ?? "Ada isian yang salah.", rincian);
      }
      isi = h.data;
    }
    const hasil = await r.jalankan({ p: p as Pengguna, param, q, isi, form, ip, perangkat: req.headers.get("user-agent") ?? "" });
    if (hasil instanceof Response) return hasil;
    if (hasil === undefined) return new Response(null, { status: 204 });
    return Response.json(hasil, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof Galat) return jawabGalat(e);
    const kode = (e as { code?: string }).code;
    if (kode === "P2002") return jawabGalat(new Galat(409, "SUDAH_ADA", "Data yang sama sudah ada."));
    if (kode === "P2025") return jawabGalat(takDitemukan());
    if (kode === "P2003") return jawabGalat(new Galat(409, "MASIH_DIPAKAI", "Data ini masih dipakai di tempat lain, jadi tidak bisa dihapus."));
    console.error("Kesalahan server:", req.method, new URL(req.url).pathname, e);
    await catatGalat(`${req.method} /api${pola}`, e);
    return jawabGalat(new Galat(500, "KESALAHAN_SERVER", "Terjadi kesalahan di server. Coba lagi beberapa saat."));
  }
}
export { db };
