"use client";
import { useState } from "react";
import { tanggal, useData } from "@/komponen/alat";
import { IsiRapor, TombolUnduh } from "@/komponen/bersama";
import { Judul, Kosong, Muat } from "@/komponen/ui";
function Isi({ id }: { id: string }) { const d = useData(`/rapor/${id}`); return <div className="mt-4"><Muat d={d}>{(d: any) => <IsiRapor r={d.isi} />}</Muat></div>; }
export default function Rapor() {
  const d = useData("/rapor-saya"), [b, setB] = useState<string | null>(null);
  return <><Judul>Rapor</Judul><Muat d={d}>{(d: any) => d.data.length ? <ul className="space-y-4">{d.data.map((r: any) => <li key={r.id} className="kartu"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg">{r.tahun_ajaran} semester {r.semester}</h2><p className="text-redup">Kelas {r.kelas} · {r.versi > 1 ? `Diperbarui pada ${tanggal(r.terbit_at)}` : `Terbit ${tanggal(r.terbit_at)}`}</p></div><div className="flex flex-wrap gap-2"><button type="button" className="tombol-2" aria-expanded={b === r.id} onClick={() => setB(b === r.id ? null : r.id)}>{b === r.id ? "Tutup" : "Lihat"}</button><TombolUnduh kelas="tombol" jalur={`/rapor/${r.id}/pdf`}>Unduh PDF</TombolUnduh></div></div>{b === r.id && <Isi id={r.id} />}</li>)}</ul> : <Kosong>Rapor belum terbit. Rapor tampil di sini setelah disetujui kepala sekolah.</Kosong>}</Muat></>;
}
