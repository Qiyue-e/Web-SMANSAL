"use client";
import { useState } from "react";
import { tanggalPendek, useData } from "@/komponen/alat";
import { TombolUnduh } from "@/komponen/bersama";
import { PilihSemester, useSemester } from "@/komponen/semester";
import { Judul, Muat, Tabel } from "@/komponen/ui";
export default function Rapor() {
  const { dipilih } = useSemester(), sm = dipilih?.id, kl = useData(dipilih ? `/kelas?tahun_ajaran_id=${dipilih.tahun_ajaran_id}` : null), [p, setP] = useState(""), reg: any[] = (kl.data?.data ?? []).filter((x: any) => x.jenis === "reguler"), id = (reg.find((x) => x.id === p) ?? reg[0])?.id, d = useData(id && sm ? `/kelas/${id}/rapor?semester_id=${sm}` : null);
  return <><Judul ket="Hanya rapor yang sudah disetujui kepala sekolah yang tampil di sini." aksi={d.data?.data.length > 0 && <TombolUnduh kelas="tombol" jalur={`/kelas/${id}/rapor/pdf?semester_id=${sm}`}>Unduh satu kelas</TombolUnduh>}>Cetak rapor</Judul><div className="mb-4 grid max-w-xl gap-3 sm:grid-cols-2"><label><span className="mb-1 block font-semibold">Kelas</span><select className="isian" value={id ?? ""} onChange={(e) => setP(e.target.value)}>{reg.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</select></label><PilihSemester /></div><Muat d={d}>{(x: any) => <Tabel judul="Rapor yang disetujui" data={x.data} kunci={(r: any) => r.id} kosong="Belum ada rapor yang disetujui di kelas ini." kolom={[{ j: "Nama", utama: true, isi: (r: any) => r.nama }, { j: "NIS", isi: (r: any) => r.nis }, { j: "Versi", kanan: true, isi: (r: any) => r.versi }, { j: "Disetujui", isi: (r: any) => tanggalPendek(r.terbit_at) }, { j: "PDF", isi: (r: any) => <TombolUnduh jalur={`/rapor/${r.id}/pdf`}>Unduh</TombolUnduh> }]} />}</Muat></>;
}
