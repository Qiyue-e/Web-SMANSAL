import type { Metadata } from "next";
import Image from "next/image";
import { db } from "@/fitur/inti/db";
import { urlFile } from "@/fitur/situs";
import { JudulHalaman } from "@/komponen/situs";
export const metadata: Metadata = { title: "Galeri" };
export default async function Galeri() {
  const g = await db.galeri.findMany({ orderBy: [{ urutan: "asc" }, { dibuat_at: "desc" }] });
  return <><JudulHalaman judul="Galeri" ket="Kegiatan di SMAN 1 Cikeusal." /><div className="wadah py-12">{g.length ? <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{g.map((x) => <li key={x.id}><figure><Image src={urlFile(x.file_id)!} alt={x.teks_alternatif} width={640} height={480} className="aspect-[4/3] w-full rounded-lg bg-pucat object-cover" /><figcaption className="mt-2 text-redup">{x.keterangan}</figcaption></figure></li>)}</ul> : <p>Belum ada foto.</p>}</div></>;
}
