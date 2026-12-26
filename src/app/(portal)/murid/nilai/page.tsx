"use client";
import { angka, useData } from "@/komponen/alat";
import { useSemester } from "@/komponen/semester";
import { Bagian, Judul, Kosong, Lencana, Muat, Tabel } from "@/komponen/ui";
/** Hanya nilai per mata pelajaran dan rata-ratanya. Skor per tugas dan ulangan tidak ditampilkan di sini. */
export default function Nilai() {
  const { q, dipilih } = useSemester(), d = useData(`/nilai-saya?${q}`);
  return <><Judul ket={dipilih ? `Semester ${dipilih.nama}` : undefined}>Nilai</Judul><Muat d={d}>{(d: any) => d.data.length ? <Bagian judul="Daftar nilai"><Tabel judul="Daftar nilai" data={d.data} kunci={(m: any) => m.id} kosong="" kolom={[{ j: "Mata pelajaran", utama: true, isi: (m: any) => <>{m.mapel}<span className="block text-sm font-normal text-redup sm:hidden">{m.guru}</span></> }, { j: "Guru", lebar: true, isi: (m: any) => m.guru }, { j: "Nilai", kanan: true, isi: (m: any) => m.rapor_terbit ? <strong>{angka(m.nilai_akhir)}</strong> : <Lencana>Menunggu rapor</Lencana> }]} kaki={d.nilai == null ? <span className="font-normal text-redup">Nilai rata-rata tampil setelah rapor disetujui.</span> : <>Nilai rata-rata: {angka(d.nilai)}</>} /></Bagian> : <Kosong>Belum ada mata pelajaran di semester ini.</Kosong>}</Muat></>;
}
