import type { Metadata } from "next";
import Link from "next/link";
import { iso, tanggalPanjang } from "@/fitur/inti/waktu";
import { pengaturan } from "@/fitur/pengaturan";
import { areaSekolah, beritaPublik, pengumumanPublik } from "@/fitur/situs";
import { KartuBerita } from "@/komponen/kartu-berita";
import { Beranda3D } from "@/tiga-dimensi/beranda-3d";
export const metadata: Metadata = { title: { absolute: "SMAN 1 Cikeusal, Kabupaten Serang" } };
export default async function Beranda() {
  const [s, area, berita, pengumuman] = await Promise.all([pengaturan(), areaSekolah(), beritaPublik(3), pengumumanPublik(4)]);
  return <>
    <h1 className="sr-only">{s.nama}</h1><Beranda3D area={area} />
    <section className="wadah py-14 sm:py-20"><div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-2xl sm:text-3xl">Berita terbaru</h2><Link className="tautan" href="/berita">Semua berita</Link></div>{berita.length ? <ul className="mt-6 grid gap-8 md:grid-cols-3">{berita.map((b) => <li key={b.id}><KartuBerita b={b} /></li>)}</ul> : <p className="mt-6">Belum ada berita.</p>}</section>
    <section className="bg-pucat"><div className="wadah grid gap-12 py-14 sm:py-20 lg:grid-cols-[3fr_2fr]"><div><div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-2xl sm:text-3xl">Pengumuman</h2><Link className="tautan" href="/pengumuman">Semua pengumuman</Link></div>{pengumuman.length ? <ul className="mt-6 divide-y divide-garis border-y border-garis">{pengumuman.map((p) => <li key={p.id} className="py-4"><p className="text-sm text-redup">{tanggalPanjang(iso(p.mulai))}</p><Link href={`/pengumuman/${p.slug}`} className="font-semibold hover:text-tua hover:underline">{p.judul}</Link></li>)}</ul> : <p className="mt-6">Belum ada pengumuman.</p>}</div>
      <div><h2 className="text-2xl sm:text-3xl">Kunjungi kami</h2><address className="mt-6 space-y-3 not-italic"><p>{s.alamat}</p><p>{s.jam_layanan}</p><p><a className="tautan" href={`mailto:${s.email}`}>{s.email}</a></p></address><Link href="/kontak" className="tombol mt-6">Kontak dan lokasi</Link></div></div></section></>;
}
