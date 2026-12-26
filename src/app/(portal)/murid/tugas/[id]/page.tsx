"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { angka, kirim, unggah, useData, useKirim, waktu, type GalatApi } from "@/komponen/alat";
import { Bagian, Judul, Muat, Pesan, PilihFile, Status } from "@/komponen/ui";
type F = { id: string; nama: string };
export default function SatuTugas() {
  const { id } = useParams<{ id: string }>(), d = useData(`/tugas/${id}`), k = useKirim(), [file, setFile] = useState<F[]>([]), [gagal, setGagal] = useState<{ f: File; pesan: string }[]>([]), [catatan, setCatatan] = useState("");
  useEffect(() => { if (d.data) { setFile(d.data.pengumpulan?.file ?? []); setCatatan(d.data.pengumpulan?.catatan ?? ""); } }, [d.data]);
  // Setiap file diunggah sendiri, jadi yang gagal cukup diulang satu (TGS-03).
  const naik = async (daftar: File[]) => { const g: typeof gagal = []; for (const f of daftar) try { const r = await unggah(f, "pengumpulan"); setFile((l) => [...l, { id: r.file_id, nama: r.nama }]); } catch (e) { g.push({ f, pesan: (e as GalatApi).pesan }); } setGagal(g); };
  return <Muat d={d}>{(t: any) => <><Judul kembali={["/murid/tugas", "Semua tugas"]} ket={`${t.mapel} · batas ${waktu(t.batas_waktu)}`}>{t.judul}</Judul>
    <Bagian judul="Instruksi"><p className="whitespace-pre-line">{t.instruksi}</p>{t.file && <a className="tombol-2 mt-3" href={`/api/file/${t.file.id}`}>Unduh lampiran</a>}</Bagian>
    {t.skor != null && <Bagian judul="Hasil"><div className="kartu"><p className="text-3xl font-bold">{angka(t.skor)}</p>{t.pengumpulan?.umpan_balik && <p className="mt-2 whitespace-pre-line">{t.pengumpulan.umpan_balik}</p>}</div></Bagian>}
    <Bagian judul="Pekerjaan saya">{t.pengumpulan && <p className="mb-3">Dikumpulkan {waktu(t.pengumpulan.dikumpulkan_at)} {t.pengumpulan.terlambat && <Status s="terlambat" />}</p>}
      {file.length > 0 && <ul className="mb-4 divide-y divide-garis rounded-xl border border-garis bg-white">{file.map((f) => <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-2"><a className="tautan min-w-0 truncate" href={`/api/file/${f.id}`} target="_blank">{f.nama}</a>{t.bisa_kumpul && <button type="button" className="tautan min-h-11 px-2" onClick={() => setFile(file.filter((x) => x.id !== f.id))}>Hapus</button>}</li>)}</ul>}
      {gagal.map((g, i) => <div key={i} role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bahaya-pucat px-4 py-3 text-bahaya"><span>{g.f.name}: {g.pesan}</span><button type="button" className="tombol-2" onClick={() => naik([g.f])}>Ulangi file ini</button></div>)}
      {t.bisa_kumpul ? <div className="space-y-4">{file.length < 5 && <PilihFile label="Tambah file" banyak terima=".pdf,.docx,.jpg,.jpeg,.png" ket="PDF, DOCX, JPG, atau PNG. Paling banyak 5 file, masing-masing 10 MB." unggah={(f) => naik(f.slice(0, 5 - file.length))} />}<label className="block"><span className="mb-1 block font-semibold">Catatan untuk guru <span className="font-normal text-redup">(opsional)</span></span><textarea className="isian" rows={3} maxLength={1000} value={catatan} onChange={(e) => setCatatan(e.target.value)} /></label><button type="button" className="tombol" disabled={k.proses || !file.length} onClick={() => k.jalan(async () => { await kirim("PUT", `/tugas/${id}/pengumpulan`, { file_id: file.map((f) => f.id), catatan }); await d.muat(); }, "Tugas terkumpul.")}>{t.pengumpulan ? "Ganti pengumpulan" : "Kumpulkan tugas"}</button></div> : t.skor == null && <p className="text-redup">{t.pengumpulan ? "Pengumpulan sudah ditutup atau tugas sedang dinilai." : "Batas waktu sudah lewat dan guru tidak menerima pengumpulan terlambat."}</p>}<Pesan galat={k.galat} pesan={k.pesan} /></Bagian></>}</Muat>;
}
