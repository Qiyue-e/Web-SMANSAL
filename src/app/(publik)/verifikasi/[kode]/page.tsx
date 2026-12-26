import type { Metadata } from "next";
import { periksaSurat } from "@/fitur/surat";
export const metadata: Metadata = { title: "Periksa surat", robots: { index: false, follow: false } };
export default async function Verifikasi({ params }: { params: Promise<{ kode: string }> }) {
  const s = await periksaSurat((await params).kode);
  return <div className="wadah max-w-xl py-16">{s ? <><p className="inline-block rounded-md bg-baik-pucat px-3 py-1 font-semibold text-baik">Surat ini asli dan masih berlaku</p><h1 className="mt-4 text-3xl">{s.jenis}</h1><dl className="mt-6 divide-y divide-garis border-y border-garis">{[["Nomor", s.nomor], ["Nama", s.nama], ["Tanggal terbit", s.tanggal], ["Diterbitkan oleh", s.sekolah]].map(([a, b]) => <div key={a} className="grid grid-cols-[9rem_1fr] py-3"><dt className="text-redup">{a}</dt><dd className="font-semibold">{b}</dd></div>)}</dl></> : <><h1 className="text-3xl">Surat tidak ditemukan</h1><p className="mt-3">Periksa lagi alamatnya, atau hubungi tata usaha SMAN 1 Cikeusal untuk memastikan surat ini.</p></>}</div>;
}
