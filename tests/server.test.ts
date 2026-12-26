/** Masa simpan, penyimpanan file, backup, dan pemantau (PRV-04, PRD 10.5 dan 11.5). */
import { mkdtemp, rm } from "node:fs/promises";
import { createServer as http } from "node:http";
import { createServer as tcp, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ambilDump, backup, pulihkanFile, sandiBackup } from "@/fitur/cadangan";
import { kirimEmail } from "@/fitur/inti/email";
import { disk, pakaiPenyimpanan, penyimpanan, s3 } from "@/fitur/inti/penyimpanan";
import { hariIni, tambahHari, tgl } from "@/fitur/inti/waktu";
import { AWAL, periksa, type Contoh } from "@/fitur/pantau";
import { AKUN, db, minta, muridNis } from "./alat";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const unggah = async (nama = "jawaban (1).png") => { const f = new FormData(); f.set("file", new File([new Uint8Array(PNG)], nama)); f.set("tujuan", "pengumpulan"); const r = await minta(AKUN.m4, "POST /file", f); expect(r.status).toBe(200); return db.file.findUniqueOrThrow({ where: { id: r.badan.file_id } }); };
const jumlah = async (jenis: string) => (await minta(AKUN.staf, "GET /masa-simpan")).badan.data.find((x: any) => x.jenis === jenis).jumlah as number;
const hapus = async (jenis: string) => { const r = await minta(AKUN.staf, "POST /masa-simpan/hapus", { jenis, konfirmasi: "HAPUS" }); expect(r.status).toBe(200); return r.badan.jumlah as number; };
const lalu = (hari: number) => new Date(Date.now() - hari * 86400_000);

describe("masa simpan (PRV-04)", () => {
  it("skor, absensi, dan surat dihapus 3 tahun setelah murid keluar, sedangkan data pokok, rapor, dan murid lain tetap", async () => {
    const m = await muridNis(AKUN.m1), lain = () => Promise.all([db.nilai.count({ where: { murid_id: { not: m.id } } }), db.absensi.count({ where: { murid_id: { not: m.id } } }), db.surat.count({ where: { murid_id: { not: m.id } } })]), awal = await lain();
    await db.surat.create({ data: { murid_id: m.id, keperluan: "Uji masa simpan", status: "ditolak" } });
    await db.murid.update({ where: { id: m.id }, data: { status: "lulus", tanggal_status: lalu(3 * 366 - 10) } });
    for (const j of ["nilai", "absensi", "surat"]) expect(await jumlah(j)).toBe(0);
    await db.murid.update({ where: { id: m.id }, data: { tanggal_status: lalu(3 * 366 + 1) } });
    for (const j of ["nilai", "absensi", "surat"]) { const n = await jumlah(j); expect(n).toBeGreaterThan(0); expect(await hapus(j)).toBe(n); expect(await jumlah(j)).toBe(0); }
    expect(await lain()).toEqual(awal);
    expect(await db.rapor_versi.count({ where: { rapor: { murid_id: m.id } } })).toBe(2); expect(await db.nilai.count({ where: { murid_id: m.id } })).toBe(0);
    const l = await db.log_perubahan.findFirstOrThrow({ where: { aksi: "hapus_masa_simpan", tabel: "surat" } }); expect(l.sesudah).toEqual({ jumlah: 1 }); expect(l.sebelum).toBeNull();
  });
  it("log hanya bisa dihapus setelah 5 tahun, juga lewat database langsung", async () => {
    const isi = (aksi: string, dibuat_at: Date) => db.log_perubahan.create({ data: { aksi, tabel: "uji", dibuat_at } }), tua = await isi("tua", lalu(5 * 366 + 1)), muda = await isi("muda", lalu(5 * 365 - 5));
    await expect(db.log_perubahan.delete({ where: { id: muda.id } })).rejects.toThrow(); await expect(db.log_perubahan.update({ where: { id: tua.id }, data: { aksi: "x" } })).rejects.toThrow();
    expect(await hapus("log")).toBe(1); expect(await db.log_perubahan.count({ where: { id: muda.id } })).toBe(1);
  });
  it("sesi lama ikut terhapus dan sesi yang berlaku tidak", async () => {
    const p = await db.pengguna.findUniqueOrThrow({ where: { login_id: AKUN.m3 } }), n = await db.sesi_login.count();
    await db.sesi_login.create({ data: { pengguna_id: p.id, hash_token: "sesi-tua", aktif_terakhir_at: lalu(100), kedaluwarsa_at: lalu(91), ip: "-", perangkat: "-" } });
    expect(await hapus("login")).toBe(1); expect(await db.sesi_login.count()).toBe(n);
  });
  it("file tugas yang masih berjalan tetap ada, unggahan lama yang tidak terpakai benar-benar hilang", async () => {
    const baru = await unggah(), tua = await unggah(); await db.file.update({ where: { id: tua.id }, data: { dibuat_at: lalu(366) } });
    expect(await hapus("tugas")).toBe(1); expect(await penyimpanan().ambil(tua.kunci)).toBeNull(); expect((await penyimpanan().ambil(baru.kunci))!.equals(PNG)).toBe(true);
  });
  it("hanya staf yang boleh, dan harus mengetik HAPUS", async () => { expect((await minta(AKUN.kepsek, "POST /masa-simpan/hapus", { jenis: "log", konfirmasi: "HAPUS" })).status).toBe(403); expect((await minta(AKUN.staf, "POST /masa-simpan/hapus", { jenis: "log", konfirmasi: "ya" })).status).toBe(422); });
});

