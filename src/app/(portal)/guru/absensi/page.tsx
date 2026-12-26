"use client";
import Link from "next/link";
import { useState } from "react";
import { hariTanggal, kiniIso, useData } from "@/komponen/alat";
import { Bagian, Judul, Kosong, Lencana, Muat, Status } from "@/komponen/ui";
const Daftar = ({ data, tgl }: { data: any[]; tgl?: boolean }) => <ul className="space-y-2">{data.map((j) => <li key={j.jadwal_id + j.tanggal}><Link href={`/guru/absensi/${j.jadwal_id}/${j.tanggal}`} className="kartu flex flex-wrap items-center justify-between gap-3 hover:border-tua"><span><strong>{j.kelas} · {j.mapel}</strong><span className="block text-redup">{tgl && `${hariTanggal(j.tanggal)}, `}{j.jam_mulai}–{j.jam_selesai}</span></span><span className="flex flex-wrap items-center gap-2">{j.status === "terisi" && <span className="text-redup">{j.tidak_hadir} tidak hadir</span>}{j.terlambat && <Lencana>Diisi terlambat</Lencana>}<Status s={j.status} /></span></Link></li>)}</ul>;
export default function Absensi() {
  const [t, setT] = useState(kiniIso), d = useData(`/absensi?tanggal=${t}`), b = useData("/absensi?belum_diisi=1");
  return <><Judul>Absensi</Judul><Bagian judul={hariTanggal(t)} aksi={<label className="flex items-center gap-2"><span className="font-semibold">Tanggal</span><input type="date" className="isian w-auto" value={t} max={kiniIso()} onChange={(e) => e.target.value && setT(e.target.value)} /></label>}><Muat d={d}>{(d: any) => d.libur ? <Kosong>Libur: {d.libur}</Kosong> : d.data.length ? <Daftar data={d.data} /> : <Kosong>Tidak ada jadwal mengajar di tanggal ini.</Kosong>}</Muat></Bagian>
    <Bagian judul="Belum diisi"><Muat d={b}>{(d: any) => d.data.length ? <><Daftar tgl data={d.data.slice(0, 50)} />{d.data.length > 50 && <p className="mt-3 text-redup">Menampilkan 50 dari {d.data.length} pertemuan.</p>}</> : <Kosong>Semua pertemuan yang sudah lewat sudah diisi.</Kosong>}</Muat></Bagian></>;
}
