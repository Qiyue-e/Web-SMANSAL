"use client";
import { BookOpenText, CircleCheck, TriangleAlert, Users } from "lucide-react";
import { useRef, useState } from "react";
import { hariSingkat, hariTanggal, kirim, tanggalPendek, useData, usePantau, type GalatApi } from "./alat";
import { Info, Kosong, Lencana, Muat, Pesan, TombolPasti } from "./ui";

const S = [["hadir", "Hadir", "border-baik-cerah"], ["izin", "Izin", "border-tua"], ["sakit", "Sakit", "border-awas"], ["alpa", "Tanpa alasan", "border-bahaya-cerah"]] as const;
const KOLOM = "grid gap-x-4 gap-y-2 px-1 xl:grid-cols-[2.5rem_minmax(0,1fr)_23.5rem_15.5rem] xl:items-center xl:px-4";
/** Bulatan pilihan. Yang terpilih bertepi tebal berwarna, seperti tombol radio biasa. Kalau hanya bisa dilihat, warnanya dipudarkan. */
const Bulat = ({ pilih, warna, pudar }: { pilih: boolean; warna: string; pudar?: boolean }) => <span aria-hidden className={`size-5 shrink-0 rounded-full ${pudar ? "bg-[#eceff0]" : "bg-white"} ${pilih ? `border-[6px] ${warna} ${pudar ? "opacity-65" : ""}` : `border-2 ${pudar ? "border-[#c5ced1]" : "border-[#7f9aa2]"}`}`} />;
const alamat = (p: any) => `${p.jadwal_id}/${p.tanggal}`;

