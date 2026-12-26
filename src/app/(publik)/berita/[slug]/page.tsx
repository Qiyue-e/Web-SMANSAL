import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/fitur/inti/db";
import { tanggalPanjang } from "@/fitur/inti/waktu";
import { urlFile } from "@/fitur/situs";
import { Teks } from "@/komponen/situs";
type P = { params: Promise<{ slug: string }> };
const ambil = cache((slug: string) => db.berita.findFirst({ where: { slug: decodeURIComponent(slug), status: "terbit" } }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const b = await ambil((await params).slug); return b ? { title: b.judul, description: b.ringkasan } : {}; }
export default async function SatuBerita({ params }: P) {
  const b = await ambil((await params).slug);
  if (!b) notFound();
  return <article className="wadah max-w-3xl py-10"><Link href="/berita" className="tautan">Semua berita</Link><h1 className="mt-4 text-3xl sm:text-4xl">{b.judul}</h1><p className="mt-3 text-redup">{b.terbit_at && tanggalPanjang(b.terbit_at)}</p>{b.gambar_file_id && <Image src={urlFile(b.gambar_file_id)!} alt={b.teks_alternatif ?? ""} width={1200} height={900} priority className="mt-6 h-auto max-h-[36rem] w-full rounded-xl bg-pucat object-contain" />}<div className="mt-8 text-lg"><Teks isi={b.isi} /></div></article>;
}
