"use client";
import Link from "next/link";
import { useState } from "react";
import { kirim, useData, useKirim } from "@/komponen/alat";
import { TombolUnduh, useTunda } from "@/komponen/bersama";
import { MEDAN_PEGAWAI } from "@/komponen/medan-orang";
import { Formulir, Halamankan, Jendela, Judul, KartuAkun, Lencana, Muat, NAMA_PERAN, Tabel } from "@/komponen/ui";
export default function Pegawai() {
  const [cari, setCari] = useState(""), [h, setH] = useState(1), c = useTunda(cari), d = useData(`/pegawai?halaman=${h}&cari=${encodeURIComponent(c)}`), k = useKirim(), [b, setB] = useState(false), [kartu, setKartu] = useState<any>(null);
  return <><Judul aksi={<><TombolUnduh jalur="/ekspor/pegawai">Ekspor Excel</TombolUnduh><button type="button" className="tombol" onClick={() => { k.bersihkan(); setKartu(null); setB(true); }}>Tambah pegawai</button></>}>Pegawai</Judul><div className="papan mb-6"><label className="block max-w-sm"><span className="mb-1 block font-semibold">Cari nama, NIP, atau email</span><input type="search" className="isian" value={cari} onChange={(e) => { setCari(e.target.value); setH(1); }} /></label></div>
    <Muat d={d}>{(x: any) => <><Tabel judul="Daftar pegawai" data={x.data} kunci={(p: any) => p.id} mulai={(h - 1) * 25 + 1} kosong="Tidak ada pegawai yang cocok." kolom={[{ j: "Nama", utama: true, isi: (p: any) => <Link className="tautan" href={`/staf/pegawai/${p.id}`}>{p.nama}</Link> }, { j: "Peran", isi: (p: any) => NAMA_PERAN[p.peran] }, { j: "Email", isi: (p: any) => p.email }, { j: "NIP", isi: (p: any) => p.nip ?? "-" }, { j: "Akun", isi: (p: any) => <Lencana nada={p.aktif ? "baik" : "netral"}>{p.aktif ? "Aktif" : "Nonaktif"}</Lencana> }]} /><Halamankan total={x.total} h={h} ganti={setH} /></>}</Muat>
    <Jendela judul={kartu ? "Kartu akun" : "Tambah pegawai"} buka={b} tutup={() => setB(false)}>{kartu ? <KartuAkun k={kartu} /> : <Formulir medan={[{ n: "peran", l: "Peran", t: "pilih", wajib: true, pilihan: [["guru", "Guru"], ["staf", "Staf tata usaha"]] }, ...MEDAN_PEGAWAI]} tombol="Tambah pegawai" proses={k.proses} galat={k.galat} kirim={(v) => k.jalan(async () => { setKartu((await kirim("POST", "/pegawai", v)).kartu); await d.muat(); })} />}</Jendela></>;
}
