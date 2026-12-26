import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { AwsClient } from "aws4fetch";

/** Tempat menyimpan isi file. Di database hanya ada `kunci`-nya. */
export type Penyimpanan = {
  simpan(kunci: string, isi: Uint8Array, tipe?: string): Promise<void>;
  /** null kalau file memang tidak ada. Gangguan lain dilempar sebagai galat. */
  ambil(kunci: string): Promise<Buffer | null>;
  hapus(kunci: string): Promise<void>;
  daftar(awalan?: string): Promise<string[]>;
  /** Tautan langsung yang berlaku 5 menit. Hanya ada di object storage. */
  tautan?(kunci: string, tipe: string, disposisi: string): Promise<string>;
  /** Alamat sekali pakai supaya browser mengirim file besar langsung ke penyimpanan. */
  tautanUnggah?(kunci: string): Promise<string>;
};

export function disk(dir: string): Penyimpanan {
  return {
    async simpan(kunci, isi) { const t = join(dir, kunci); await mkdir(dirname(t), { recursive: true }); await writeFile(`${t}.sementara`, isi); await rename(`${t}.sementara`, t); },
    ambil: (kunci) => readFile(join(dir, kunci)).catch((e) => { if (e.code === "ENOENT") return null; throw e; }),
    hapus: (kunci) => rm(join(dir, kunci), { force: true }),
    async daftar(awalan = "") { const f = await readdir(dir, { recursive: true, withFileTypes: true }).catch((e) => { if (e.code === "ENOENT") return []; throw e; }); return f.filter((x) => x.isFile() && !x.name.endsWith(".sementara")).map((x) => join(x.parentPath, x.name).slice(join(dir, "/").length).replaceAll("\\", "/")).filter((x) => x.startsWith(awalan)); },
  };
}

const xml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
export function s3(o: { endpoint: string; bucket: string; akses: string; rahasia: string; wilayah?: string }): Penyimpanan {
  const k = new AwsClient({ accessKeyId: o.akses, secretAccessKey: o.rahasia, service: "s3", region: o.wilayah || "auto", retries: 3 });
  const alamat = (kunci = "") => `${o.endpoint.replace(/\/$/, "")}/${o.bucket}${kunci && `/${kunci.split("/").map(encodeURIComponent).join("/")}`}`;
  const minta = async (metode: string, url: string, lain: RequestInit = {}) => {
    const r = await k.fetch(url, { method: metode, signal: AbortSignal.timeout(60_000), ...lain });
    if (!r.ok && r.status !== 404) throw new Error(`Object storage menjawab ${r.status} untuk ${metode}`);
    return r;
  };
  return {
    async simpan(kunci, isi, tipe = "application/octet-stream") { const r = await minta("PUT", alamat(kunci), { body: new Uint8Array(isi), headers: { "Content-Type": tipe } }); if (!r.ok) throw new Error("Bucket object storage tidak ditemukan"); },
    async ambil(kunci) { const r = await minta("GET", alamat(kunci)); return r.ok ? Buffer.from(await r.arrayBuffer()) : null; },
    async hapus(kunci) { await minta("DELETE", alamat(kunci)); },
    async daftar(awalan = "") {
      const semua: string[] = [];
      for (let lanjut = "", ada = true; ada; ) {
        const u = new URL(alamat()); u.searchParams.set("list-type", "2"); u.searchParams.set("prefix", awalan); if (lanjut) u.searchParams.set("continuation-token", lanjut);
        const r = await minta("GET", u.href), t = await r.text();
        if (!r.ok) throw new Error("Bucket object storage tidak ditemukan");
        for (const m of t.matchAll(/<Key>([\s\S]*?)<\/Key>/g)) semua.push(xml(m[1]));
        lanjut = xml(t.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] ?? ""); ada = /<IsTruncated>true</.test(t) && !!lanjut;
      }
      return semua;
    },
    async tautan(kunci, tipe, disposisi) {
      const u = new URL(alamat(kunci)); u.searchParams.set("X-Amz-Expires", "300"); u.searchParams.set("response-content-type", tipe); u.searchParams.set("response-content-disposition", disposisi);
      return (await k.sign(u.href, { aws: { signQuery: true } })).url;
    },
  };
}

