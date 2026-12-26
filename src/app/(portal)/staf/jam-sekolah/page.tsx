"use client";
import { istirahat, type JamSekolah, type Rentang } from "@/fitur/jam-sekolah";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { hariTanggal, kiniIso, kirim, tanggal, useData, useKirim } from "@/komponen/alat";
import { geser } from "@/komponen/bersama";
import { Bagian, Info, Judul, Muat, Pesan } from "@/komponen/ui";

type Versi = { berlaku_mulai: string; jam: JamSekolah };
const HARI: [keyof JamSekolah, string][] = [["biasa", "Senin sampai Kamis"], ["jumat", "Jumat"]];
/** Senin terdekat, termasuk hari ini. */
const seninBerikut = () => { const t = kiniIso(), h = new Date(`${t}T00:00:00Z`).getUTCDay(); return geser(t, (8 - h) % 7); };
const Ringkas = ({ jam }: { jam: JamSekolah }) => <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{HARI.map(([k, n]) => <div key={k}><dt className="font-semibold">{n}</dt><dd><ul>{jam[k].map((m, i) => { const r = istirahat(jam[k]).find((x) => x[0] === m[1]); return <li key={i} className="tabular-nums">Masuk {m[0]}–{m[1]}{r && <span className="block text-redup">Istirahat {r[0]}–{r[1]}</span>}</li>; })}</ul></dd></div>)}</dl>;

function Ubah({ awal, selesai }: { awal: Versi; selesai: (h: { digeser: number; tertinggal: number }, mulai: string) => void }) {
  const [jam, setJam] = useState<JamSekolah>(awal.jam), [mulai, setMulai] = useState(() => (awal.berlaku_mulai > seninBerikut() ? awal.berlaku_mulai : seninBerikut())), k = useKirim(), salah = (n: string) => k.galat?.rincian.find((r) => r.kolom?.split(".")[0] === n)?.pesan;
  const isi = (h: keyof JamSekolah, i: number, j: 0 | 1, v: string) => setJam({ ...jam, [h]: jam[h].map((m, n) => (n === i ? (j ? [m[0], v] : [v, m[1]]) as Rentang : m)) });
  return <form className="kartu space-y-6" onSubmit={async (e) => { e.preventDefault(); let h: any; if (await k.jalan(async () => { h = await kirim("PUT", "/jam-sekolah", { berlaku_mulai: mulai, ...jam }); })) selesai(h, mulai); }}>
    {HARI.map(([h, n]) => <fieldset key={h} aria-describedby={salah(h) ? `salah-${h}` : undefined}><legend className="mb-2 font-semibold">{n}</legend><ul className="space-y-2">{jam[h].map((m, i) => { const sebelum = i ? jam[h][i - 1][1] : "", jeda = sebelum && m[0] && sebelum < m[0]; return <li key={i}>{jeda && <p className="mb-2 text-sm text-redup tabular-nums">Istirahat {sebelum}–{m[0]}</p>}
      <div className="flex flex-wrap items-center gap-2"><span className="w-20 font-medium max-sm:flex-1">Masuk {i + 1}</span><span className="flex items-center gap-2 max-sm:order-last max-sm:w-full">{([0, 1] as const).map((j) => <span key={j} className="flex items-center gap-2">{j === 1 && <span aria-hidden>–</span>}<input type="time" required className="isian !w-32 max-sm:!w-28" aria-label={`${n}, masuk ${i + 1}, jam ${j ? "selesai" : "mulai"}`} aria-invalid={!!salah(h) || undefined} value={m[j]} onChange={(e) => isi(h, i, j, e.target.value)} /></span>)}</span>
        {jam[h].length > 1 && <button type="button" className="ikon-tekan text-bahaya" aria-label={`Hapus ${n}, masuk ${i + 1}`} onClick={() => setJam({ ...jam, [h]: jam[h].filter((_, n) => n !== i) })}><Trash2 aria-hidden className="size-5" /></button>}</div></li>; })}</ul>
      {salah(h) && <p id={`salah-${h}`} role="alert" className="mt-2 text-sm font-semibold text-bahaya">{salah(h)}</p>}
      {jam[h].length < 6 && <button type="button" className="tombol-2 mt-3" onClick={() => setJam({ ...jam, [h]: [...jam[h], ["", ""]] })}><Plus aria-hidden className="size-4" />Tambah jam masuk<span className="sr-only"> {n}</span></button>}</fieldset>)}
    <div><label htmlFor="berlaku" className="mb-1 block font-semibold">Berlaku mulai</label><input id="berlaku" type="date" required className="isian max-w-xs" min={kiniIso()} value={mulai} aria-invalid={!!salah("berlaku_mulai") || undefined} aria-describedby="ket-berlaku" onChange={(e) => setMulai(e.target.value)} /><p id="ket-berlaku" className={`mt-1 text-sm ${salah("berlaku_mulai") ? "font-semibold text-bahaya" : "text-redup"}`}>{salah("berlaku_mulai") ?? `Pilih hari Senin.${mulai ? ` Sekarang terpilih ${hariTanggal(mulai)}.` : ""}`}</p></div>
    {k.galat && !["biasa", "jumat", "berlaku_mulai"].some(salah) && <Pesan galat={k.galat} />}
    <button className="tombol" disabled={k.proses}>{k.proses ? "Menyimpan" : "Simpan jam sekolah"}</button>
  </form>;
}
export default function HalamanJam() {
  const d = useData<{ sekarang: Versi; berikutnya: Versi[] }>("/jam-sekolah"), [pesan, setPesan] = useState<string | null>(null);
  return <><Judul ket="Berlaku untuk semua kelas.">Jam sekolah</Judul><Pesan pesan={pesan} />
    <Muat d={d}>{(x) => { const akhir = x.berikutnya.at(-1) ?? x.sekarang; return <><Bagian judul="Jam sekolah sekarang"><div className="kartu"><Ringkas jam={x.sekarang.jam} /></div></Bagian>
      {x.berikutnya.map((v) => <Bagian key={v.berlaku_mulai} judul={`Berlaku mulai ${tanggal(v.berlaku_mulai)}`}><div className="kartu"><Ringkas jam={v.jam} /></div></Bagian>)}
      <Bagian judul="Ubah jam sekolah"><Info judul="Jadwal ikut bergeser">Jadwal semua kelas menyesuaikan jam baru mulai tanggal yang dipilih, dengan urutan pelajaran yang sama. Jadwal dan absensi sebelum tanggal itu tidak berubah. Kalau jumlah jam masuknya bertambah atau berkurang, jadwal di hari itu tidak digeser dan perlu diatur di menu Jadwal.</Info>
        <Ubah key={JSON.stringify(akhir)} awal={akhir} selesai={async (h, mulai) => { await d.muat(); setPesan(`Jam sekolah tersimpan, berlaku mulai ${tanggal(mulai)}. ${h.digeser} jadwal digeser.${h.tertinggal ? ` ${h.tertinggal} jadwal berada di luar jam baru dan perlu diatur di menu Jadwal.` : ""}`); window.scrollTo({ top: 0 }); }} /></Bagian></>; }}</Muat></>;
}