describe("object storage", () => {
  const isi = new Map<string, Buffer>(), sebab: string[] = [];
  const server = http(async (q, r) => {
    const u = new URL(q.url!, "http://s3"), kunci = decodeURIComponent(u.pathname.replace(/^\/sekolah\/?/, "")), b: Buffer[] = []; for await (const c of q) b.push(c as Buffer);
    if (!q.headers.authorization?.startsWith("AWS4-HMAC-SHA256 ") && !u.searchParams.has("X-Amz-Signature")) { sebab.push("tanpa tanda tangan"); return void r.writeHead(403).end(); }
    if (q.method === "PUT") { isi.set(kunci, Buffer.concat(b)); return void r.end(); }
    if (q.method === "DELETE") { isi.delete(kunci); return void r.writeHead(204).end(); }
    if (!kunci) { const semua = [...isi.keys()].filter((x) => x.startsWith(u.searchParams.get("prefix")!)).sort(), a = Number(u.searchParams.get("continuation-token") ?? 0), h = semua.slice(a, a + 2); return void r.end(`<R>${h.map((x) => `<Contents><Key>${x.replace("&", "&amp;")}</Key></Contents>`).join("")}<IsTruncated>${a + 2 < semua.length}</IsTruncated><NextContinuationToken>${a + 2}</NextContinuationToken></R>`); }
    const x = isi.get(kunci); if (!x) return void r.writeHead(404).end(); r.end(x);
  }).listen(0, "127.0.0.1");
  afterAll(() => { pakaiPenyimpanan(undefined); server.close(); });
  const g = () => s3({ endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, bucket: "sekolah", akses: "AKSES", rahasia: "RAHASIA" });
  it("file pribadi dialihkan ke tautan 5 menit, hanya untuk yang berhak", async () => {
    pakaiPenyimpanan(g()); const f = await unggah(); expect(isi.get(f.kunci)!.equals(PNG)).toBe(true);
    const r = await minta(AKUN.m4, `GET /file/${f.id}`), u = new URL(r.kepala.get("location")!); expect(r.status).toBe(302); expect(r.kepala.get("cache-control")).toContain("no-store"); expect(u.searchParams.get("X-Amz-Expires")).toBe("300"); expect(u.searchParams.get("response-content-disposition")).toBe("inline; filename*=UTF-8''jawaban%20%281%29.png");
    expect(Buffer.from(await (await fetch(u)).arrayBuffer()).equals(PNG)).toBe(true); expect((await minta(AKUN.m2, `GET /file/${f.id}`)).status).toBe(404); expect((await minta(null, `GET /file/${f.id}`)).status).toBe(401);
  });
  it("gambar publik tetap lewat server", async () => { const f = await unggah(); await db.file.update({ where: { id: f.id }, data: { tujuan: "publik" } }); const r = await minta(null, `GET /publik/file/${f.id}`); expect(r.status).toBe(200); expect(Buffer.from(r.badan).equals(PNG)).toBe(true); await db.file.delete({ where: { id: f.id } }); });
  it("daftar membaca semua halaman, dan yang tidak ada dijawab null", async () => { const p = g(); for (const x of ["d/a", "d/b", "d/c&d", "d/e", "d/f"]) await p.simpan(x, PNG); expect(await p.daftar("d/")).toEqual(["d/a", "d/b", "d/c&d", "d/e", "d/f"]); expect(await p.ambil("tidak-ada")).toBeNull(); expect(sebab).toEqual([]); });
});

