import type { Metadata } from "next";
import Image from "next/image";
import { pengaturan } from "@/fitur/pengaturan";
import { areaSekolah } from "@/fitur/situs";
import { JudulHalaman, Teks } from "@/komponen/situs";
export const metadata: Metadata = { title: "Profil sekolah", description: "Sejarah, visi, misi, dan fasilitas SMAN 1 Cikeusal." };
export default async function Profil() {
  const [s, area] = await Promise.all([pengaturan(), areaSekolah()]);
  return <><JudulHalaman judul="Profil sekolah" ket={s.visi} />
    <div className="wadah grid gap-12 py-12 lg:grid-cols-[3fr_2fr]">
      <section><h2 className="text-2xl">Sejarah</h2><div className="mt-4 max-w-prose"><Teks isi={s.sejarah} /></div></section>
      <section><h2 className="text-2xl">Misi</h2><ul className="mt-4 divide-y divide-garis border-y border-garis">{s.misi.split("\n").filter(Boolean).map((m) => <li key={m} className="py-3">{m}</li>)}</ul></section>
      <section className="lg:col-span-2"><h2 className="text-2xl">Fasilitas</h2><ul className="mt-4 grid gap-6 sm:grid-cols-2">{area.map((a) => <li key={a.kode} className="border-t-4 border-muda pt-4">{a.foto && <Image src={a.foto} alt={`Foto ${a.nama}`} width={640} height={400} className="mb-4 aspect-[16/10] w-full rounded-lg object-cover" />}<h3 className="text-lg">{a.nama}</h3><p className="mt-1 text-redup">{a.deskripsi}</p></li>)}</ul></section>
    </div></>;
}
