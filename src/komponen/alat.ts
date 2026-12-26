"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";

export type GalatApi = { kode: string; pesan: string; rincian: { kolom?: string; pesan: string }[]; status: number };
const PUTUS: GalatApi = { kode: "KONEKSI", pesan: "Koneksi terputus. Isian Anda masih ada, coba kirim lagi.", rincian: [], status: 0 };

/** Bernilai true saat pengguna dikeluarkan otomatis. Peringatan "isian belum disimpan" harus diam supaya halaman tidak tertahan terbuka. */
export const keluarOtomatis = { berjalan: false };
/** Semua panggilan API lewat sini. Kalau sesi habis, jendela login muncul di atas halaman lalu permintaan diulang. */
export async function panggil(metode: string, jalur: string, isi?: unknown): Promise<Response> {
  const form = isi instanceof FormData;
  let r: Response;
  try { r = await fetch(`/api${jalur}`, { method: metode, headers: isi && !form ? { "Content-Type": "application/json" } : {}, body: isi === undefined ? undefined : form ? isi : JSON.stringify(isi), cache: "no-store" }); } catch { throw PUTUS; }
  if (r.ok) return r;
  const g = { status: r.status, rincian: [], pesan: "Terjadi kesalahan. Coba lagi.", kode: "?", ...(await r.json().catch(() => ({}))) } as GalatApi;
  if (g.kode === "BELUM_LOGIN") {
    const lanjut = await new Promise<boolean>((selesai) => { if (!window.dispatchEvent(new CustomEvent("sesi-habis", { detail: selesai, cancelable: true }))) return; selesai(false); });
    if (lanjut) return panggil(metode, jalur, isi);
  }
  if (g.kode === "WAJIB_GANTI_SANDI") location.assign("/ganti-kata-sandi");
  throw g;
}
export async function kirim<T = any>(metode: string, jalur: string, isi?: unknown): Promise<T> { const r = await panggil(metode, jalur, isi ?? (metode === "GET" ? undefined : {})); return r.status === 204 ? (undefined as T) : r.json(); }
export async function unduhBerkas(metode: string, jalur: string, isi?: unknown) {
  const r = await panggil(metode, jalur, isi), url = URL.createObjectURL(await r.blob()), a = document.createElement("a");
  a.href = url; a.download = r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "unduhan"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** File di atas 4 MB dikirim langsung ke penyimpanan kalau servernya mendukung, karena hosting membatasi ukuran kiriman. */
export async function unggah(file: File, tujuan: string): Promise<{ file_id: string; nama: string }> {
  if (file.size > 4_000_000) {
    const s = await kirim<{ id?: string; alamat: string | null }>("POST", "/file/siapkan", { tujuan, ukuran: file.size });
    if (s.alamat) {
      const r = await fetch(s.alamat, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } }).catch(() => null);
      if (!r?.ok) throw { status: r?.status ?? 0, kode: "UNGGAH_GAGAL", pesan: "File gagal dikirim. Periksa koneksi, lalu coba lagi.", rincian: [] } satisfies GalatApi;
      return kirim("POST", "/file/selesai", { id: s.id, tujuan, nama: file.name });
    }
  }
  const f = new FormData(); f.set("file", file); f.set("tujuan", tujuan); return kirim("POST", "/file", f);
}

export function useData<T = any>(jalur: string | null) {
  const [data, setData] = useState<T | null>(null), [galat, setGalat] = useState<GalatApi | null>(null), [memuat, setMemuat] = useState(!!jalur), urut = useRef(0);
  const muat = useCallback(async () => {
    if (!jalur) return;
    const n = ++urut.current; setMemuat(true); setGalat(null);
    try { const d = await kirim<T>("GET", jalur); if (n === urut.current) setData(d); } catch (e) { if (n === urut.current) setGalat(e as GalatApi); } finally { if (n === urut.current) setMemuat(false); }
  }, [jalur]);
  useEffect(() => { void muat(); }, [muat]);
  return { data, galat, memuat, muat, setData };
}
/** Memuat ulang berkala selama halamannya dilihat, dan langsung saat pengguna kembali ke halaman ini. */
export function usePantau(muat: () => unknown, detik: number) {
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible") void muat(); }, t = setInterval(f, detik * 1000);
    document.addEventListener("visibilitychange", f);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", f); };
  }, [muat, detik]);
}
/** Menu yang turun dari sebuah tombol: menutup saat menekan di luar, menekan Escape, atau pindah halaman. */
export function useMenuTurun() {
  const [buka, setBuka] = useState(false), r = useRef<HTMLDivElement>(null), pembuka = useRef<HTMLButtonElement>(null), jalur = usePathname();
  useEffect(() => setBuka(false), [jalur]);
  useEffect(() => { if (!buka) return; const f = (e: PointerEvent) => { if (!r.current?.contains(e.target as Node)) setBuka(false); }; document.addEventListener("pointerdown", f); return () => document.removeEventListener("pointerdown", f); }, [buka]);
  return { buka, setBuka, pembuka, wadah: { ref: r, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape" && buka) { setBuka(false); pembuka.current?.focus(); } }, onBlur: (e: FocusEvent) => { if (e.relatedTarget && !r.current?.contains(e.relatedTarget as Node)) setBuka(false); } } };
}
/** Status kirim untuk tombol dan formulir. */
export function useKirim() {
  const [proses, setProses] = useState(false), [galat, setGalat] = useState<GalatApi | null>(null), [pesan, setPesan] = useState<string | null>(null);
  const jalan = async (f: () => Promise<unknown>, berhasil?: string) => { setProses(true); setGalat(null); setPesan(null); try { await f(); setPesan(berhasil ?? null); return true; } catch (e) { setGalat((e as GalatApi).pesan ? (e as GalatApi) : { ...PUTUS, pesan: "Terjadi kesalahan di halaman ini. Muat ulang lalu coba lagi." }); if (!(e as GalatApi).pesan || e instanceof Error) console.error(e); return false; } finally { setProses(false); } };
  return { proses, galat, pesan, jalan, bersihkan: () => { setGalat(null); setPesan(null); } };
}
const fmt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...o }); return (d: string | Date | null | undefined) => (d ? f.format(new Date(typeof d === "string" && d.length === 10 ? `${d}T12:00:00+07:00` : d)) : "-"); };
export const tanggal = fmt({ dateStyle: "long" }), tanggalPendek = fmt({ day: "numeric", month: "short", year: "numeric" }), waktu = fmt({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), hariTanggal = fmt({ weekday: "long", day: "numeric", month: "long" }), hariSingkat = fmt({ weekday: "long", day: "numeric", month: "short" });
export const isoHari = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");
export const kiniIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
export const persen = (n: number | null | undefined) => (n == null ? "-" : `${n.toFixed(1).replace(".", ",")}%`);
export const angka = (n: number | null | undefined) => (n == null ? "-" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n));