describe("backup", () => {
  it("terenkripsi, bisa dipulihkan, dan file yang dihapus hilang setelah 30 hari", async () => {
    const d = await mkdtemp(join(tmpdir(), "cadangan-")), utama = disk(join(d, "utama")), tujuan = disk(join(d, "tujuan")), sandi = sandiBackup("k".repeat(32)), dump = Buffer.from("PGDMP isi rahasia"), kini = hariIni();
    try {
      pakaiPenyimpanan(utama); await db.pengumpulan_file.deleteMany(); await db.izin_murid.updateMany({ data: { file_id: null } }); await db.file.deleteMany(); const a = await unggah(), b = await unggah();
      expect(await backup(dump, utama, tujuan, sandi, kini)).toMatchObject({ file_baru: 2 }); expect(await backup(dump, utama, tujuan, sandi, kini)).toMatchObject({ file_baru: 0 });
      expect((await tujuan.ambil(`db/${kini}.dump.enc`))!.includes("rahasia")).toBe(false); expect((await ambilDump(tujuan, sandi, kini)).equals(dump)).toBe(true);
      await expect(ambilDump(tujuan, sandiBackup("x".repeat(32)), kini)).rejects.toThrow(); await expect(ambilDump(tujuan, sandi, "2020-01-01")).rejects.toThrow("tidak ada"); await expect(backup(Buffer.from("error"), utama, tujuan, sandi)).rejects.toThrow("pg_dump");
      await utama.hapus(a.kunci); await expect(backup(dump, utama, tujuan, sandi, kini)).resolves.toBeTruthy(); expect(await pulihkanFile(tujuan, utama, sandi)).toEqual({ dikembalikan: 1, tidak_ada_di_backup: [] }); expect((await utama.ambil(a.kunci))!.equals(PNG)).toBe(true);
      await utama.hapus(b.kunci); await db.file.delete({ where: { id: b.id } }); const pada = async (n: number) => { await backup(dump, utama, tujuan, sandi, tambahHari(kini, n)); return !!(await tujuan.ambil(`file/${b.kunci}.enc`)); };
      expect(await pada(1)).toBe(true); expect(await pada(31)).toBe(true); expect(await tujuan.ambil(`db/${kini}.dump.enc`)).toBeNull(); expect(await pada(32)).toBe(false); expect(await tujuan.ambil(`file/${a.kunci}.enc`)).not.toBeNull(); expect(await tujuan.daftar("dihapus/")).toEqual([]);
      const c = await unggah(); await utama.hapus(c.kunci); const n = await db.kejadian.count({ where: { jenis: "backup" } }); await expect(backup(dump, utama, tujuan, sandi, kini)).rejects.toThrow("isinya tidak ada"); expect(await db.kejadian.count({ where: { jenis: "backup" } })).toBe(n);
    } finally { pakaiPenyimpanan(undefined); await rm(d, { recursive: true, force: true }); }
  });
});

