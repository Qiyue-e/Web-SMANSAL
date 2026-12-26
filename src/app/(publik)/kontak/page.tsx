import type { Metadata } from "next";
import { pengaturan } from "@/fitur/pengaturan";
import { JudulHalaman } from "@/komponen/situs";
export const metadata: Metadata = { title: "Kontak" };
export default async function Kontak() {
  const s = await pengaturan();
  const isi: [string, React.ReactNode][] = [["Alamat", s.alamat], ["Email", <a key="e" className="tautan" href={`mailto:${s.email}`}>{s.email}</a>], ...(s.telepon ? [["Telepon", <a key="t" className="tautan" href={`tel:${s.telepon.replace(/[^+\d]/g, "")}`}>{s.telepon}</a>] as [string, React.ReactNode]] : []), ["Jam layanan", s.jam_layanan]];
  return <><JudulHalaman judul="Kontak" /><div className="wadah py-12"><dl className="max-w-2xl divide-y divide-garis border-y border-garis">{isi.map(([a, b]) => <div key={a} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]"><dt className="font-semibold">{a}</dt><dd>{b}</dd></div>)}</dl><a className="tombol mt-8" href="https://www.google.com/maps/search/?api=1&query=-6.2170367,106.2352844">Buka lokasi di Google Maps</a></div></>;
}
