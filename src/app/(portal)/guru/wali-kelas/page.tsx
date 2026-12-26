"use client";
import Link from "next/link";
import { angka, useData } from "@/komponen/alat";
import { Bagian, Judul, Lencana, Muat, Orang, Persen, Tabel } from "@/komponen/ui";
import { Wali } from "@/komponen/wali";
function Isi({ id }: { id: string }) {
  const h = useData(`/kehadiran?kelas_id=${id}`), r = useData(`/kelas/${id}/rapor`), k = useData(`/kelas/${id}`);
  return <><Bagian judul="Murid"><Muat d={h}>{(x: any) => <Tabel judul="Kehadiran dan nilai kelas" data={x.data} kunci={(m: any) => m.murid_id} nomor={(m: any) => m.nomor_absen} kosong="Kelas ini belum punya murid." kolom={[{ j: "Nama", utama: true, isi: (m: any) => <Orang nama={m.nama} nis={m.nis} href={`/guru/wali-kelas/murid/${m.murid_id}`} /> }, { j: "Kehadiran", kanan: true, isi: (m: any) => <Persen n={m.persen} /> }, { j: "Hari sakit", kanan: true, isi: (m: any) => m.hari.sakit }, { j: "Hari izin", kanan: true, isi: (m: any) => m.hari.izin }, { j: "Hari alpa", kanan: true, isi: (m: any) => m.hari.alpa }, { j: "Bolos sebagian", kanan: true, isi: (m: any) => m.bolos_sebagian ? <Lencana nada="awas">{m.bolos_sebagian} hari</Lencana> : "0" }, { j: "Rata-rata", kanan: true, isi: (m: any) => angka(r.data?.data.find((y: any) => y.murid_id === m.murid_id)?.rata_rata) }]} />}</Muat></Bagian>
    <Bagian judul="Nilai mata pelajaran"><Muat d={k}>{(x: any) => <Tabel judul="Mata pelajaran" data={x.pengajaran} kunci={(g: any) => g.id} kosong="Belum ada mata pelajaran di kelas ini." kolom={[{ j: "Mata pelajaran", utama: true, isi: (g: any) => <Link className="tautan" href={`/guru/nilai/${g.id}`}>{g.mapel.nama}</Link> }, { j: "Guru", isi: (g: any) => g.guru.pengguna.nama }, { j: "Nilai", isi: (g: any) => <Lencana nada={g.selesai_at ? "baik" : "awas"}>{g.selesai_at ? "Selesai" : "Belum selesai"}</Lencana> }]} />}</Muat></Bagian></>;
}
export default function Kelas() { return <Wali>{(k) => <><Judul>Kelas {k.nama}</Judul><Isi id={k.id} /></>}</Wali>; }
