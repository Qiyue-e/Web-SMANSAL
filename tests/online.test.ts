/** Penyesuaian untuk Vercel, Supabase, Sentry, dan PostHog. */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/fitur/inti/db";
import { koneksi } from "@/fitur/inti/koneksi";
import { pakaiPenyimpanan, supabase } from "@/fitur/inti/penyimpanan";
import { PENGATURAN, polaJalur, saring } from "@/pemantau";
import { AKUN, minta } from "./alat";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
describe("database online", () => {
  it("semua tabel terkunci dari API Supabase", async () => { const r = await db.$queryRaw<{ t: string }[]>`SELECT c.relname::text t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity`; expect(r).toEqual([]); });
  it("koneksi Supabase selalu terenkripsi dan sedikit, koneksi lokal tidak berubah", () => {
    const k = koneksi("postgres://postgres.abc:s%40ndi@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true"); expect(k).toMatchObject({ max: 5, ssl: { rejectUnauthorized: false } }); expect(k.connectionString).toBe("postgres://postgres.abc:s%40ndi@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"); expect(k).not.toHaveProperty("options");
    process.env.SUPABASE_CA = "A\\nB"; try { expect(koneksi("postgres://a:b@db.abc.supabase.co:5432/postgres")).toMatchObject({ ssl: { ca: "A\nB" } }); } finally { delete process.env.SUPABASE_CA; }
    expect(koneksi("postgresql://a:b@localhost:5432/x")).toMatchObject({ max: 20, options: "-c timezone=UTC" });
  });
});
describe("laporan error dan statistik", () => {
  it("alamat rahasia dan id tidak ikut terkirim", () => { for (const [a, b] of [["/reset-kata-sandi/abcDEF123", "/reset-kata-sandi/:kode"], ["/verifikasi/K9X2?x=1", "/verifikasi/:kode"], ["/murid/jadwal/3f2b8c1e-1111-4222-8333-444455556666", "/murid/jadwal/:id"], ["/guru/absensi/3f2b8c1e-1111-4222-8333-444455556666/2026-12-25", "/guru/absensi/:id/:tanggal"], ["/staf/murid?cari=Aisyah", "/staf/murid"], ["/berita/apel-pagi", "/berita/apel-pagi"]]) expect(polaJalur(a)).toBe(b); });
  it("isi permintaan, pengguna, dan pesan database dibuang", () => {
    const e: any = { event_id: "1", request: { url: "https://x.test/reset-kata-sandi/rahasia?nis=260001", data: { sandi: "rahasia" }, cookies: { sesi: "rahasia" }, headers: { cookie: "rahasia" } }, user: { ip_address: "1.2.3.4", email: "a@b.co" }, extra: { nama: "Aisyah" }, breadcrumbs: [{ message: "Aisyah" }], server_name: "x", exception: { values: [{ type: "PrismaError", value: "NIS 260001 milik Aisyah a@b.co", stacktrace: { frames: [{ filename: "app.js", vars: { nama: "Aisyah" } }] } }] } };
    const s = JSON.stringify(saring(e, true)); expect(s).not.toMatch(/rahasia|Aisyah|260001|1\.2\.3\.4|a@b/); expect(s).toContain("PrismaError"); expect(s).toContain("app.js");
    const c = JSON.stringify(saring(e, false)); expect(c).not.toMatch(/rahasia|260001|a@b|1\.2\.3\.4/);
    expect(PENGATURAN.enabled).toBe(false); expect(Object.values(PENGATURAN.dataCollection).filter((v) => v === true)).toEqual([]);
  });
});
describe("Supabase Storage", () => {
  const isi = new Map<string, Buffer>(); let server: Server, g: ReturnType<typeof supabase>;
  beforeAll(async () => {
    server = createServer((q, r) => { const b: Buffer[] = []; q.on("data", (x) => b.push(x)); q.on("end", () => {
      const u = new URL(q.url!, "http://x"), p = decodeURIComponent(u.pathname.replace("/storage/v1/object/", "")), badan = Buffer.concat(b), jawab = (s: number, j: unknown) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(j)); }, tiada = () => jawab(400, { statusCode: "404", error: "not_found" });
      if (q.method === "PUT" && p.startsWith("upload/sign/berkas/")) { if (u.searchParams.get("token") !== "t") return jawab(400, {}); isi.set(p.slice(19), badan); return jawab(200, {}); }
      if (q.headers.authorization !== "Bearer KUNCI") return jawab(403, {});
      if (p.startsWith("upload/sign/")) return jawab(200, { url: `/object/${p}?token=t` });
      if (p.startsWith("sign/")) return jawab(200, { signedURL: `/object/${p}?token=t` });
      if (p.startsWith("list/")) { const d = JSON.parse(badan.toString()).prefix, m = new Map<string, string | null>(); for (const k of isi.keys()) if (!d || k.startsWith(d + "/")) { const s = (d ? k.slice(d.length + 1) : k).split("/"); m.set(s[0], s.length > 1 ? null : "id"); } return jawab(200, [...m].map(([name, id]) => ({ name, id }))); }
      const k = p.replace(/^authenticated\//, "").replace(/^berkas\//, "");
      if (q.method === "POST") { isi.set(k, badan); return jawab(200, {}); }
      if (!isi.has(k)) return tiada();
      if (q.method === "DELETE") { isi.delete(k); return jawab(200, {}); }
      r.writeHead(200); r.end(isi.get(k));
    }); });
    await new Promise<void>((s) => server.listen(0, "127.0.0.1", s)); g = supabase({ alamat: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, kunci: "KUNCI", bucket: "berkas" });
  });
  afterAll(() => { pakaiPenyimpanan(undefined); server.close(); });
  it("menyimpan, membaca, mendaftar, menghapus, dan membuat tautan", async () => {
    await g.simpan("a/b c.png", PNG, "image/png"); await g.simpan("d.png", PNG); expect((await g.ambil("a/b c.png"))!.equals(PNG)).toBe(true); expect(await g.ambil("tidak-ada")).toBeNull(); expect((await g.daftar()).sort()).toEqual(["a/b c.png", "d.png"]);
    expect(await g.tautan!("d.png", "image/png", "attachment; filename*=UTF-8''foto%20a.png")).toMatch(/token=t&download=foto%20a\.png$/); await g.hapus("a/b c.png"); await g.hapus("a/b c.png"); await g.hapus("d.png"); expect(await g.daftar()).toEqual([]);
  });
  it("file besar dikirim browser langsung, lalu diperiksa server", async () => {
    pakaiPenyimpanan(g); const siap = (o = {}) => minta(AKUN.m1, "POST /file/siapkan", { tujuan: "pengumpulan", ukuran: 5_000_000, ...o }), selesai = (id: string, a = AKUN.m1) => minta(a, "POST /file/selesai", { id, tujuan: "pengumpulan", nama: "tugas.png" });
    expect((await siap({ ukuran: 11 * 1024 * 1024 })).status).toBe(413); expect((await siap({ tujuan: "materi" })).status).toBe(422);
    const s = (await siap()).badan; expect((await selesai(s.id)).status).toBe(422); expect((await fetch(s.alamat, { method: "PUT", body: new Uint8Array(PNG) })).ok).toBe(true);
    expect((await selesai(s.id, AKUN.m2)).status).toBe(422); const r = await selesai(s.id); expect(r.status).toBe(200); expect(r.badan.nama).toBe("tugas.png"); expect([...isi.keys()].some((k) => k.startsWith("sementara/"))).toBe(false); expect((await minta(AKUN.m1, `GET /file/${r.badan.file_id}`)).status).toBe(302);
    // Isi yang bukan jenis file yang diterima ditolak, dan sisanya dibersihkan.
    const j = (await siap()).badan; await fetch(j.alamat, { method: "PUT", body: "<script>" }); expect((await selesai(j.id)).status).toBe(415); expect([...isi.keys()].some((k) => k.startsWith("sementara/"))).toBe(false);
    pakaiPenyimpanan(undefined); expect((await siap()).badan).toEqual({ alamat: null });
  });
});
