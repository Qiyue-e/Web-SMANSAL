"use client";
import { ArrowLeft, ChevronRight, CircleCheck, CircleX, Eye, EyeOff, Info as IkonInfo, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { GalatApi } from "./alat";
import { KonteksMenu, menuAktif } from "./menu";

export function Judul({ children, aksi, ket, kembali }: { children: ReactNode; aksi?: ReactNode; ket?: ReactNode; kembali?: [string, string] }) {
  const menu = useContext(KonteksMenu), jalur = usePathname(), a = menu && menuAktif(menu, jalur), beranda = menu?.[0], jejak = !menu || a === beranda ? [] : [beranda!, ...(a && (kembali || jalur !== a.u) ? [a] : [])];
  return <div className="mb-6">
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1"><div><h1 className="text-xl sm:text-2xl">{children}</h1>{ket && <p className="mt-1 text-redup">{ket}</p>}</div>
      {jejak.length > 0 && <nav aria-label="Jejak halaman" className="hidden pt-1.5 text-sm md:block"><ol className="flex items-center gap-2 text-redup">{jejak.map((x) => <li key={x.u} className="flex items-center gap-2"><Link href={x.u} className="font-medium text-gelap hover:underline">{x.n}</Link><ChevronRight aria-hidden className="size-3.5" /></li>)}<li aria-current="page" className="max-w-64 truncate">{children}</li></ol></nav>}</div>
    {(kembali || aksi) && <div className="papan mt-4 flex flex-wrap items-center gap-2">{kembali && <Link href={kembali[0]} className="tombol-2"><ArrowLeft aria-hidden className="size-4" />{kembali[1]}</Link>}{aksi}</div>}
  </div>;
}
export const Bagian = ({ judul, aksi, children, id }: { judul: string; aksi?: ReactNode; children: ReactNode; id?: string }) => <section id={id} className="bagian mb-6 scroll-mt-20"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg">{judul}</h2>{aksi}</div>{children}</section>;
/** Daftar panjang digulir di dalam bagiannya sendiri, supaya halaman tidak memanjang. */
export const Gulir = ({ label, children }: { label: string; children: ReactNode }) => <div role="region" aria-label={label} tabIndex={0} className="-m-1 max-h-96 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin]">{children}</div>;
export function Pesan({ galat, pesan }: { galat?: GalatApi | null; pesan?: string | null }) {
  if (galat) return <div role="alert" className="my-3 rounded-lg bg-bahaya-pucat px-4 py-3 text-bahaya"><p className="font-semibold">{galat.pesan}</p>{galat.rincian.filter((r) => r.pesan !== galat.pesan).length > 0 && <ul className="mt-1 list-disc pl-5">{galat.rincian.filter((r) => r.pesan !== galat.pesan).slice(0, 20).map((r, i) => <li key={i}>{r.pesan}</li>)}</ul>}</div>;
  return pesan ? <p role="status" className="my-3 rounded-lg bg-baik-pucat px-4 py-3 font-medium text-baik">{pesan}</p> : null;
}
/** Tampilan memuat, gagal, dan isi untuk setiap daftar. */
export function Muat<T>({ d, children }: { d: { data: T | null; galat: GalatApi | null; muat: () => void }; children: (data: T) => ReactNode }) {
  if (d.galat && !d.data) return <div><Pesan galat={d.galat} /><button type="button" className="tombol-2" onClick={d.muat}>Coba lagi</button></div>;
  if (!d.data) return <div role="status" className="space-y-3"><span className="sr-only">Memuat</span>{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-pucat" />)}</div>;
  return <>{d.galat && <Pesan galat={d.galat} />}{children(d.data)}</>;
}
export const Kosong = ({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) => <div className="rounded-xl border border-dashed border-[#9dbac2] px-4 py-8 text-center text-redup"><p>{children}</p>{aksi && <div className="mt-3">{aksi}</div>}</div>;
const NADA = { netral: "bg-[#e8eff1] text-gelap", info: "bg-pucat text-tua-2", baik: "bg-baik-pucat text-baik", awas: "bg-awas-pucat text-awas", bahaya: "bg-bahaya-pucat text-bahaya" };
export type Nada = keyof typeof NADA;
export const Lencana = ({ nada = "netral", children }: { nada?: Nada; children: ReactNode }) => <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${NADA[nada]}`}>{children}</span>;
/** Kotak keterangan biru, misalnya aturan pengisian. */
export const Info = ({ judul = "Informasi", children }: { judul?: string; children: ReactNode }) => <div className="mb-6 flex gap-3 rounded-lg border border-[#b5e2ea] bg-pucat px-4 py-3"><IkonInfo aria-hidden className="mt-0.5 size-5 shrink-0 text-tua" /><div><p className="font-semibold text-tua-2">{judul}</p><div>{children}</div></div></div>;
/** Nama murid dengan nomor induk di bawahnya. */
export const Orang = ({ nama, nis, href, tekan }: { nama: string; nis: string; href?: string; tekan?: () => void }) => <span className="block py-0.5">{href ? <Link href={href} className="tautan">{nama}</Link> : tekan ? <button type="button" className="tautan min-h-6 text-left" onClick={tekan}>{nama}</button> : nama}<span className="mt-1 block w-fit rounded bg-[#b9e3fb] px-1.5 text-xs font-bold leading-5 text-gelap tabular-nums"><span className="sr-only">NIS </span>{nis}</span></span>;
export const STATUS: Record<string, [string, Nada]> = {
  draf: ["Draf", "netral"], diajukan: ["Diajukan", "info"], dikembalikan: ["Dikembalikan", "awas"], disetujui: ["Disetujui", "baik"], menunggu: ["Menunggu", "info"], ditolak: ["Ditolak", "bahaya"], selesai: ["Selesai", "baik"], menunggu_persetujuan: ["Menunggu persetujuan", "info"], terbit: ["Terbit", "baik"], dibatalkan: ["Dibatalkan", "netral"],
  aktif: ["Aktif", "baik"], lulus: ["Lulus", "info"], pindah: ["Pindah", "netral"], keluar: ["Keluar", "netral"], hadir: ["Hadir", "baik"], sakit: ["Sakit", "awas"], izin: ["Izin", "info"], alpa: ["Alpa", "bahaya"], belum: ["Belum", "awas"], terisi: ["Terisi", "baik"], tidak_terlaksana: ["Tidak terlaksana", "netral"], terkumpul: ["Terkumpul", "info"], terlambat: ["Terlambat", "awas"], dinilai: ["Dinilai", "baik"],
};
const IKON: Record<string, LucideIcon> = { hadir: CircleCheck, sakit: TriangleAlert, izin: TriangleAlert, alpa: CircleX };
export const Status = ({ s, sebutan }: { s: string; sebutan?: string }) => { const [n, w] = STATUS[s] ?? [s, "netral"], Ikon = IKON[s]; return <Lencana nada={w}>{Ikon && <Ikon aria-hidden className="size-3.5" />}{sebutan ?? n}</Lencana>; };
/** Persentase kehadiran sebagai lencana. */
export const Persen = ({ n }: { n: number | null }) => n == null ? <>-</> : <Lencana nada={n >= 90 ? "baik" : n >= 75 ? "awas" : "bahaya"}>{n.toFixed(1).replace(".", ",").replace(",0", "")}%</Lencana>;
export const NAMA_KATEGORI: Record<string, string> = { tugas: "Tugas", ulangan: "Ulangan", tengah_semester: "Tengah semester", akhir_semester: "Akhir semester", praktik: "Praktik" };
export const TINGKAT_PRESTASI: Record<string, string> = { sekolah: "Sekolah", kecamatan: "Kecamatan", kabupaten: "Kabupaten/kota", provinsi: "Provinsi", nasional: "Nasional", internasional: "Internasional" };
export const NAMA_PERAN: Record<string, string> = { murid: "Murid", guru: "Guru", staf: "Staf", kepala_sekolah: "Kepala sekolah" };

export type Kol<T> = { j: string; isi: (b: T) => ReactNode; kanan?: boolean; tengah?: boolean; utama?: boolean; /** Disembunyikan di HP. Isinya harus tetap ada di kolom lain. */ lebar?: boolean };
/** Kolom nomor tampil otomatis. Isi `mulai` di halaman berikutnya, `nomor` untuk nomor absen, atau `nomor={false}` untuk tabel tanpa nomor. */
export function Tabel<T>({ kolom, data, kunci, judul, kosong, nomor = true, mulai = 1, kaki }: { kolom: Kol<T>[]; data: T[]; kunci: (b: T) => string; judul: string; kosong: ReactNode; nomor?: boolean | ((b: T) => ReactNode); mulai?: number; kaki?: ReactNode }) {
  if (!data.length) return <Kosong>{kosong}</Kosong>;
  return <div className="tabel" tabIndex={0} role="region" aria-label={judul}><table className="w-full border-collapse text-left"><caption className="sr-only">{judul}</caption><thead><tr>{nomor && <th scope="col" className="w-14 px-4 py-3 text-sm font-semibold">No</th>}{kolom.map((k) => <th key={k.j} scope="col" className={`whitespace-nowrap px-4 py-3 text-sm font-semibold ${k.kanan ? "text-right" : k.tengah ? "text-center" : ""} ${k.lebar ? "max-sm:hidden" : ""}`}>{k.j}</th>)}</tr></thead><tbody className="divide-y divide-garis">{data.map((b, i) => <tr key={kunci(b)} className="hover:bg-latar">{nomor && <td className="px-4 py-3 text-redup tabular-nums">{typeof nomor === "function" ? nomor(b) : mulai + i}</td>}{kolom.map((k) => k.utama ? <th key={k.j} scope="row" className="min-w-40 px-4 py-3 font-semibold">{k.isi(b)}</th> : <td key={k.j} className={`px-4 py-3 ${k.kanan ? "text-right tabular-nums" : k.tengah ? "text-center tabular-nums" : ""} ${k.lebar ? "max-sm:hidden" : ""}`}>{k.isi(b)}</td>)}</tr>)}</tbody>{kaki && <tfoot><tr className="border-t border-garis"><td colSpan={kolom.length + (nomor ? 1 : 0)} className="px-4 py-4 text-center font-semibold">{kaki}</td></tr></tfoot>}</table></div>;
}
/** Tab selebar kartu. Panah kiri dan kanan berpindah tab. */
export function Tab({ label, tab, awal = 0 }: { label: string; awal?: number; tab: { n: string; ikon?: LucideIcon; isi: () => ReactNode }[] }) {
  const [a, setA] = useState(awal), id = useId(), r = useRef<HTMLDivElement>(null);
  const tombol = (e: KeyboardEvent) => { const n = { ArrowRight: (a + 1) % tab.length, ArrowLeft: (a + tab.length - 1) % tab.length, Home: 0, End: tab.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); setA(n); (r.current?.children[n] as HTMLElement).focus(); };
  return <div className="bagian mb-6"><div ref={r} role="tablist" aria-label={label} className="mb-6 grid grid-cols-2 gap-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none" onKeyDown={tombol}>{tab.map((t, i) => <button key={t.n} type="button" role="tab" id={`${id}t${i}`} aria-selected={i === a} aria-controls={`${id}p`} tabIndex={i === a ? 0 : -1} onClick={() => setA(i)} className="segmen inline-flex items-center justify-center gap-2">{t.ikon && <t.ikon aria-hidden className="size-4 shrink-0" />}{t.n}</button>)}</div><div role="tabpanel" id={`${id}p`} aria-labelledby={`${id}t${a}`} key={a}>{tab[a].isi()}</div></div>;
}
/** Dua pilihan tampilan yang menempel, misalnya Daftar dan Kalender. */
export const Pilihan = <T extends string>({ label, nilai, ganti, isi }: { label: string; nilai: T; ganti: (v: T) => void; isi: [T, string, LucideIcon][] }) => <div role="group" aria-label={label} className="inline-flex gap-1 rounded-full border border-white bg-white/50 p-1">{isi.map(([v, n, Ikon]) => <button key={v} type="button" aria-pressed={v === nilai} onClick={() => ganti(v)} className="segmen flex items-center gap-2 px-4"><Ikon aria-hidden className="size-4" />{n}</button>)}</div>;
export function Halamankan({ total, h, per = 25, ganti }: { total: number; h: number; per?: number; ganti: (n: number) => void }) {
  const n = Math.max(1, Math.ceil(total / per));
  return <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-redup"><p>{total} data</p>{n > 1 && <div className="flex max-w-full flex-wrap items-center gap-2"><button type="button" className="tombol-2" disabled={h <= 1} onClick={() => ganti(h - 1)}>Sebelumnya</button><span>Halaman {h} dari {n}</span><button type="button" className="tombol-2" disabled={h >= n} onClick={() => ganti(h + 1)}>Berikutnya</button></div>}</div>;
}
export function Jendela({ judul, buka, tutup, children, lebar = "max-w-lg" }: { judul: string; buka: boolean; tutup: () => void; children: ReactNode; lebar?: string }) {
  const r = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = r.current; if (!d) return; if (buka && !d.open) d.showModal(); if (!buka && d.open) d.close(); }, [buka]);
  return <dialog ref={r} aria-labelledby={id} onClose={tutup} className={`w-[calc(100%-2rem)] ${lebar} rounded-xl p-0`}>{buka && <div className="p-5 sm:p-6"><div className="mb-4 flex items-start justify-between gap-4"><h2 id={id} className="text-xl">{judul}</h2><button type="button" className="tautan min-h-11 px-2" onClick={() => r.current?.close()}>Tutup</button></div>{children}</div>}</dialog>;
}

export type Medan = { n: string; l: string; t?: "text" | "email" | "password" | "date" | "time" | "number" | "datetime-local" | "area" | "pilih" | "centang"; pilihan?: [string, string][]; ket?: string; wajib?: boolean; baris?: number; maks?: number; auto?: string; langkah?: string };
type Nilai = Record<string, string | boolean>;
/** Formulir dengan label, bantuan, dan pesan salah di dekat isiannya. */
export function Formulir({ medan, awal = {}, tombol, proses, galat, kirim, children, batal }: { medan: (Medan | false | null | undefined)[]; awal?: Nilai; tombol: string; proses?: boolean; galat?: GalatApi | null; kirim: (v: Record<string, any>) => void; children?: ReactNode | ((v: Nilai) => ReactNode); batal?: () => void }) {
  const m = medan.filter((x): x is Medan => !!x), [v, setV] = useState<Nilai>(() => Object.fromEntries(m.map((x) => [x.n, awal[x.n] ?? (x.t === "centang" ? false : "")]))), [lihat, setLihat] = useState<string | null>(null), id = useId(), r = useRef<HTMLFormElement>(null);
  const salah = new Map((galat?.rincian ?? []).map((g) => [g.kolom ?? "", g.pesan])), lain = galat && !(galat.rincian.length && galat.rincian.every((g) => m.some((x) => x.n === g.kolom)));
  useEffect(() => { if (galat) r.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); }, [galat]);
  return (
    <form ref={r} className="space-y-4" onSubmit={(e) => { e.preventDefault(); setLihat(null); const b: Record<string, any> = {}; for (const x of m) { const y = v[x.n] ?? ""; b[x.n] = x.t === "number" ? (y === "" ? null : Number(String(y).replace(",", "."))) : x.t === "datetime-local" ? (y ? `${y}:00+07:00` : "") : x.t === "pilih" && y === "" ? null : y; } kirim(b); }}>
      {m.map((x) => {
        const s = salah.get(x.n), i = `${id}${x.n}`, a = { id: i, name: x.n, "aria-invalid": !!s || undefined, "aria-describedby": s || x.ket ? `${i}k` : undefined, required: x.wajib, className: "isian" } as const, ubah = (e: { target: { value: string } }) => setV((l) => ({ ...l, [x.n]: e.target.value })), k = (s || x.ket) && <p id={`${i}k`} className={`mt-1 text-sm ${s ? "font-semibold text-bahaya" : "text-redup"}`}>{s ?? x.ket}</p>;
        if (x.t === "centang") return <div key={x.n}><label className="flex min-h-11 items-start gap-3 py-2"><input type="checkbox" id={i} name={x.n} checked={!!v[x.n]} aria-invalid={!!s || undefined} aria-describedby={a["aria-describedby"]} onChange={(e) => setV((l) => ({ ...l, [x.n]: e.target.checked }))} className="mt-1 size-5 shrink-0 accent-tua" /><span>{x.l}</span></label>{k}</div>;
        // Tombol mata menampilkan satu kata sandi saja, dan kembali tersembunyi saat formulir dikirim. Fokus tetap di isian supaya papan ketik HP tidak menutup.
        if (x.t === "password") { const l = lihat === x.n, Ikon = l ? EyeOff : Eye; return <div key={x.n}><label htmlFor={i} className="mb-1 block font-semibold">{x.l}</label><div className="relative"><input {...a} className="isian isian-sandi" type={l ? "text" : "password"} autoComplete={x.auto ?? "off"} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={String(v[x.n] ?? "")} onChange={ubah} /><button type="button" aria-label={l ? "Sembunyikan kata sandi" : "Lihat kata sandi"} title={l ? "Sembunyikan kata sandi" : "Lihat kata sandi"} aria-controls={i} onMouseDown={(e) => e.preventDefault()} onClick={() => setLihat(l ? null : x.n)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-tua"><Ikon aria-hidden className="size-5" /></button></div>{k}</div>; }
        return <div key={x.n}><label htmlFor={i} className="mb-1 block font-semibold">{x.l}{!x.wajib && x.t !== "pilih" && <span className="font-normal text-redup"> (opsional)</span>}</label>{x.t === "area" ? <textarea {...a} rows={x.baris ?? 4} maxLength={x.maks} value={String(v[x.n] ?? "")} onChange={ubah} /> : x.t === "pilih" ? <select {...a} value={String(v[x.n] ?? "")} onChange={ubah}><option value="">Pilih</option>{x.pilihan?.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select> : <input {...a} type={x.t === "number" ? "text" : x.t ?? "text"} inputMode={x.t === "number" ? "decimal" : undefined} maxLength={x.maks} step={x.langkah} autoComplete={x.auto ?? "off"} value={String(v[x.n] ?? "")} onChange={ubah} />}{k}</div>;
      })}
      {typeof children === "function" ? children(v) : children}
      {lain && <Pesan galat={galat} />}
      <div className="flex flex-wrap gap-2 pt-1"><button className="tombol" disabled={proses}>{proses ? "Menyimpan" : tombol}</button>{batal && <button type="button" className="tombol-2" onClick={batal}>Batal</button>}</div>
    </form>
  );
}
export function PilihFile({ label, terima, ket, unggah, nama, banyak }: { label: string; terima: string; ket?: string; nama?: string | null; banyak?: boolean; unggah: (f: File[]) => Promise<void> }) {
  const id = useId(), [proses, setProses] = useState(false), [g, setG] = useState<GalatApi | null>(null);
  return <div><label htmlFor={id} className="mb-1 block font-semibold">{label}</label><input id={id} type="file" accept={terima} multiple={banyak} disabled={proses} className="block w-full rounded-lg border border-[#7f9aa2] p-2 file:mr-3 file:rounded-md file:border-0 file:bg-pucat file:px-3 file:py-2 file:font-semibold file:text-tua" onChange={async (e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (!f.length) return; setProses(true); setG(null); try { await unggah(f); } catch (x) { setG(x as GalatApi); } finally { setProses(false); } }} />{ket && <p className="mt-1 text-sm text-redup">{ket}</p>}{proses && <p role="status" className="mt-1">Mengunggah</p>}{nama && !proses && <p className="mt-1 font-medium text-baik">Terunggah: {nama}</p>}<Pesan galat={g} /></div>;
}
/** Tombol yang meminta kepastian (dan alasan, kalau perlu) sebelum menjalankan tindakan. */
export function TombolPasti({ label, judul, ket, tombol, alasan, kelas = "tombol-2", jalan, disabled }: { label: string; judul: string; ket?: ReactNode; tombol: string; alasan?: string; kelas?: string; disabled?: boolean; jalan: (alasan: string) => Promise<unknown> }) {
  const [buka, setBuka] = useState(false), [proses, setProses] = useState(false), [g, setG] = useState<GalatApi | null>(null);
  return <><button type="button" className={kelas} disabled={disabled} onClick={() => { setG(null); setBuka(true); }}>{label}</button><Jendela judul={judul} buka={buka} tutup={() => setBuka(false)}>{ket && <div className="mb-4">{ket}</div>}<Formulir medan={[alasan ? { n: "alasan", l: alasan, t: "area", wajib: true, maks: 500, baris: 3 } : null]} tombol={tombol} proses={proses} galat={g} batal={() => setBuka(false)} kirim={async (v) => { setProses(true); setG(null); try { await jalan(v.alasan ?? ""); setBuka(false); } catch (e) { setG(e as GalatApi); } finally { setProses(false); } }} /></Jendela></>;
}
export const KartuAkun = ({ k }: { k: { nama: string; login_id: string; sandi: string } }) => <div className="rounded-xl border-2 border-dashed border-tua p-4"><p className="font-bold">{k.nama}</p><p>{k.login_id.includes("@") ? "Email" : "NIS"}: {k.login_id}</p><p>Kata sandi awal: <code className="rounded bg-pucat px-2 py-1 text-lg font-bold">{k.sandi}</code></p><p className="mt-2 text-sm text-redup">Catat atau cetak sekarang. Kata sandi ini tidak bisa ditampilkan lagi setelah ditutup, dan wajib diganti saat login pertama.</p></div>;
