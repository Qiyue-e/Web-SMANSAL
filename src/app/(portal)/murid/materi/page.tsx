"use client";
import { useData } from "@/komponen/alat";
import { DaftarMateri } from "@/komponen/pelajaran";
import { Bagian, Judul, Kosong, Muat } from "@/komponen/ui";
export default function Materi() {
  const d = useData("/materi");
  return <><Judul>Materi</Judul><Muat d={d}>{(d: any) => d.data.length ? [...Map.groupBy(d.data as any[], (m) => m.mapel)].map(([mapel, isi]) => <Bagian key={mapel} judul={mapel}><DaftarMateri data={isi} /></Bagian>) : <Kosong>Belum ada materi dari guru.</Kosong>}</Muat></>;
}
