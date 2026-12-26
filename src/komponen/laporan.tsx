"use client";
import { useState } from "react";
import { kiniIso, useData } from "./alat";
import { TombolUnduh } from "./bersama";
import { Judul } from "./ui";
export function Laporan({ kepsek }: { kepsek?: boolean }) {
  const k = useData("/kelas"), [kelas, setKelas] = useState(""), [bulan, setBulan] = useState(kiniIso().slice(0, 7)), reg = k.data?.data.filter((x: any) => x.jenis === "reguler") ?? [], id = kelas || reg[0]?.id;
  return <><Judul>Laporan</Judul>{kepsek && <><label className="mb-6 block max-w-xs"><span className="mb-1 block font-semibold">Kelas</span><select className="isian" value={id ?? ""} onChange={(e) => setKelas(e.target.value)}>{reg.map((x: any) => <option key={x.id} value={x.id}>{x.nama}</option>)}</select></label><section className="kartu mb-4"><h2 className="text-lg">Rekap kehadiran per bulan</h2><label className="my-3 block max-w-xs"><span className="mb-1 block font-semibold">Bulan</span><input type="month" className="isian" value={bulan} max={kiniIso().slice(0, 7)} onChange={(e) => e.target.value && setBulan(e.target.value)} /></label>{id && <TombolUnduh kelas="tombol" jalur={`/laporan/kehadiran?kelas_id=${id}&bulan=${bulan}`}>Unduh PDF</TombolUnduh>}</section><section className="kartu mb-4"><h2 className="mb-3 text-lg">Rekap nilai semester ini</h2>{id && <TombolUnduh kelas="tombol" jalur={`/laporan/nilai?kelas_id=${id}`}>Unduh PDF</TombolUnduh>}</section></>}<section className="kartu"><h2 className="mb-3 text-lg">Jumlah warga sekolah</h2><TombolUnduh kelas="tombol" jalur="/laporan/warga-sekolah">Unduh PDF</TombolUnduh></section></>;
}
