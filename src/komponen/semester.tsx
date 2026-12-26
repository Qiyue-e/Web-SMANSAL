"use client";
import { ArrowRight, CalendarRange, ChevronDown, CircleCheck, Layers } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useMenuTurun } from "./alat";
import { KonteksMenu } from "./menu";
import { Judul, Kosong } from "./ui";

export type Semester = { id: string; kode: string; nama: string; aktif: boolean; tahun_ajaran_id: string };
/** Halaman yang isinya mengikuti pilihan semester. Memilih semester di halaman lain membuka yang pertama. */
const IKUT: Record<string, string[]> = { murid: ["/murid/nilai"], guru: ["/guru/nilai"], staf: ["/staf/rapor"], kepala_sekolah: ["/kepsek"] };
const DAFTAR = "/semester", TERLIHAT = 5;

const Konteks = createContext<{ daftar: Semester[]; dipilih: Semester | null; ganti: (id: string) => void }>({ daftar: [], dipilih: null, ganti: () => {} });
/** Disimpan di cookie sesi supaya halaman berikutnya langsung memakai semester yang sama. */
export function PenyediaSemester({ daftar, pilihan, children }: { daftar: Semester[]; pilihan: string | null; children: React.ReactNode }) {
  const [id, setId] = useState(pilihan), aktif = daftar.find((s) => s.aktif) ?? null;
  // Kerangka halaman yang tersimpan di browser bisa membawa pilihan lama, jadi cookie dibaca lagi saat halaman terpasang.
  useEffect(() => setId(document.cookie.match(/(?:^|; )semester=([^;]+)/)?.[1] ?? null), []);
  const nilai = useMemo(() => ({ daftar, dipilih: daftar.find((s) => s.id === id) ?? aktif, ganti: (baru: string) => { setId(baru); document.cookie = `semester=${baru === aktif?.id ? "" : baru}; Path=/; SameSite=Lax${baru === aktif?.id ? "; Max-Age=0" : ""}`; } }), [daftar, id, aktif]);
  return <Konteks value={nilai}>{children}</Konteks>;
}
export function useSemester() {
  const k = useContext(Konteks);
  return { ...k, /** Tambahan alamat API. Kosong untuk semester yang sedang berjalan. */ q: k.dipilih && !k.dipilih.aktif ? `semester_id=${k.dipilih.id}` : "" };
}
/** Pilihan semester di dalam halaman. Isinya sama dengan menu di bilah atas. */
export function PilihSemester() {
  const { daftar, dipilih, ganti } = useSemester();
  return <label className="block max-w-xs"><span className="mb-1 block font-semibold">Semester</span><select className="isian" value={dipilih?.id ?? ""} onChange={(e) => ganti(e.target.value)}>{daftar.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}</select></label>;
}
export function MenuSemester({ peran }: { peran: string }) {
  const { daftar, dipilih, ganti } = useSemester(), { buka, setBuka, wadah, pembuka } = useMenuTurun(), jalur = usePathname(), rute = useRouter(), ikut = IKUT[peran], di = jalur === DAFTAR || ikut.includes(jalur);
  const berjalan = daftar.find((s) => s.aktif), tampil = di ? dipilih : berjalan, isi = daftar.filter((s, i) => i < TERLIHAT || s.id === tampil?.id);
  if (!daftar.length) return <span className="keping hidden sm:flex"><CalendarRange aria-hidden className="size-4" />Belum ada semester aktif</span>;
  return <div {...wadah} className="relative">
    <button ref={pembuka} type="button" aria-expanded={buka} aria-controls="menu-semester" className="keping flex min-h-11 whitespace-nowrap hover:bg-white" onClick={() => setBuka(!buka)}><CalendarRange aria-hidden className="size-4 shrink-0" /><span className="sr-only">Semester </span><span className="max-sm:sr-only">{tampil?.nama ?? "Pilih semester"}</span><span aria-hidden className="tabular-nums sm:hidden">{tampil?.kode}</span><ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform ${buka ? "rotate-180" : ""}`} /></button>
    <div id="menu-semester" className={`${buka ? "block" : "hidden"} kaca-pekat absolute right-0 top-full mt-2 w-72 rounded-2xl p-2 text-base max-sm:-right-16`}><p className="px-3 pb-1 pt-2 font-semibold">Semester</p>
      <ul className="max-h-[60vh] overflow-y-auto">{isi.map((s) => { const ini = s.id === tampil?.id; return <li key={s.id}><button type="button" aria-current={ini ? "true" : undefined} className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left tabular-nums hover:bg-pucat ${ini ? "font-semibold text-gelap" : "text-redup"}`} onClick={() => { ganti(s.id); setBuka(false); pembuka.current?.focus(); if (!di) rute.push(ikut[0]); }}>{s.kode} - {s.nama}{ini && <CircleCheck aria-hidden className="size-4 shrink-0 text-tua" />}{s.aktif && !ini && <span className="ml-auto text-xs">Berjalan</span>}</button></li>; })}</ul>
      <Link href={DAFTAR} onClick={() => setBuka(false)} className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-pucat font-medium text-tua-2 hover:bg-[#d3eff5]"><Layers aria-hidden className="size-4" />Lihat semua</Link></div>
  </div>;
}
/** Semua semester sebagai kartu. Mengaktifkan hanya mengubah tampilan pengguna ini, bukan semester yang berjalan di sekolah. */
export function DaftarSemester({ peran }: { peran: string }) {
  const { daftar, dipilih, ganti } = useSemester(), menu = useContext(KonteksMenu) ?? [], halaman = IKUT[peran].map((u) => menu.find((m) => m.u === u)).filter((m) => !!m);
  return <><Judul ket={`Semester yang Anda aktifkan dipakai di halaman ${halaman.map((m) => m.n).join(" dan ")} akun Anda.`}>Daftar semester</Judul>
    {daftar.length ? <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{daftar.map((s) => { const ini = s.id === dipilih?.id; return <li key={s.id} className={`kartu flex flex-col items-start !p-5 ${ini ? "!border-2 !border-tua" : ""}`}>
      <h2 className="flex items-center gap-2 text-lg">{ini && <CircleCheck aria-hidden className="size-5 shrink-0 text-tua" />}{s.nama}</h2>
      <p className="mb-4 mt-1 text-redup">Kode semester #{s.kode}{s.aktif && " · sedang berjalan"}</p>
      {ini ? <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2"><span role="status" className="flex min-h-11 items-center gap-2 font-semibold text-tua-2">Aktif<span className="sr-only">: semester {s.nama}</span></span>{halaman[0] && <Link href={halaman[0].u} className="tombol-2">Buka {halaman[0].n.toLowerCase()}<ArrowRight aria-hidden className="size-4" /></Link>}</div>
        : <button type="button" className="tombol mt-auto" onClick={() => ganti(s.id)}><CircleCheck aria-hidden className="size-4" />Aktifkan<span className="sr-only"> semester {s.nama}</span></button>}</li>; })}</ul> : <Kosong>Belum ada semester.</Kosong>}</>;
}
