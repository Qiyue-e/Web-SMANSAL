"use client";
import { Megaphone, Trophy } from "lucide-react";
import { hariTanggal, kiniIso, tanggal, useData } from "@/komponen/alat";
import { Angka, Pengumuman } from "@/komponen/bersama";
import { TrenNilai } from "@/komponen/tren-nilai";
import { Bagian, Gulir, Judul, Kosong, Lencana, Muat, TINGKAT_PRESTASI } from "@/komponen/ui";
const Prestasi = ({ data }: { data: any[] }) => <Bagian id="prestasi" judul="Prestasi siswa dan siswi">{data.length ? <Gulir label="Daftar prestasi"><ul className="space-y-3">{data.map((p) => <li key={p.id} className="kartu flex gap-4"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-awas-pucat text-awas"><Trophy className="size-5" /></span>
  <div className="min-w-0"><h3 className="text-base">{p.peringkat}, {p.kegiatan}</h3><p className="mt-1 font-medium">{p.nama}</p><p className="text-sm text-redup">{[p.sebutan, p.kelas].filter(Boolean).join(" ")} · {tanggal(p.tanggal)}</p><p className="mt-2"><Lencana nada="info">Tingkat {TINGKAT_PRESTASI[p.tingkat].toLowerCase()}</Lencana></p></div></li>)}</ul></Gulir> : <Kosong>Belum ada prestasi yang dicatat.</Kosong>}</Bagian>;
export default function Beranda() {
  const d = useData("/dashboard");
  return <><Judul ket={hariTanggal(kiniIso())}>Beranda</Judul><Muat d={d}>{(d: any) => <><div className="mb-6 grid grid-cols-2 gap-2 sm:gap-4"><Angka ikon={Megaphone} n={d.pengumuman.length} l="Pengumuman" href="#pengumuman" /><Angka ikon={Trophy} n={d.prestasi.length} l="Prestasi" href="#prestasi" /></div>
    <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2"><Pengumuman data={d.pengumuman} /><Prestasi data={d.prestasi} /></div>
    <TrenNilai /></>}</Muat></>;
}
