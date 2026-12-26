"use client";
import { useState } from "react";
import { kirim, useData, useKirim } from "@/komponen/alat";
import { Formulir, Jendela, Judul, Muat, Pesan, Tabel } from "@/komponen/ui";
export default function MasaSimpan() {
  const d = useData("/masa-simpan"), k = useKirim(), [b, setB] = useState<any>(null);
  return <><Judul ket="Data yang sudah melewati masa simpan perlu dihapus. Penghapusan tidak bisa dibatalkan.">Masa simpan data</Judul><Pesan pesan={k.pesan} /><Muat d={d}>{(x: any) => <Tabel judul="Masa simpan" data={x.data} kunci={(y: any) => y.jenis} kosong="" kolom={[{ j: "Data", utama: true, isi: (y: any) => y.nama }, { j: "Disimpan sampai", isi: (y: any) => y.aturan }, { j: "Melewati batas", kanan: true, isi: (y: any) => y.jumlah }, { j: "Tindakan", isi: (y: any) => y.jumlah ? <button type="button" className="tombol-2" onClick={() => { k.bersihkan(); setB(y); }}>Hapus</button> : "-" }]} />}</Muat><Jendela judul={`Hapus ${b?.jumlah} data?`} buka={!!b} tutup={() => setB(null)}><p className="mb-3">{b?.nama}. Data yang dihapus tidak bisa dikembalikan.</p><Formulir medan={[{ n: "konfirmasi", l: "Ketik HAPUS untuk melanjutkan", wajib: true }]} tombol="Hapus permanen" proses={k.proses} galat={k.galat} kirim={async (v) => { if (await k.jalan(async () => { await kirim("POST", "/masa-simpan/hapus", { ...v, jenis: b.jenis }); await d.muat(); }, "Data dihapus.")) setB(null); }} /></Jendela></>;
}
