"use client";
import { hariTanggal, kiniIso, tanggal, useData } from "@/komponen/alat";
import { Angka, Pengumuman } from "@/komponen/bersama";
import { TrenNilai } from "@/komponen/tren-nilai";
import { Bagian, Gulir, Judul, Kosong, Muat, TINGKAT_PRESTASI } from "@/komponen/ui";
const Prestasi = ({ data }: { data: any[] }) => <Bagian id="prestasi" judul="Prestasi siswa dan siswi">{data.length ? <Gulir label="Daftar prestasi"><ul className="divide-y divide-garis">{data.map((p) => <li key={p.id} className="py-4 first:pt-0 last:pb-0"><h3 className="text-base">{p.peringkat}, {p.kegiatan}</h3><p className="mt-1 font-medium">{p.nama}</p><p className="text-sm text-redup">Tingkat {TINGKAT_PRESTASI[p.tingkat].toLowerCase()} · {[p.sebutan, p.kelas].filter(Boolean).join(" ")} · {tanggal(p.tanggal)}</p></li>)}</ul></Gulir> : <Kosong>Belum ada prestasi yang dicatat.</Kosong>}</Bagian>;
export default function Beranda() {
  const d = useData("/dashboard");
  return <><Judul ket={hariTanggal(kiniIso())}>Beranda</Judul><Muat d={d}>{(d: any) => <><div className="mb-6 grid grid-cols-2 gap-2 sm:gap-4"><Angka n={d.pengumuman.length} l="Pengumuman" href="#pengumuman" /><Angka n={d.prestasi.length} l="Prestasi" href="#prestasi" /></div>
    <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2"><Pengumuman data={d.pengumuman} /><Prestasi data={d.prestasi} /></div>
    <TrenNilai /></>}</Muat></>;
}
