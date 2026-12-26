"use client";
import Link from "next/link";
import { tanggalPendek, useData } from "./alat";
import { PindaiQr, QrGuru } from "./qr-absensi";
import { Kosong, Lencana, Muat, Orang, Persen, Status, Tabel } from "./ui";


export function Peserta({ id, guru }: { id: string; guru?: boolean }) {
  const d = useData(`/pelajaran/${id}/rekap`);
  return <>{guru ? <QrGuru id={id} berubah={d.muat} /> : <PindaiQr id={id} />}<Muat d={d}>{(x: any) => <Tabel judul="Peserta" data={x.murid} kunci={(m: any) => `${m.nomor_absen}${m.nama}`} nomor={(m: any) => m.nomor_absen} kosong="Kelas ini belum punya murid." kolom={[{ j: "Nama", utama: true, isi: (m: any) => m.nama }, { j: "Jumlah pertemuan", tengah: true, isi: (m: any) => m.total }, { j: "Hadir", tengah: true, isi: (m: any) => m.hadir }, { j: "Tidak hadir", tengah: true, isi: (m: any) => m.total - m.hadir }]} />}</Muat></>;
}
/** Murid di baris, pertemuan di kolom. Kolom nama tetap terlihat saat digeser. */
export function Rekap({ id, guru }: { id: string; guru?: boolean }) {
  return <Muat d={useData(`/pelajaran/${id}/rekap`)}>{(x: any) => !x.pertemuan.length ? <Kosong>Belum ada pertemuan yang diabsen.</Kosong> : <><p className="mb-3 text-redup">{guru && "Tekan tanggal untuk membuka absensinya. "}Geser ke samping untuk melihat pertemuan lain.</p><div className="tabel" tabIndex={0} role="region" aria-label="Rekap jurnal pertemuan"><table className="w-full border-collapse text-left"><caption className="sr-only">Rekap kehadiran per pertemuan</caption>
    <thead className="text-sm"><tr><th scope="col" className="w-14 px-4 py-3">No</th><th scope="col" className="left-0 z-10 min-w-44 bg-[#eff7f9] px-4 py-3 sm:sticky">Nama</th><th scope="col" className="px-4 py-3 text-right">Jumlah kehadiran</th><th scope="col" className="px-4 py-3 text-right">Persentase</th>{x.pertemuan.map((p: any) => <th key={p.id} scope="col" className="px-4 py-3 text-center"><span className="block whitespace-nowrap">{guru ? <Link className="tautan" href={`/guru/absensi/${p.jadwal_id}/${p.tanggal}`}>{tanggalPendek(p.tanggal)}</Link> : tanggalPendek(p.tanggal)}</span></th>)}</tr></thead>
    <tbody className="divide-y divide-garis">{x.murid.map((m: any) => <tr key={`${m.nomor_absen}${m.nama}`}><td className="px-4 py-3 text-redup tabular-nums">{m.nomor_absen}</td><th scope="row" className="left-0 z-10 bg-white px-4 py-3 font-semibold sm:sticky">{guru ? <Orang nama={m.nama} nis={m.nis} /> : m.nama}</th><td className="px-4 py-3 text-right font-semibold tabular-nums">{m.hadir}</td><td className="px-4 py-3 text-right"><Persen n={m.persen} /></td>{x.pertemuan.map((p: any) => <td key={p.id} className="px-4 py-3 text-center">{m.status[p.id] ? <Status s={m.status[p.id]} sebutan={m.status[p.id] === "alpa" ? "Tidak hadir" : undefined} /> : <Lencana>Tidak dicatat</Lencana>}</td>)}</tr>)}</tbody></table></div></>}</Muat>;
}