describe("pemantau", () => {
  const M = 60_000, T = tgl("2026-12-25").getTime(), baik: Contoh = { hidup: true, galat: [], sisa_disk: 0.5, backup_terakhir: new Date(T) };
  const jalan = (c: Partial<Contoh>[], jarak = M) => { let k = AWAL; return c.map((x, i) => { const h = periksa(k, { ...baik, ...x }, T + i * jarak); k = h.keadaan; return h.kirim.map((p) => p.judul); }); };
  it("satu kegagalan diabaikan, dua kegagalan dikabarkan sekali, lalu pulih dikabarkan", () => { expect(jalan([{ hidup: false }, {}])).toEqual([[], []]); expect(jalan([{ hidup: false }, { hidup: false }, { hidup: false }, {}, {}])).toEqual([[], ["Website sekolah tidak bisa dibuka"], [], ["Website sekolah sudah pulih"], []]); });
  it("error dikumpulkan dan dikirim paling sering satu kali per jam", () => { expect(jalan([{ galat: ["a"] }, { galat: ["b", "b"] }, {}, {}], 25 * M)).toEqual([["Ada 1 error di website sekolah"], [], [], ["Ada 2 error di website sekolah"]]); });
  it("disk dan backup dikabarkan sekali sehari, dan database mati tidak dianggap backup gagal", () => { expect(jalan([{ sisa_disk: 0.1 }, { sisa_disk: 0.1 }])).toEqual([["Ruang disk server hampir habis"], []]); expect(jalan([{ backup_terakhir: null }, { backup_terakhir: null }])).toEqual([["Backup website sekolah tidak berjalan"], []]); expect(jalan([{ backup_terakhir: new Date(T - 25 * 60 * M) }, { backup_terakhir: undefined }])).toEqual([[], []]); expect(jalan([{ backup_terakhir: new Date(T - 27 * 60 * M) }])[0]).toHaveLength(1); });
  it("waktu di database sama dengan waktu sebenarnya, apa pun zona waktu servernya", async () => { const x = await db.kejadian.create({ data: { jenis: "uji", keterangan: "zona" } }), [r] = await db.$queryRaw<{ selisih: number }[]>`SELECT abs(extract(epoch FROM clock_timestamp() - dibuat_at))::float8 AS selisih FROM kejadian WHERE id = ${x.id}::uuid`; expect(r.selisih).toBeLessThan(60); });
  it("titik cek kesehatan terbuka tanpa login dan tidak membocorkan apa pun", async () => { const r = await minta(null, "GET /sehat"); expect(r.status).toBe(200); expect(r.badan).toEqual({ sehat: true }); });
  it("email benar-benar terkirim lewat SMTP", async () => {
    let surat = "", isi = false; const s = tcp((c) => { c.write("220 uji\r\n"); c.on("error", () => {}); c.on("data", (b) => { const t = b.toString(); if (isi) { surat += t; if (surat.endsWith("\r\n.\r\n")) { isi = false; c.write("250 ok\r\n"); } return; } for (const x of t.split("\r\n").filter(Boolean)) { if (/^DATA/i.test(x)) { isi = true; c.write("354 lanjut\r\n"); } else if (/^QUIT/i.test(x)) c.end("221 selesai\r\n"); else c.write("250 ok\r\n"); } }); }); await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
    process.env.SMTP_URL = `smtp://127.0.0.1:${(s.address() as AddressInfo).port}`; try { await kirimEmail("penjaga@contoh.test", "Uji pemantau", "Isi peringatan"); } finally { process.env.SMTP_URL = ""; s.close(); }
    expect(surat).toContain("To: penjaga@contoh.test"); expect(surat).toContain("Subject: Uji pemantau"); expect(surat).toContain("Isi peringatan");
  });
});
