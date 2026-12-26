"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { kirim, useData, useKirim } from "./alat";
import { Muat, Pesan, Tabel } from "./ui";

type Kolom = { n: string; l: string; baris?: number };
type Bagian = "materi" | "evaluasi" | "referensi";
const BAGIAN: { b: Bagian; judul: string; kolom: Kolom[]; tambah: string; kosong: string }[] = [
  { b: "materi", judul: "RPS Materi", kolom: [{ n: "cp", l: "Capaian Pembelajaran", baris: 2 }, { n: "materi", l: "Materi", baris: 2 }, { n: "metode", l: "Metode Penyampaian" }, { n: "alokasi", l: "Alokasi Waktu" }], tambah: "Tambah materi", kosong: "Guru belum mengisi RPS materi." },
  { b: "evaluasi", judul: "Evaluasi Aspek", kolom: [{ n: "aspek", l: "Aspek Evaluasi" }, { n: "rencana", l: "Rencana Evaluasi", baris: 2 }], tambah: "Tambah aspek", kosong: "Guru belum mengisi evaluasi aspek." },
  { b: "referensi", judul: "RPS Referensi", kolom: [{ n: "referensi", l: "Referensi" }], tambah: "Tambah referensi", kosong: "Guru belum mengisi referensi." },
];
/** Rencana pembelajaran semester. Murid membaca, guru pengampu mengubah. */
export function Rps({ id, guru }: { id: string; guru?: boolean }) {
  const d = useData(`/pelajaran/${id}/rps`), [ubah, setUbah] = useState(false), [pesan, setPesan] = useState<string | null>(null);
  return <Muat d={d}>{(x: any) => ubah ? <Formulir id={id} awal={x} selesai={async (simpan) => { if (simpan) { await d.muat(); setPesan("RPS tersimpan."); } setUbah(false); }} /> : <><Pesan pesan={pesan} />
    {guru && <div className="mb-4 flex flex-wrap items-center gap-3"><button type="button" className="tombol" onClick={() => { setPesan(null); setUbah(true); }}>{x.materi.length ? "Ubah RPS" : "Isi RPS"}</button>{!x.materi.length && x.sumber.length > 0 && <Salin id={id} sumber={x.sumber} selesai={async () => { await d.muat(); setPesan("RPS disalin. Sesuaikan kalau ada yang berbeda di kelas ini."); }} />}</div>}
    <div className="space-y-8">{BAGIAN.map(({ b, judul, kolom, kosong }) => <section key={b}><h2 className="mb-3 text-lg">{judul}</h2><Tabel judul={judul} data={x[b] as any[]} kunci={(y: any) => y.id ?? JSON.stringify(y)} kosong={kosong} kolom={kolom.map((k, i) => ({ j: k.l, utama: b !== "materi" && i === 0 && kolom.length > 1, isi: (y: any) => <span className="whitespace-pre-line">{y[k.n] || "-"}</span> }))} /></section>)}</div></>}</Muat>;
}
function Salin({ id, sumber, selesai }: { id: string; sumber: { id: string; nama: string }[]; selesai: () => Promise<void> }) {
  const [dari, setDari] = useState(sumber[0].id), k = useKirim();
  return <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2"><span>atau salin dari</span><select className="isian w-auto" value={dari} onChange={(e) => setDari(e.target.value)}>{sumber.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}</select></label><button type="button" className="tombol-2" disabled={k.proses} onClick={() => k.jalan(async () => { await kirim("POST", `/pelajaran/${id}/rps/salin`, { dari }); await selesai(); })}>Salin</button><Pesan galat={k.galat} /></div>;
}
let nomor = 0;
const baru = (x: object = {}) => ({ ...x, _k: ++nomor }) as Record<string, any>;
function Formulir({ id, awal, selesai }: { id: string; awal: Record<Bagian, any[]>; selesai: (simpan: boolean) => Promise<void> }) {
  const [v, setV] = useState(() => Object.fromEntries(BAGIAN.map(({ b }) => [b, awal[b].length ? awal[b].map(baru) : [baru()]])) as Record<Bagian, Record<string, any>[]>), k = useKirim();
  const atur = (b: Bagian, f: (l: Record<string, any>[]) => Record<string, any>[]) => { k.bersihkan(); setV((l) => ({ ...l, [b]: f(l[b]) })); }, isiAda = (b: Bagian, x: Record<string, any>) => BAGIAN.find((y) => y.b === b)!.kolom.some((c) => (x[c.n] ?? "").trim());
  // Baris yang seluruhnya kosong tidak ikut dikirim, jadi nomor barisnya disesuaikan saat menampilkan pesan salah.
  const kirimkan = Object.fromEntries(BAGIAN.map(({ b }) => [b, v[b].filter((x) => isiAda(b, x))])) as typeof v, salah = (b: Bagian, x: Record<string, any>, n: string) => k.galat?.rincian.find((r) => r.kolom === `${b}.${kirimkan[b].indexOf(x)}.${n}`)?.pesan;
  return <form className="space-y-8" onSubmit={async (e) => { e.preventDefault(); if (await k.jalan(() => kirim("PUT", `/pelajaran/${id}/rps`, Object.fromEntries(BAGIAN.map(({ b, kolom }) => [b, kirimkan[b].map((x) => ({ ...(x.id ? { id: x.id } : {}), ...Object.fromEntries(kolom.map((c) => [c.n, x[c.n] ?? ""])) }))]))))) await selesai(true); }}>
    {BAGIAN.map(({ b, judul, kolom, tambah }) => <fieldset key={b}><legend className="mb-3 text-lg font-bold">{judul}</legend><ol className="space-y-3">{v[b].map((x, i) => <li key={x._k} className="kartu"><div className="mb-2 flex items-center justify-between gap-2"><span className="font-semibold">No {i + 1}</span><span className="flex">
      <button type="button" className="ikon-tekan" disabled={!i} aria-label={`Naikkan ${judul} nomor ${i + 1}`} onClick={() => atur(b, (l) => l.map((y, n) => (n === i - 1 ? l[i] : n === i ? l[i - 1] : y)))}><ArrowUp aria-hidden className={`size-5 ${i ? "" : "opacity-30"}`} /></button><button type="button" className="ikon-tekan" disabled={i === v[b].length - 1} aria-label={`Turunkan ${judul} nomor ${i + 1}`} onClick={() => atur(b, (l) => l.map((y, n) => (n === i + 1 ? l[i] : n === i ? l[i + 1] : y)))}><ArrowDown aria-hidden className={`size-5 ${i < v[b].length - 1 ? "" : "opacity-30"}`} /></button>
      <button type="button" className="ikon-tekan text-bahaya" aria-label={`Hapus ${judul} nomor ${i + 1}`} onClick={() => atur(b, (l) => (l.length > 1 ? l.filter((_, n) => n !== i) : [baru()]))}><Trash2 aria-hidden className="size-5" /></button></span></div>
      <div className={`grid gap-3 ${kolom.length > 1 ? "lg:grid-cols-2" : ""}`}>{kolom.map((c) => { const s = salah(b, x, c.n), i1 = `${b}${x._k}${c.n}`, a = { id: i1, className: "isian", value: x[c.n] ?? "", "aria-invalid": !!s || undefined, "aria-describedby": s ? `${i1}s` : undefined, onChange: (e: { target: { value: string } }) => atur(b, (l) => l.map((y, n) => (n === i ? { ...y, [c.n]: e.target.value } : y))) }; return <div key={c.n}><label htmlFor={i1} className="mb-1 block font-medium">{c.l}</label>{c.baris ? <textarea {...a} rows={c.baris} /> : <input {...a} />}{s && <p id={`${i1}s`} className="mt-1 text-sm font-semibold text-bahaya">{s}</p>}</div>; })}</div></li>)}</ol>
      <button type="button" className="tombol-2 mt-3" onClick={() => atur(b, (l) => [...l, baru(b === "materi" ? { metode: l.at(-1)?.metode, alokasi: l.at(-1)?.alokasi } : {})])}><Plus aria-hidden className="size-4" />{tambah}</button></fieldset>)}
    <Pesan galat={k.galat} /><div className="flex flex-wrap gap-2"><button className="tombol" disabled={k.proses}>{k.proses ? "Menyimpan" : "Simpan RPS"}</button><button type="button" className="tombol-2" onClick={() => selesai(false)}>Batal</button></div></form>;
}
