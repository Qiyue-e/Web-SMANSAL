"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useData, waktu } from "@/komponen/alat";
import { Jadwal } from "@/komponen/jadwal";
import { DataMurid } from "@/komponen/data-murid";
import { TabelNilai } from "@/komponen/tabel-nilai";
import { Bagian, Judul, Lencana, Muat, Orang, Persen, Tabel } from "@/komponen/ui";
/** Satu halaman telusur tanpa tombol ubah: kelas, lalu mata pelajaran atau murid. */
function Isi() {
  const q = useSearchParams(), kelas = q.get("kelas"), mapel = q.get("mapel"), murid = q.get("murid"), dasar = `/kepsek/akademik?kelas=${kelas}`;
  if (murid) return <DataMurid id={murid} kembali={[kelas ? dasar : "/kepsek/akademik", "Kembali"]} />;
  if (mapel) return <TabelNilai id={mapel} kembali={[dasar, "Kembali ke kelas"]} />;
  return kelas ? <Kelas key={kelas} id={kelas} dasar={dasar} /> : <Semua />;
}
function Semua() {
  const k = useData("/kelas"), p = useData("/pegawai?per_halaman=100");
  return <><Judul>Data akademik</Judul><Bagian judul="Kelas"><Muat d={k}>{(x: any) => <Tabel judul="Kelas" data={x.data} kunci={(y: any) => y.id} kosong="Belum ada kelas." kolom={[{ j: "Kelas", utama: true, isi: (y: any) => <Link className="tautan" href={`/kepsek/akademik?kelas=${y.id}`}>{y.nama}</Link> }, { j: "Jenis", isi: (y: any) => y.jenis === "reguler" ? "Reguler" : "Pilihan" }, { j: "Wali kelas", isi: (y: any) => y.wali ?? "-" }, { j: "Murid", kanan: true, isi: (y: any) => y.jumlah }]} />}</Muat></Bagian><Bagian judul="Pegawai"><Muat d={p}>{(x: any) => <Tabel judul="Pegawai" data={x.data} kunci={(y: any) => y.id} kosong="Belum ada pegawai." kolom={[{ j: "Nama", utama: true, isi: (y: any) => y.nama }, { j: "Email", isi: (y: any) => y.email }, { j: "NIP", isi: (y: any) => y.nip ?? "-" }, { j: "Akun", isi: (y: any) => <Lencana nada={y.aktif ? "baik" : "netral"}>{y.aktif ? "Aktif" : "Nonaktif"}</Lencana> }]} />}</Muat></Bagian></>;
}
function Kelas({ id, dasar }: { id: string; dasar: string }) {
  const d = useData(`/kelas/${id}`), h = useData(`/kehadiran?kelas_id=${id}`), [j, setJ] = useState(false);
  return <Muat d={d}>{(x: any) => <><Judul kembali={["/kepsek/akademik", "Semua data"]} ket={x.wali_kelas ? `Wali kelas ${x.wali_kelas.pengguna.nama}` : undefined}>Kelas {x.nama}</Judul><Bagian judul="Mata pelajaran"><Tabel judul="Mata pelajaran" data={x.pengajaran} kunci={(g: any) => g.id} kosong="Belum ada mata pelajaran." kolom={[{ j: "Mata pelajaran", utama: true, isi: (g: any) => <Link className="tautan" href={`${dasar}&mapel=${g.id}`}>{g.mapel.nama}</Link> }, { j: "Guru", isi: (g: any) => g.guru.pengguna.nama }, { j: "Nilai", isi: (g: any) => <Lencana nada={g.selesai_at ? "baik" : "awas"}>{g.selesai_at ? "Selesai" : "Belum selesai"}</Lencana> }]} /></Bagian>
    <Bagian judul="Kehadiran murid"><Muat d={h}>{(y: any) => <Tabel judul="Kehadiran murid" data={y.data} kunci={(m: any) => m.murid_id} nomor={(m: any) => m.nomor_absen} kosong="Belum ada murid." kolom={[{ j: "Murid", utama: true, isi: (m: any) => <Orang nama={m.nama} nis={m.nis} href={`${dasar}&murid=${m.murid_id}`} /> }, { j: "Kehadiran", kanan: true, isi: (m: any) => <Persen n={m.persen} /> }, { j: "Sakit", kanan: true, isi: (m: any) => m.hari.sakit }, { j: "Izin", kanan: true, isi: (m: any) => m.hari.izin }, { j: "Alpa", kanan: true, isi: (m: any) => m.hari.alpa }]} />}</Muat></Bagian><Materi pengajaran={x.pengajaran} />
    <button type="button" className="tombol-2" aria-expanded={j} onClick={() => setJ(!j)}>{j ? "Tutup jadwal" : "Lihat jadwal"}</button>{j && <div className="mt-4"><Jadwal kelas_id={id} /></div>}</>}</Muat>;
}
function Materi({ pengajaran }: { pengajaran: any[] }) {
  const t = useData("/tugas"), m = useData("/materi"), nama = new Set(pengajaran.map((g) => g.mapel.nama + g.kelas_id));
  if (!t.data || !m.data || !pengajaran.length) return null;
  const kelas = (x: any) => nama.size && pengajaran.some((g) => g.mapel.nama === x.mapel) ? x : null, isi = [...t.data.data.filter(kelas).map((x: any) => ({ ...x, jenis: "Tugas" })), ...m.data.data.filter(kelas).map((x: any) => ({ ...x, jenis: "Materi" }))];
  return <Bagian judul="Materi dan tugas dari mata pelajaran di kelas ini"><Tabel judul="Materi dan tugas" data={isi} kunci={(x: any) => x.id} kosong="Belum ada materi atau tugas." kolom={[{ j: "Judul", utama: true, isi: (x: any) => x.judul }, { j: "Jenis", isi: (x: any) => x.jenis }, { j: "Kelas", isi: (x: any) => `${x.kelas} · ${x.mapel}` }, { j: "Waktu", isi: (x: any) => waktu(x.batas_waktu ?? x.dibuat_at) }]} /></Bagian>;
}
export default function Akademik() { return <Suspense><Isi /></Suspense>; }
