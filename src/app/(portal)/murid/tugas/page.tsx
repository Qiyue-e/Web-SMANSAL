"use client";
import Link from "next/link";
import { useData, waktu } from "@/komponen/alat";
import { Bagian, Judul, Kosong, Lencana, Muat, Status } from "@/komponen/ui";
export default function Tugas() {
  const d = useData("/tugas"), G: [string, string, string][] = [["belum", "Belum dikumpulkan", "Semua tugas sudah dikumpulkan."], ["terkumpul", "Sudah dikumpulkan", "Belum ada tugas yang menunggu dinilai."], ["dinilai", "Sudah dinilai", "Belum ada tugas yang dinilai."]];
  return <><Judul>Tugas</Judul><Muat d={d}>{(d: any) => G.map(([s, j, k]) => { const isi = d.data.filter((t: any) => t.status === s); return <Bagian key={s} judul={`${j} (${isi.length})`}>{isi.length ? <ul className="space-y-2">{isi.map((t: any) => <li key={t.id}><Link href={`/murid/tugas/${t.id}`} className="kartu flex flex-wrap items-center justify-between gap-2 hover:border-tua"><span><strong>{t.judul}</strong><span className="block text-redup">{t.mapel} · batas {waktu(t.batas_waktu)}</span></span>{s === "belum" && new Date(t.batas_waktu) < new Date() ? <Lencana nada="bahaya">Lewat batas</Lencana> : t.terlambat ? <Status s="terlambat" /> : null}</Link></li>)}</ul> : <Kosong>{k}</Kosong>}</Bagian>; })}</Muat></>;
}
