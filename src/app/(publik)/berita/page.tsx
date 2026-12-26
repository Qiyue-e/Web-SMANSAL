import type { Metadata } from "next";
import { db } from "@/fitur/inti/db";
import { beritaPublik } from "@/fitur/situs";
import { KartuBerita } from "@/komponen/kartu-berita";
import { Halaman, JudulHalaman } from "@/komponen/situs";
export const metadata: Metadata = { title: "Berita" };
export default async function Berita({ searchParams }: { searchParams: Promise<{ halaman?: string }> }) {
  const h = Math.max(1, Number((await searchParams).halaman) || 1), [b, total] = await Promise.all([beritaPublik(9, (h - 1) * 9), db.berita.count({ where: { status: "terbit" } })]);
  return <><JudulHalaman judul="Berita sekolah" /><div className="wadah py-12">{b.length ? <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{b.map((x) => <li key={x.id}><KartuBerita b={x} /></li>)}</ul> : <p>Belum ada berita.</p>}<Halaman dasar="/berita" kini={h} total={total} per={9} /></div></>;
}