/** Supabase Storage. Kuncinya diisi otomatis oleh sambungan Supabase di Vercel, dan hanya dipakai di server. */
export function supabase(o: { alamat: string; kunci: string; bucket: string }): Penyimpanan {
  const dasar = `${o.alamat.replace(/\/$/, "")}/storage/v1`, jalur = (kunci: string) => `${o.bucket}/${kunci.split("/").map(encodeURIComponent).join("/")}`;
  const minta = (metode: string, url: string, lain: RequestInit = {}) => fetch(`${dasar}${url}`, { method: metode, signal: AbortSignal.timeout(60_000), ...lain, headers: { apikey: o.kunci, Authorization: `Bearer ${o.kunci}`, ...lain.headers } });
  const wajib = async (r: Response, apa: string) => { if (!r.ok) throw new Error(`Supabase Storage menjawab ${r.status} saat ${apa}`); return r; };
  const json = (isi: unknown) => ({ body: JSON.stringify(isi), headers: { "Content-Type": "application/json" } });
  // Storage menjawab 400 dengan kode 404 di isinya kalau file tidak ada.
  const tidakAda = async (r: Response) => r.status === 404 || (r.status === 400 && String((await r.clone().json().catch(() => null))?.statusCode) === "404");
  return {
    async simpan(kunci, isi, tipe = "application/octet-stream") { await wajib(await minta("POST", `/object/${jalur(kunci)}`, { body: new Uint8Array(isi), headers: { "Content-Type": tipe, "x-upsert": "true" } }), "menyimpan"); },
    async ambil(kunci) { const r = await minta("GET", `/object/authenticated/${jalur(kunci)}`); if (await tidakAda(r)) return null; return Buffer.from(await (await wajib(r, "mengambil")).arrayBuffer()); },
    async hapus(kunci) { const r = await minta("DELETE", `/object/${jalur(kunci)}`); if (!(await tidakAda(r))) await wajib(r, "menghapus"); },
    async daftar(awalan = "") {
      const semua: string[] = [], telusuri = async (folder: string) => {
        for (let offset = 0; ; offset += 1000) {
          const isi = await (await wajib(await minta("POST", `/object/list/${o.bucket}`, json({ prefix: folder, limit: 1000, offset, sortBy: { column: "name", order: "asc" } })), "mendaftar")).json() as { name: string; id: string | null }[];
          for (const x of isi) { const k = folder ? `${folder}/${x.name}` : x.name; if (x.id === null) await telusuri(k); else if (k.startsWith(awalan)) semua.push(k); }
          if (isi.length < 1000) return;
        }
      };
      await telusuri(""); return semua;
    },
    async tautan(kunci, _tipe, disposisi) {
      const { signedURL } = await (await wajib(await minta("POST", `/object/sign/${jalur(kunci)}`, json({ expiresIn: 300 })), "membuat tautan")).json() as { signedURL: string }, nama = disposisi.match(/filename\*=UTF-8''(.+)$/)?.[1];
      return `${dasar}${signedURL}${disposisi.startsWith("attachment") && nama ? `&download=${nama}` : ""}`;
    },
    async tautanUnggah(kunci) { return `${dasar}${(await (await wajib(await minta("POST", `/object/upload/sign/${jalur(kunci)}`, json({})), "membuat tautan unggah")).json() as { url: string }).url}`; },
  };
}

/** Memakai object storage kalau `{awalan}S3_ENDPOINT` diisi, selain itu folder di disk. */
export function pilihPenyimpanan(awalan: "" | "BACKUP_", folder: string | undefined): Penyimpanan | null {
  const e = (n: string) => process.env[`${awalan}S3_${n}`] ?? "";
  if (!e("ENDPOINT")) {
    const { SUPABASE_URL: alamat, SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env, kunci = SUPABASE_SECRET_KEY || SUPABASE_SERVICE_ROLE_KEY;
    if (!awalan && alamat && kunci) return supabase({ alamat, kunci, bucket: process.env.SUPABASE_BUCKET || "berkas" });
    // Folder di Vercel tidak permanen. Lebih baik gagal daripada file murid hilang diam-diam.
    if (!awalan && process.env.VERCEL) throw new Error("Penyimpanan file belum diatur");
    return folder ? disk(folder) : null;
  }
  for (const n of ["BUCKET", "ACCESS_KEY", "SECRET_KEY"]) if (!e(n)) throw new Error(`${awalan}S3_${n} belum diisi`);
  return s3({ endpoint: e("ENDPOINT"), bucket: e("BUCKET"), akses: e("ACCESS_KEY"), rahasia: e("SECRET_KEY"), wilayah: e("REGION") });
}
let gudang: Penyimpanan | undefined;
export const penyimpanan = () => (gudang ??= pilihPenyimpanan("", process.env.DIREKTORI_FILE || ".data/berkas")!);
/** Hanya untuk test. */
export const pakaiPenyimpanan = (p: Penyimpanan | undefined) => { gudang = p; };
