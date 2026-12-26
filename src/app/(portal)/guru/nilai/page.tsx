"use client";
import Link from "next/link";
import { useData } from "@/komponen/alat";
import { PilihSemester, useSemester } from "@/komponen/semester";
import { Judul, Kosong, Lencana, Muat } from "@/komponen/ui";
export default function Nilai() {
  const { q } = useSemester(), d = useData(`/pengajaran?${q}`);
  return <><Judul>Nilai</Judul><div className="mb-6"><PilihSemester /></div><Muat d={d}>{(d: any) => d.data.length ? <ul className="grid gap-3 sm:grid-cols-2">{d.data.map((g: any) => <li key={g.id}><Link href={`/guru/nilai/${g.id}`} className="kartu flex items-center justify-between gap-3 hover:border-tua"><span><strong className="text-lg">{g.kelas}</strong><span className="block text-redup">{g.mapel}</span></span>{g.selesai_at ? <Lencana nada="baik">Selesai</Lencana> : <Lencana nada="awas">Belum selesai</Lencana>}</Link></li>)}</ul> : <Kosong>Anda belum punya kelas di semester ini. Hubungi tata usaha kalau ini keliru.</Kosong>}</Muat></>;
}
