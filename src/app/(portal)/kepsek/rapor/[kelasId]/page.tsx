"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { angka, kirim, persen, useData, useKirim } from "@/komponen/alat";
import { IsiRapor, TombolUnduh } from "@/komponen/bersama";
import { Jendela, Judul, Muat, Orang, Pesan, Status, Tabel, TombolPasti } from "@/komponen/ui";
function Isi({ id }: { id: string }) { const d = useData(`/rapor/${id}`); return <Muat d={d}>{(x: any) => <IsiRapor r={x.isi} />}</Muat>; }
export default function Kelas() {
  const { kelasId } = useParams<{ kelasId: string }>(), d = useData(`/kelas/${kelasId}/rapor`), k = useKirim(), [b, setB] = useState<any>(null);
  const setujui = async (r: any[]) => { await kirim("POST", `/kelas/${kelasId}/rapor/setujui`, { rapor_id: r.map((x) => x.id) }); await d.muat(); };
  return <Muat d={d}>{(x: any) => { const t = x.data.filter((r: any) => r.status === "diajukan"); return <><Judul kembali={["/kepsek/rapor", "Semua kelas"]} ket={`Semester ${x.semester.jenis} ${x.semester.tahun_ajaran.nama}`} aksi={<>{x.data.some((r: any) => r.versi) && <TombolUnduh jalur={`/kelas/${kelasId}/rapor/pdf`}>Unduh PDF kelas</TombolUnduh>}{t.length > 0 && <TombolPasti kelas="tombol" label={`Setujui ${t.length} rapor`} judul={`Setujui ${t.length} rapor kelas ${x.kelas}?`} ket="Setelah disetujui, nilai terkunci dan murid bisa mengunduh rapornya." tombol={`Setujui ${t.length} rapor`} jalan={() => setujui(t)} />}</>}>Rapor kelas {x.kelas}</Judul><Pesan galat={k.galat} pesan={k.pesan} />
    <Tabel judul="Rapor kelas" data={x.data} kunci={(r: any) => r.id} nomor={(r: any) => r.nomor_absen} kosong="Kelas ini belum punya murid." kolom={[{ j: "Murid", utama: true, isi: (r: any) => <Orang nama={r.nama} nis={r.nis} tekan={() => setB(r)} /> }, { j: "Status", isi: (r: any) => <Status s={r.status} /> }, { j: "Rata-rata", kanan: true, isi: (r: any) => angka(r.rata_rata) }, { j: "Di bawah tuntas", kanan: true, isi: (r: any) => `${r.di_bawah_tuntas} mapel` }, { j: "Kehadiran", kanan: true, isi: (r: any) => persen(r.persen_hadir) }, { j: "Tindakan", isi: (r: any) => r.status === "diajukan" ? <TombolPasti label="Kembalikan" judul={`Kembalikan rapor ${r.nama}?`} alasan="Apa yang perlu diperbaiki?" tombol="Kembalikan ke wali kelas" jalan={async (alasan) => { await kirim("POST", `/rapor/${r.id}/kembalikan`, { alasan }); await d.muat(); }} /> : "-" }]} />
    <Jendela lebar="max-w-4xl" judul={b?.nama ?? ""} buka={!!b} tutup={() => setB(null)}>{b && <Isi id={b.id} />}</Jendela></>; }}</Muat>;
}
