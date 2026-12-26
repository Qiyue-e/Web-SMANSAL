"use client";
import { TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { angka, useData } from "./alat";
import { Bagian, Kosong, Muat } from "./ui";

type Titik = { id: string; nama: string; nilai: number };
/** Nilai rata-rata tiap semester dari rapor yang sudah disetujui. Sumbernya sama dengan tab Riwayat akademik. */
export function TrenNilai() {
  const d = useData("/riwayat-akademik");
  return <Bagian judul="Tren indeks nilai" aksi={<Link href="/akun#riwayat" className="tautan">Riwayat akademik</Link>}><Muat d={d}>{(x: any) => { const t: Titik[] = x.data.filter((s: any) => s.nilai != null); return t.length ? <Grafik t={t} /> : <Kosong>Tren tampil setelah rapor pertama Anda disetujui.</Kosong>; }}</Muat></Bagian>;
}
/** Garisnya SVG yang ikut melebar, sedangkan titik dan tulisan berupa HTML supaya ukurannya tetap terbaca di HP. */
function Grafik({ t }: { t: Titik[] }) {
  const n = t.map((s) => s.nilai), akhir = t.at(-1)!, lalu = t.at(-2), selisih = lalu ? Math.round((akhir.nilai - lalu.nilai) * 10) / 10 : 0;
  const bawah = Math.max(0, Math.min(80, Math.floor((Math.min(...n) - 3) / 10) * 10)), atas = Math.min(100, Math.max(bawah + 20, Math.ceil((Math.max(...n) + 3) / 10) * 10));
  const x = (i: number) => ((i + 0.5) * 100) / t.length, y = (v: number) => ((atas - v) * 100) / (atas - bawah), Panah = selisih < 0 ? TrendingDown : TrendingUp;
  return <div className="kartu">
    <p className="flex flex-wrap items-baseline gap-x-3"><strong className="text-3xl tabular-nums">{angka(akhir.nilai)}</strong><span className="text-redup">Semester {akhir.nama}</span></p>
    <p className="mt-1 flex items-center gap-2 text-sm">{!lalu ? "Garis tren muncul setelah ada nilai dari dua semester." : selisih === 0 ? "Sama dengan semester sebelumnya" : <><Panah aria-hidden className="size-4 shrink-0 text-tua" />{selisih > 0 ? "Naik" : "Turun"} {angka(Math.abs(selisih))} dari semester sebelumnya</>}</p>
    <div className="mt-8 grid grid-cols-[2rem_1fr]">
      <div aria-hidden className="relative h-40 text-xs text-redup tabular-nums">{[atas, (atas + bawah) / 2, bawah].map((v) => <span key={v} className="absolute right-2 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{angka(v)}</span>)}</div>
      <div className="relative h-40">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">{[atas, (atas + bawah) / 2, bawah].map((v) => <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} stroke="var(--color-garis)" vectorEffect="non-scaling-stroke" />)}<polyline fill="none" stroke="var(--color-tua)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" points={t.map((s, i) => `${x(i)},${y(s.nilai)}`).join(" ")} /></svg>
        <ol aria-label="Nilai rata-rata tiap semester">{t.map((s, i) => <li key={s.id} className="group absolute inset-y-0" style={{ left: `${(i * 100) / t.length}%`, width: `${100 / t.length}%` }}>
          <span className="sr-only">Semester {s.nama}: {angka(s.nilai)}</span>
          <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-tua/40 opacity-0 group-hover:opacity-100" />
          <span aria-hidden className="absolute left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-tua ring-2 ring-white" style={{ top: `${y(s.nilai)}%` }} />
          <span aria-hidden className="absolute left-1/2 -translate-x-1/2 -translate-y-[calc(100%+0.6rem)] text-sm font-bold leading-none tabular-nums" style={{ top: `${y(s.nilai)}%` }}>{angka(s.nilai)}</span>
        </li>)}</ol>
      </div>
      <div aria-hidden className="col-start-2 mt-2 grid text-center text-xs leading-tight text-redup" style={{ gridTemplateColumns: `repeat(${t.length}, minmax(0, 1fr))` }}>{t.map((s) => { const [tahun, jenis] = s.nama.split(" "); return <span key={s.id} title={`Semester ${s.nama}`}><span className="block font-semibold capitalize text-gelap">{jenis}</span>{tahun.replace(/20(\d\d)\/20(\d\d)/, "$1/$2")}</span>; })}</div>
    </div>
  </div>;
}
