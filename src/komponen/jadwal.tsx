"use client";
import { HARI_SEKOLAH, istirahat, jamMasuk, KALENDER, NAMA_HARI, type JamSekolah } from "@/fitur/jam-sekolah";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Clock, DoorOpen, List, QrCode, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { hariSingkat, hariTanggal, kiniIso, tanggalPendek, useData } from "./alat";
import { geser } from "./bersama";
import { Kosong, Lencana, Muat, Pilihan } from "./ui";

export const HARI = NAMA_HARI;
const mnt = (j: string) => { const [a, b] = j.split(":").map(Number); return a * 60 + b; }, /* ruang untuk angka jam terakhir */ UJUNG = 32;
type J = { id: string; hari: number; jam_mulai: string; jam_selesai: string; ruang: string; pengajaran_id: string; mapel: string; kode: string; kode_jadwal: string; kelas: string; jenis: string; guru: string };
type Data = { data: J[]; senin: string; jam: JamSekolah; libur: { tanggal: string; keterangan: string }[] };
type Sifat = { d: Data; guru?: boolean; detail?: string };

/** Sabtu hanya muncul kalau masih ada jadwal lama di hari itu. */
const hariTampil = (d: Data) => (d.data.some((j) => j.hari === 6) ? [...HARI_SEKOLAH, 6] : HARI_SEKOLAH);

/** Jadwal sebagai kalender mingguan atau daftar pelajaran. Di HP, kalender menampilkan satu hari per layar (JDW-02). */
export function Jadwal({ kelas_id, guru, detail }: { kelas_id?: string; guru?: boolean; detail?: string }) {
  const [minggu, setMinggu] = useState(kiniIso), d = useData<Data>(`/jadwal?minggu=${minggu}${kelas_id ? `&kelas_id=${kelas_id}` : ""}`), [t, setT] = useState<"kalender" | "daftar">("kalender");
  return <><div className="papan mb-6"><Pilihan label="Tampilan jadwal" nilai={t} ganti={setT} isi={[["daftar", "List View", List], ["kalender", "Calendar View", CalendarDays]]} /></div>
    <Muat d={d}>{(x) => t === "daftar" ? <Daftar d={x} guru={guru} detail={detail} /> : <div className="bagian mb-6">
      <div className="mb-4 grid grid-cols-[auto_1fr_auto] items-center gap-2"><button type="button" className="tombol px-3" aria-label="Minggu sebelumnya" onClick={() => setMinggu(geser(x.senin, -7))}><ChevronLeft aria-hidden /></button><div className="text-center"><h2 className="text-base sm:text-lg" aria-live="polite">{tanggalPendek(x.senin)} – {tanggalPendek(geser(x.senin, hariTampil(x).length - 1))}</h2>{(kiniIso() < x.senin || kiniIso() > geser(x.senin, 6)) && <button type="button" className="tautan min-h-8" onClick={() => setMinggu(kiniIso())}>Kembali ke minggu ini</button>}</div><button type="button" className="tombol px-3" aria-label="Minggu berikutnya" onClick={() => setMinggu(geser(x.senin, 7))}><ChevronRight aria-hidden /></button></div>
      <Harian d={x} guru={guru} detail={detail} /><Mingguan d={x} guru={guru} detail={detail} /></div>}</Muat></>;
}
const ket = (j: J, guru?: boolean) => guru ? j.kelas : `${j.guru}${j.jenis === "pilihan" ? ` · ${j.kelas}` : ""}`;

