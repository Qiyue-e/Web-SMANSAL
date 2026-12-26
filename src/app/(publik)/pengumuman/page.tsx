import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/fitur/inti/db";
import { hariIni, iso, tanggalPanjang, tgl } from "@/fitur/inti/waktu";
import { pengumumanPublik } from "@/fitur/situs";
import { Halaman, JudulHalaman } from "@/komponen/situs";
export const metadata: Metadata = { title: "Pengumuman" };
export default async function Pengumuman({ searchParams }: { searchParams: Promise<{ halaman?: string }> }) {
  const h = Math.max(1, Number((await searchParams).halaman) || 1), [p, total] = await Promise.all([pengumumanPublik(15, (h - 1) * 15), db.pengumuman.count({ where: { sasaran: "publik", mulai: { lte: tgl(hariIni()) } } })]);
  return <><JudulHalaman judul="Pengumuman" ket="Informasi SPMB, daftar ulang, dan kegiatan sekolah." /><div className="wadah max-w-4xl py-12">{p.length ? <ul className="divide-y divide-garis border-y border-garis">{p.map((x) => <li key={x.id} className="py-5"><p className="text-sm text-redup">{tanggalPanjang(iso(x.mulai))}</p><h2 className="mt-1 text-xl"><Link className="hover:text-tua hover:underline" href={`/pengumuman/${x.slug}`}>{x.judul}</Link></h2></li>)}</ul> : <p>Belum ada pengumuman.</p>}<Halaman dasar="/pengumuman" kini={h} total={total} per={15} /></div></>;
}
