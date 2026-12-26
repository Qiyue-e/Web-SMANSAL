"use client";
import { useParams } from "next/navigation";
import { kirim, tanggal, useData, useKirim } from "@/komponen/alat";
import { TombolUnduh } from "@/komponen/bersama";
import { Formulir, Judul, Muat, Pesan, Status, TombolPasti } from "@/komponen/ui";
export default function SatuSurat() {
  const { id } = useParams<{ id: string }>(), d = useData(`/surat/${id}`), k = useKirim();
  return <Muat d={d}>{(s: any) => { const buka = ["diajukan", "dikembalikan"].includes(s.status); return <><Judul kembali={["/staf/surat", "Semua pengajuan"]} ket={<Status s={s.status} />}>{s.murid.pengguna.nama}</Judul><Pesan pesan={k.pesan} /><dl className="kartu mb-6 grid gap-x-8 sm:grid-cols-2">{[["NIS", s.murid.nis], ["Kelas", s.kelas], ["Status murid", s.murid.status], ["Diajukan", tanggal(s.dibuat_at)], ...(s.nomor ? [["Nomor surat", s.nomor]] : []), ...(s.alasan ? [["Alasan", s.alasan]] : [])].map(([a, b]) => <div key={a} className="py-1.5"><dt className="text-sm text-redup">{a}</dt><dd className="font-semibold">{b ?? "-"}</dd></div>)}</dl>
    {buka ? <div className="kartu max-w-xl"><Formulir medan={[{ n: "keperluan", l: "Keperluan", t: "area", baris: 2, wajib: true, maks: 200, ket: "Perbaiki kalimatnya kalau perlu. Teks ini dicetak di surat." }]} awal={{ keperluan: s.keperluan }} tombol="Teruskan ke kepala sekolah" proses={k.proses} galat={k.galat} kirim={(v) => k.jalan(async () => { await kirim("POST", `/surat/${id}/teruskan`, v); await d.muat(); }, "Pengajuan diteruskan ke kepala sekolah.")} /><div className="mt-3"><TombolPasti label="Tolak" judul="Tolak pengajuan ini?" alasan="Alasan, dibaca oleh murid" tombol="Tolak pengajuan" jalan={async (alasan) => { await kirim("POST", `/surat/${id}/tolak`, { alasan }); await d.muat(); }} /></div></div> : <p>Keperluan: {s.keperluan}</p>}{s.status === "terbit" && <div className="mt-4"><TombolUnduh kelas="tombol" jalur={`/surat/${id}/pdf`}>Unduh PDF</TombolUnduh></div>}</>; }}</Muat>;
}