/** Guru mengabsen dengan menekan status, murid melihatnya beberapa detik kemudian lalu memvalidasi pertemuannya. */
export function Jurnal({ id, guru, berubah }: { id: string; guru?: boolean; berubah: () => unknown }) {
  const d = useData<{ data: any[] }>(`/pelajaran/${id}/jurnal`), [pilih, setPilih] = useState<string | null>(null);
  usePantau(d.muat, 15);
  return <Muat d={d}>{({ data }) => {
    if (!data.length) return <Kosong>Belum ada pertemuan di semester ini.</Kosong>;
    const kini = data.find((p) => alamat(p) === pilih) ?? data[0], belum = data.filter((p) => p.status === "terisi" && !p.divalidasi);
    return <>{guru && belum.length > 0 && <div role="status" className="mb-6 rounded-xl bg-awas-pucat px-4 py-3 text-awas"><p className="flex items-center gap-2 font-semibold"><TriangleAlert aria-hidden className="size-5 shrink-0" />{belum.length} pertemuan belum divalidasi murid</p><p className="mt-1">Pertemuan ini belum terhitung. Ingatkan murid di kelas. Absensi pertemuan lain tetap bisa diisi.</p>
      <ul className="mt-3 flex flex-wrap gap-2">{belum.slice(0, 12).map((p) => <li key={alamat(p)}><button type="button" className="tombol-2 !min-h-9 !px-3 text-sm" aria-pressed={p === kini} onClick={() => setPilih(alamat(p))}>{hariSingkat(p.tanggal)}</button></li>)}</ul></div>}
      <label className="mx-auto mb-6 block max-w-2xl"><span className="mb-1 block text-center font-semibold">Pilih pertemuan</span><select className="isian" value={alamat(kini)} onChange={(e) => setPilih(e.target.value)}>{data.map((p) => <option key={alamat(p)} value={alamat(p)}>{hariTanggal(p.tanggal)}, {p.jam_mulai}–{p.jam_selesai}, {p.ruang}{guru && ` (${p.status === "tidak_terlaksana" ? "tidak terlaksana" : p.status === "belum" ? "belum selesai diabsen" : p.divalidasi ? "sudah divalidasi" : "belum divalidasi"})`}</option>)}</select></label>
      <Pertemuan key={alamat(kini)} id={id} kunci={alamat(kini)} guru={guru} berubah={() => { void d.muat(); void berubah(); }} /></>;
  }}</Muat>;
}
function Pertemuan({ id, kunci, guru, berubah }: { id: string; kunci: string; guru?: boolean; berubah: () => void }) {
  const d = useData(`/jurnal/${kunci}`), [tunda, setTunda] = useState<Record<string, string>>({}), [galat, setGalat] = useState<GalatApi | null>(null), antre = useRef<Promise<unknown>>(Promise.resolve());
  usePantau(d.muat, guru ? 6 : 3);
  // Klik langsung terlihat di layar guru, lalu dikirim berurutan. Kalau gagal, pilihannya kembali seperti semula.
  const antrekan = (murid: { murid_id: string; status?: string; keterangan?: string }[]) => { setGalat(null); return (antre.current = antre.current.then(async () => { try { await kirim("PATCH", `/jurnal/${kunci}`, { murid }); await d.muat(); berubah(); } catch (e) { setGalat(e as GalatApi); } })); };
  const absen = (murid: { murid_id: string; status: string }[]) => {
    if (!murid.length) return;
    setTunda((l) => ({ ...l, ...Object.fromEntries(murid.map((m) => [m.murid_id, m.status])) }));
    void antrekan(murid).then(() => setTunda((l) => Object.fromEntries(Object.entries(l).filter(([i, s]) => !murid.some((m) => m.murid_id === i && m.status === s)))));
  };
  return <Muat d={d}>{(x: any) => { const bisa = guru && !x.alasan, belum = x.murid.filter((m: any) => !m.status && !tunda[m.murid_id] && !m.terkunci), hadir = x.murid.filter((m: any) => (tunda[m.murid_id] ?? m.status) === "hadir").length; return <>
    {guru && (x.alasan ? <Info>{x.alasan}</Info> : <Info judul="Tersimpan otomatis">Tekan status di samping nama murid. Pilihan dan keterangan langsung tersimpan, dan terlihat oleh semua murid di kelas ini.</Info>)}
    {!guru && !x.terlaksana && <Info>Pertemuan ini ditandai tidak terlaksana oleh guru.</Info>}
    <section aria-labelledby="judul-jurnal"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 id="judul-jurnal" className="flex items-center gap-2 text-lg"><Users aria-hidden className="size-5 text-tua" />Peserta, {hariTanggal(x.tanggal)}</h2>{bisa && belum.length > 0 && <button type="button" className="tombol-2" onClick={() => absen(belum.map((m: any) => ({ murid_id: m.murid_id, status: m.surat ?? "hadir" })))}>Tandai {belum.length} yang belum sebagai hadir</button>}</div>
      <Pesan galat={galat} /><div aria-hidden className={`${KOLOM} hidden rounded-md bg-[#eff7f9] py-3 text-sm font-semibold xl:grid`}><span>No</span><span>Nama</span><span>Status kehadiran</span><span className="text-center">Keterangan</span></div>
      <ul className="divide-y divide-garis">{x.murid.map((m: any) => { const s = tunda[m.murid_id] ?? m.status, i = `j${m.nomor_absen}-${kunci.slice(0, 8)}`; return <li key={`${m.nomor_absen}${m.nama}`} className={`${KOLOM} py-3`}><span className="text-redup tabular-nums max-xl:hidden">{m.nomor_absen}</span>
        <div><p id={i} className="font-semibold">{m.nama}</p>{(m.surat || m.terkunci) && <p className="mt-1.5 flex flex-wrap gap-1.5">{m.surat && <Lencana nada="info">Ada surat {m.surat}</Lencana>}{m.terkunci && <Lencana>Terkunci, rapor sudah diajukan</Lencana>}</p>}</div>
        {bisa && !m.terkunci ? <div role="radiogroup" aria-labelledby={i} className="grid grid-cols-2 gap-x-4 whitespace-nowrap sm:flex sm:flex-wrap sm:gap-x-5 xl:flex-nowrap xl:justify-between xl:gap-x-3">{S.map(([v, n, w]) => <label key={v} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-muda ${s === v ? "font-semibold" : "text-redup"}`}><input type="radio" className="sr-only" name={i} checked={s === v} onChange={() => absen([{ murid_id: m.murid_id, status: v }])} /><Bulat pilih={s === v} warna={w} />{n}</label>)}</div>
          : <div><span className="sr-only">{S.find(([v]) => v === s)?.[1] ?? "Belum diabsen"}</span><div aria-hidden className="grid grid-cols-2 gap-x-4 whitespace-nowrap sm:flex sm:flex-wrap sm:gap-x-5 xl:flex-nowrap xl:justify-between xl:gap-x-3">{S.map(([v, n, w]) => <span key={v} className={`flex min-h-9 cursor-default items-center gap-2 text-[#626f74] ${s === v ? "font-semibold" : ""}`}><Bulat pilih={s === v} warna={w} pudar />{n}</span>)}</div></div>}
        {bisa && !m.terkunci ? <Keterangan nama={m.nama} awal={m.keterangan} mati={!s} simpan={(keterangan) => antrekan([{ murid_id: m.murid_id, keterangan }])} /> : <p className={`text-redup [overflow-wrap:anywhere] xl:text-center ${m.keterangan ? "" : "max-xl:hidden"}`}><span className="xl:hidden">Keterangan: </span>{m.keterangan || "-"}</p>}</li>; })}</ul>
      <p className="mt-3 text-redup" role="status">{hadir} hadir dari {x.murid.length} murid{x.lengkap ? "" : ", absensi belum selesai"}</p></section>
    <section className="mt-8" aria-labelledby="judul-topik"><h2 id="judul-topik" className="mb-3 flex items-center gap-2 text-lg"><BookOpenText aria-hidden className="size-5 text-tua" />Topik pertemuan</h2>{bisa ? <Topik id={id} kunci={kunci} awal={x} muat={d.muat} /> : !guru && x.terlaksana && !x.divalidasi ? <Validasi id={id} kunci={kunci} awal={x} selesai={async () => { await d.muat(); berubah(); }} /> : <dl className="kartu space-y-3"><div><dt className="font-semibold">Topik</dt><dd className="whitespace-pre-line text-redup">{x.topik || "Belum diisi."}</dd></div><div><dt className="font-semibold">RPS materi</dt><dd className="text-redup">{x.rps_materi?.materi ?? "Belum dipilih."}</dd></div></dl>}
      {x.divalidasi ? <p role="status" className="mt-4 flex items-center gap-2 font-semibold text-baik"><CircleCheck aria-hidden className="size-5" />Sudah divalidasi</p> : guru && x.terlaksana && <p className="mt-4 text-redup">Belum divalidasi murid.</p>}</section></>; }}</Muat>;
}
const IsianTopik = ({ topik, setTopik, materi, setMateri, rps, guru }: { topik: string; setTopik: (v: string) => void; materi: string; setMateri: (v: string) => void; rps: any[] | undefined; guru?: boolean }) => <>
  <div><label htmlFor="topik" className="mb-1 block font-semibold">Topik yang dibahas</label><textarea id="topik" className="isian" rows={3} maxLength={1000} value={topik} onChange={(e) => setTopik(e.target.value)} /></div>
  <div><label htmlFor="rps-materi" className="mb-1 block font-semibold">RPS materi</label><select id="rps-materi" className="isian" value={materi} onChange={(e) => setMateri(e.target.value)}><option value="">Pilih salah satu</option>{(rps ?? []).map((m: any, i: number) => <option key={m.id} value={m.id}>{i + 1}. {m.materi}</option>)}</select>{rps && !rps.length && <p className="mt-1 text-sm text-redup">{guru ? "Isi RPS materi dulu di tab RPS & bahan ajar. Tanpa itu murid tidak bisa memvalidasi." : "Guru belum mengisi RPS materi, jadi belum bisa divalidasi. Ingatkan gurunya."}</p>}</div></>;
/** Isian guru tidak tertimpa saat data dimuat ulang berkala. */
function Topik({ id, kunci, awal, muat }: { id: string; kunci: string; awal: any; muat: () => Promise<void> }) {
  const r = useData(`/pelajaran/${id}/rps`), [t, setTopik] = useState<string | null>(null), [m, setMateri] = useState<string | null>(null), [proses, setProses] = useState(false), [galat, setGalat] = useState<GalatApi | null>(null), semula = awal.rps_materi?.id ?? "", topik = t ?? awal.topik, materi = m ?? semula, sama = topik.trim() === awal.topik && materi === semula;
  return <form className="kartu space-y-4" onSubmit={async (e) => { e.preventDefault(); setProses(true); setGalat(null); try { await kirim("PATCH", `/jurnal/${kunci}`, { topik, rps_materi_id: materi || null }); await muat(); setTopik(null); setMateri(null); } catch (x) { setGalat(x as GalatApi); } finally { setProses(false); } }}>
    <p className="text-redup">Murid mengisinya saat memvalidasi. Anda bisa mengisi lebih dulu atau memperbaikinya.</p><IsianTopik topik={topik} setTopik={setTopik} materi={materi} setMateri={setMateri} rps={r.data?.materi} guru />
    <Pesan galat={galat} /><div className="flex flex-wrap items-center gap-3"><button className="tombol" disabled={proses || sama}>{proses ? "Menyimpan" : "Simpan topik"}</button>{sama && awal.topik && <span role="status" className="text-redup">Tersimpan</span>}</div></form>;
}
/** Topik dan RPS materi wajib diisi sebelum bisa divalidasi. Kalau guru sudah mengisinya, isinya muncul lebih dulu. */
function Validasi({ id, kunci, awal, selesai }: { id: string; kunci: string; awal: any; selesai: () => Promise<void> }) {
  const r = useData(`/pelajaran/${id}/rps`), [t, setTopik] = useState<string | null>(null), [m, setMateri] = useState<string | null>(null), rps = r.data?.materi as any[] | undefined, topik = t ?? awal.topik, materi = m ?? awal.rps_materi?.id ?? "", kurang = !awal.lengkap ? "Belum bisa divalidasi, karena guru belum selesai mengabsen." : !topik.trim() ? "Isi topik yang dibahas dulu." : !rps ? "Memuat RPS materi." : !rps.length ? "" : !materi ? "Pilih RPS materi dulu." : null;
  return <div className="kartu space-y-4"><IsianTopik topik={topik} setTopik={setTopik} materi={materi} setMateri={setMateri} rps={rps} />
    {kurang && <p className="text-redup">{kurang}</p>}
    <TombolPasti kelas="tombol" label="Validasi" disabled={kurang !== null} judul="Validasi sekarang?" ket={<><p>Topik: <strong className="whitespace-pre-line">{topik}</strong></p>{materi && <p className="mt-1">RPS materi: <strong>{rps?.find((x) => x.id === materi)?.materi}</strong></p>}<p className="mt-3">Anda menyatakan pertemuan {tanggalPendek(awal.tanggal)} memang berlangsung. Setelah ini topiknya hanya bisa diperbaiki guru.</p></>} tombol="Validasi" jalan={async () => { try { await kirim("POST", `/jurnal/${kunci}/validasi`, { topik, rps_materi_id: materi || null }); } finally { await selesai(); } }} /></div>;
}
/** Tersimpan saat guru pindah dari kotaknya atau menekan Enter. Ketikan yang belum tersimpan tidak tertimpa pemuatan berkala. */
function Keterangan({ nama, awal, mati, simpan }: { nama: string; awal: string; mati: boolean; simpan: (v: string) => Promise<unknown> }) {
  const [v, setV] = useState<string | null>(null);
  return <input className="isian xl:text-center" aria-label={`Keterangan ${nama}`} placeholder={mati ? "Pilih status dulu" : "Keterangan"} maxLength={200} disabled={mati} value={v ?? awal} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={async () => { if (v === null) return; if (v.trim() !== awal) await simpan(v); setV(null); }} />;
}
