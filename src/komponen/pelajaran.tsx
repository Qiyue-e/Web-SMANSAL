"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { tanggalPendek, useData, usePantau } from "./alat";
import { HARI } from "./jadwal";
import { Jurnal } from "./jurnal";
import { Peserta, Rekap } from "./rekap-jurnal";
import { Rps } from "./rps";
import { Judul, Kosong, Muat, Tab } from "./ui";

export const DaftarMateri = ({ data }: { data: any[] }) => data.length ? <ul className="space-y-2">{data.map((m) => <li key={m.id} className="kartu flex flex-wrap items-center justify-between gap-3"><div><strong>{m.judul}</strong><p className="text-redup">{m.deskripsi ?? tanggalPendek(m.dibuat_at)}</p></div>{m.file ? <a className="tombol-2" href={`/api/file/${m.file.id}`}>Unduh file</a> : <a className="tombol-2" href={m.tautan} target="_blank" rel="noopener">Buka tautan</a>}</li>)}</ul> : <Kosong>Belum ada materi dari guru.</Kosong>;

/** Detail satu pelajaran untuk murid dan guru pengampu. Guru mengisi, murid melihat dan memvalidasi pertemuan. */
export function Pelajaran({ guru }: { guru?: boolean }) {
  const { id } = useParams<{ id: string }>(), d = useData(`/pelajaran/${id}`);
  usePantau(d.muat, 10);
  return <Muat d={d}>{(x: any) => <><Judul kembali={[guru ? "/guru/jadwal" : "/murid/jadwal", "Semua jadwal"]} aksi={guru && <Link href={`/guru/nilai/${id}`} className="tombol">Buka tabel nilai</Link>}>{x.mapel}</Judul>
    <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2"><Rincian isi={[["Mata pelajaran", x.mapel], ["Kelas", x.kelas]]} /><Rincian isi={[["Guru", x.guru], ["Waktu dan ruang", x.jadwal.length ? <ul key="j">{x.jadwal.map((j: any) => <li key={j.id}>{HARI[j.hari]}, {j.jam_mulai}–{j.jam_selesai} · {j.ruang}</li>)}</ul> : "-"], ["Pertemuan terhitung", `${x.terhitung} kali${guru && x.belum_divalidasi ? `, ${x.belum_divalidasi} belum divalidasi murid` : ""}`]]} /></div>
    <Tab label={`Isi pelajaran ${x.mapel}`} tab={[{ n: "RPS & bahan ajar", isi: () => <><section className="mb-8"><h2 className="text-lg">Bahan Ajar</h2><Bahan id={id} /></section><Rps id={id} guru={guru} /></> }, { n: "Peserta", isi: () => <Peserta id={id} guru={guru} /> }, { n: "Jurnal pertemuan", isi: () => <Jurnal id={id} guru={guru} berubah={d.muat} /> }, { n: "Rekap jurnal", isi: () => <Rekap id={id} guru={guru} /> }]} /></>}</Muat>;
}
const Rincian = ({ isi }: { isi: [string, React.ReactNode][] }) => <dl className="bagian space-y-3 border-t-2 !border-t-tua">{isi.map(([a, b]) => <div key={a}><dt className="font-semibold">{a}</dt><dd className="text-redup">{b}</dd></div>)}</dl>;
function Bahan({ id }: { id: string }) { return <Muat d={useData(`/materi?pengajaran_id=${id}`)}>{(x: any) => x.data.length ? <div className="mt-3"><DaftarMateri data={x.data} /></div> : <p className="sr-only">Belum ada bahan ajar.</p>}</Muat>; }