function Harian({ d, guru, detail }: Sifat) {
  const [hari, setHari] = useState(() => { const h = new Date(`${kiniIso()}T00:00:00Z`).getUTCDay(); return HARI_SEKOLAH.includes(h) ? h : 1; }), t = geser(d.senin, hari - 1), libur = d.libur.find((l) => l.tanggal === t), isi = d.data.filter((j) => j.hari === hari), tampil = hariTampil(d);
  // Istirahat hanya ditulis di antara dua pelajaran, supaya guru yang mengajar satu jam tidak melihat deretan istirahat.
  const jeda = istirahat(jamMasuk(d.jam, hari)).filter(([a, b]) => isi.some((j) => j.jam_selesai <= a) && isi.some((j) => j.jam_mulai >= b)), urut = [...isi.map((j) => ({ jam: j.jam_mulai, j, r: null })), ...jeda.map((r) => ({ jam: r[0], j: null, r }))].sort((x, y) => x.jam.localeCompare(y.jam));
  return <div className="lg:hidden"><div className="mb-4 grid auto-cols-fr grid-flow-col gap-1">{tampil.map((h) => <button key={h} type="button" aria-pressed={h === hari} onClick={() => setHari(h)} className="segmen px-0">{HARI[h].slice(0, 3)}</button>)}</div>
    <h3 className="mb-3 text-base">{hariTanggal(t)} {t === kiniIso() && <Lencana nada="info">Hari ini</Lencana>}</h3>
    {libur ? <Kosong>Libur: {libur.keterangan}</Kosong> : isi.length ? <ul className="space-y-2">{urut.map(({ j, r }) => { if (!j) return <li key={r![0]} className="py-1 text-center text-sm text-redup">Istirahat {r![0]}–{r![1]}</li>; const x = <><span className="block text-sm font-semibold tabular-nums text-tua-2">{j.jam_mulai}–{j.jam_selesai}</span><strong className="block">{j.mapel}</strong><span className="block text-sm">{ket(j, guru)} · {j.ruang}</span></>, k = "block rounded-xl bg-[#d3eff5]/80 px-4 py-3"; return <li key={j.id}>{detail ? <Link href={`${detail}/${j.pengajaran_id}`} className={`${k} hover:bg-[#d3eff5]`}>{x}</Link> : <div className={k}>{x}</div>}</li>; })}</ul> : <Kosong>Tidak ada pelajaran.</Kosong>}</div>;
}
function Mingguan({ d, guru, detail }: Sifat) {
  // Satu jam setinggi 96 piksel. Kalau pelajarannya lebih pendek, misalnya saat Ramadan, dipertinggi supaya nama pelajaran tidak terpotong.
  const SATU_JAM = Math.min(180, Math.max(96, Math.ceil((92 * 60) / Math.min(60, ...d.data.map((j) => mnt(j.jam_selesai) - mnt(j.jam_mulai))))));
  const awal = Math.floor(Math.min(KALENDER.awal * 60, ...d.data.map((j) => mnt(j.jam_mulai))) / 60), akhir = Math.ceil(Math.max(KALENDER.akhir * 60, ...d.data.map((j) => mnt(j.jam_selesai))) / 60), jam = Array.from({ length: akhir - awal }, (_, i) => awal + i), tinggi = (n: number) => (n / 60) * SATU_JAM, tampil = hariTampil(d);
  return <div className="hidden overflow-hidden rounded-xl border border-garis bg-white/40 lg:grid" style={{ gridTemplateColumns: `3.5rem repeat(${tampil.length}, minmax(0, 1fr))` }}>
    <div aria-hidden className="pt-11">{jam.map((j) => <div key={j} className="border-t border-garis pr-2 pt-1 text-right text-sm text-redup tabular-nums" style={{ height: SATU_JAM }}>{String(j).padStart(2, "0")}</div>)}<div className="border-t border-garis pr-2 pt-1 text-right text-sm text-redup tabular-nums" style={{ height: UJUNG }}>{String(akhir).padStart(2, "0")}</div></div>
    {tampil.map((h) => { const t = geser(d.senin, h - 1), libur = d.libur.find((l) => l.tanggal === t), ini = t === kiniIso(); return <section key={h} className={`border-l border-garis ${ini ? "bg-[#fff8e1]" : ""}`}>
      <h3 className="grid h-11 place-items-center px-1 text-center text-sm font-semibold text-tua-2"><span>{hariSingkat(t)}{ini && <span className="sr-only"> (hari ini)</span>}</span></h3>
      <div className="relative" style={{ height: jam.length * SATU_JAM + UJUNG, backgroundImage: `repeating-linear-gradient(to bottom, var(--color-garis) 0 1px, transparent 1px ${SATU_JAM}px)` }}>
        {libur ? <p className="absolute inset-x-1.5 top-1.5 rounded-md bg-awas-pucat px-2 py-2 text-center text-sm font-semibold text-awas">Libur: {libur.keterangan}</p> : <>{istirahat(jamMasuk(d.jam, h)).map(([a, b]) => <p key={a} className="absolute inset-x-0 grid place-items-center bg-[#e8eff1]/80 text-xs font-medium text-redup" style={{ top: tinggi(mnt(a) - awal * 60), height: tinggi(mnt(b) - mnt(a)) }}><span>Istirahat <span className="tabular-nums">{a}–{b}</span></span></p>)}<ul>{d.data.filter((j) => j.hari === h).map((j) => {
          const x = <><span className="block text-xs font-semibold tabular-nums">{j.jam_mulai}–{j.jam_selesai}</span><strong className="block text-sm leading-tight">{j.mapel}</strong><span className="mt-0.5 block text-xs">{guru ? j.kelas : j.guru.split(",")[0]} · {j.ruang}</span></>, k = "block h-full overflow-hidden rounded-md bg-[#d3eff5] px-2 py-1.5 text-gelap";
          return <li key={j.id} className="absolute inset-x-1 py-px" style={{ top: tinggi(mnt(j.jam_mulai) - awal * 60), height: tinggi(mnt(j.jam_selesai) - mnt(j.jam_mulai)) }}>{detail ? <Link href={`${detail}/${j.pengajaran_id}`} title={`${j.mapel}, ${ket(j, guru)}, ${j.ruang}`} className={`${k} transition-colors hover:bg-[#b9e5ee]`}>{x}</Link> : <div className={k}>{x}</div>}</li>;
        })}</ul></>}</div></section>; })}
  </div>;
}
const BarisJadwal = ({ j }: { j: J }) => <li className="py-1"><span className="flex items-center gap-2 font-medium"><Clock aria-hidden className="size-4 shrink-0 text-tua" />{HARI[j.hari]}, {j.jam_mulai}–{j.jam_selesai} WIB</span><span className="flex items-center gap-2 text-sm"><DoorOpen aria-hidden className="size-4 shrink-0 text-tua" />{j.ruang}</span></li>;
function Daftar({ d, guru, detail }: Sifat) {
  const [cari, setCari] = useState(""), c = cari.trim().toLowerCase(), isi = [...Map.groupBy(d.data, (j) => j.pengajaran_id).values()].filter(([j]) => `${j.mapel} ${j.kode_jadwal} ${j.kelas} ${j.guru}`.toLowerCase().includes(c)).sort(([a], [b]) => a.mapel.localeCompare(b.mapel) || a.kelas.localeCompare(b.kelas, "id", { numeric: true })), J = "mb-1 flex items-center gap-2 text-sm font-semibold text-tua-2";
  return <><label className="mb-6 block"><span className="mb-1 block font-semibold">Cari pelajaran</span><input type="search" className="isian" placeholder={guru ? "Mata pelajaran, kode jadwal, atau kelas" : "Mata pelajaran, kode jadwal, atau guru"} value={cari} onChange={(e) => setCari(e.target.value)} /></label>
    {isi.length ? <ul className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{isi.map((js) => { const j = js[0]; return <li key={j.pengajaran_id} className="bagian flex flex-col">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg">{j.mapel}</h2><p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-redup"><span className="flex items-center gap-1.5 tabular-nums"><QrCode aria-hidden className="size-4 text-tua" /><span className="sr-only">Kode jadwal </span>{j.kode_jadwal}</span><span className="flex items-center gap-1.5"><Users aria-hidden className="size-4 text-tua" />{j.kelas}</span></p></div><Lencana nada="info">{js.length}× seminggu</Lencana></div>
      <div className="my-4 border-t border-garis pt-4"><h3 className={J}><CalendarClock aria-hidden className="size-4" />Jadwal Perkuliahan</h3><ul className="rounded-md bg-[#eff7f9] px-3 py-2">{js.map((x) => <BarisJadwal key={x.id} j={x} />)}</ul></div>
      {!guru && <div className="mb-5 border-t border-garis pt-4"><h3 className={J}><Users aria-hidden className="size-4" />Guru pengajar</h3><p className="flex items-center gap-2"><UserRound aria-hidden className="size-4 text-tua" />{j.guru}</p></div>}
      {detail && <Link href={`${detail}/${j.pengajaran_id}`} className="tombol mt-auto w-full">Detail<span className="sr-only"> {j.mapel} {j.kelas}</span></Link>}</li>; })}</ul> : <Kosong>{c ? "Tidak ada pelajaran yang cocok." : "Belum ada jadwal di minggu ini."}</Kosong>}</>;
}
