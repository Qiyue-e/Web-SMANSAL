"use client";
import { useState } from "react";
import { angka, kirim, persen, useData, useKirim } from "@/komponen/alat";
import { TombolUnduh } from "@/komponen/bersama";
import { Judul, Muat, Orang, Pesan, Status, Tabel } from "@/komponen/ui";
import { Wali } from "@/komponen/wali";
function Isi({ kelas }: { kelas: { id: string; nama: string } }) {
  const d = useData(`/kelas/${kelas.id}/rapor`), k = useKirim(), [h, setH] = useState<any>(null);
  return <Muat d={d}>{(x: any) => { const siap = x.data.filter((r: any) => ["draf", "dikembalikan"].includes(r.status) && !r.kekurangan.length); return <><Judul ket={`Semester ${x.semester.jenis} ${x.semester.tahun_ajaran.nama}`} aksi={<>{x.data.some((r: any) => r.versi) && <TombolUnduh jalur={`/kelas/${kelas.id}/rapor/pdf`}>Unduh yang disetujui</TombolUnduh>}<button type="button" className="tombol" disabled={!siap.length || k.proses} onClick={() => k.jalan(async () => { setH(await kirim("POST", `/kelas/${kelas.id}/rapor/ajukan`, { rapor_id: siap.map((r: any) => r.id) })); await d.muat(); })}>Ajukan {siap.length} rapor</button></>}>Rapor kelas {kelas.nama}</Judul>
    {x.pertemuan_belum_diisi > 0 && <p className="mb-4 rounded-lg bg-awas-pucat px-4 py-3 text-awas">Ada {x.pertemuan_belum_diisi} pertemuan di kelas ini yang absensinya belum diisi. Setelah rapor diajukan, absensinya terkunci.</p>}<Pesan galat={k.galat} pesan={h && `${h.terkirim.length} rapor terkirim ke kepala sekolah.${h.ditolak.length ? ` ${h.ditolak.length} tidak terkirim: ${h.ditolak.map((y: any) => `${y.nama} (${y.alasan.join(", ")})`).join("; ")}.` : ""}`} />
    <Tabel judul="Rapor kelas" data={x.data} kunci={(r: any) => r.id} nomor={(r: any) => r.nomor_absen} kosong="Kelas ini belum punya murid." kolom={[{ j: "Murid", utama: true, isi: (r: any) => <Orang nama={r.nama} nis={r.nis} href={`/guru/wali-kelas/rapor/${r.id}`} /> }, { j: "Status", isi: (r: any) => <Status s={r.status} /> }, { j: "Yang kurang", isi: (r: any) => r.status === "dikembalikan" && r.alasan_kembali ? <span className="text-bahaya">{r.alasan_kembali}</span> : r.kekurangan.length ? <ul className="list-disc pl-4 text-sm">{r.kekurangan.map((y: string) => <li key={y}>{y}</li>)}</ul> : ["draf", "dikembalikan"].includes(r.status) ? "Siap diajukan" : "-" }, { j: "Rata-rata", kanan: true, isi: (r: any) => angka(r.rata_rata) }, { j: "Kehadiran", kanan: true, isi: (r: any) => persen(r.persen_hadir) }]} /></>; }}</Muat>;
}
export default function Rapor() { return <Wali>{(k) => <Isi kelas={k} />}</Wali>; }
