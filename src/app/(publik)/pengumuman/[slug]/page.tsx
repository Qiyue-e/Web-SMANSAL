import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/fitur/inti/db";
import { hariIni, iso, tanggalPanjang, tgl } from "@/fitur/inti/waktu";
import { Teks } from "@/komponen/situs";
type P = { params: Promise<{ slug: string }> };
const ambil = cache((slug: string) => db.pengumuman.findFirst({ where: { slug: decodeURIComponent(slug), sasaran: "publik", mulai: { lte: tgl(hariIni()) } } }));
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: (await ambil((await params).slug))?.judul }; }
export default async function SatuPengumuman({ params }: P) {
  const p = await ambil((await params).slug);
  if (!p) notFound();
  return <article className="wadah max-w-3xl py-10"><Link href="/pengumuman" className="tautan">Semua pengumuman</Link><h1 className="mt-4 text-3xl">{p.judul}</h1><p className="mt-3 text-redup">{tanggalPanjang(iso(p.mulai))}</p><div className="mt-8 text-lg"><Teks isi={p.isi} /></div></article>;
}
