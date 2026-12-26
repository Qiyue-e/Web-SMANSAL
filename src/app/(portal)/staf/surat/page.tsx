"use client";
import Link from "next/link";
import { useState } from "react";
import { tanggalPendek, useData } from "@/komponen/alat";
import { Halamankan, Judul, Lencana, Muat, Status, Tabel } from "@/komponen/ui";
export default function Surat() {
  const [s, setS] = useState("diajukan,dikembalikan"), [h, setH] = useState(1), d = useData(`/surat?status=${s}&halaman=${h}`);
  return <><Judul>Surat keterangan aktif</Judul><label className="mb-4 block max-w-xs"><span className="mb-1 block font-semibold">Tampilkan</span><select className="isian" value={s} onChange={(e) => { setS(e.target.value); setH(1); }}><option value="diajukan,dikembalikan">Perlu diproses</option><option value="menunggu_persetujuan">Menunggu kepala sekolah</option><option value="terbit">Sudah terbit</option><option value="ditolak,dibatalkan">Ditolak atau dibatalkan</option></select></label><Muat d={d}>{(x: any) => <><Tabel judul="Pengajuan surat" data={x.data} kunci={(y: any) => y.id} mulai={(h - 1) * 25 + 1} kosong="Tidak ada pengajuan di bagian ini." kolom={[{ j: "Murid", utama: true, isi: (y: any) => <Link className="tautan" href={`/staf/surat/${y.id}`}>{y.murid.pengguna.nama}</Link> }, { j: "Keperluan", isi: (y: any) => y.keperluan }, { j: "Diajukan", isi: (y: any) => tanggalPendek(y.dibuat_at) }, { j: "Status", isi: (y: any) => <span className="flex flex-wrap gap-1"><Status s={y.status} />{y.lewat_waktu && <Lencana nada="bahaya">Lewat waktu</Lencana>}</span> }]} /><Halamankan total={x.total} h={h} ganti={setH} /></>}</Muat></>;
}
