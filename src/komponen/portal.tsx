"use client";
import { ChevronDown, KeyRound, LogOut, Menu as IkonMenu, ShieldUser, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { kirim, useMenuTurun, type GalatApi } from "./alat";
import { JagaSesi } from "./jaga-sesi";
import { inisial, KonteksMenu, MENU, menuAktif, menuWali, type Kelompok } from "./menu";
import { MenuSemester, PenyediaSemester, type Semester } from "./semester";
import { Formulir, Jendela, NAMA_PERAN } from "./ui";

const LEBAR = "(min-width: 64rem)", SIMPAN = "menu-dilipat";
type Orang = { nama: string; peran: string; login_id: string };
export function Portal({ p, wali, semester, children }: { p: Orang; wali: { nama: string } | null; semester: { daftar: Semester[]; pilihan: string | null }; children: React.ReactNode }) {
  const jalur = usePathname(), [buka, setBuka] = useState(false), [lebar, setLebar] = useState(true), [lipat, setLipat] = useState(false), pembuka = useRef<HTMLButtonElement>(null), laci = useRef<HTMLElement>(null), daftar = useRef<HTMLElement>(null);
  const kelompok: Kelompok[] = useMemo(() => [...MENU[p.peran], ...(wali ? [menuWali(wali.nama)] : [])], [p.peran, wali]), semua = useMemo(() => kelompok.flatMap((k) => k.isi), [kelompok]), aktif = menuAktif(semua, jalur)?.u;
  useEffect(() => setBuka(false), [jalur]);
  useEffect(() => { const q = matchMedia(LEBAR), f = () => { setLebar(q.matches); setBuka(false); }; f(); q.addEventListener("change", f); try { setLipat(localStorage.getItem(SIMPAN) === "1"); } catch {} return () => q.removeEventListener("change", f); }, []);
  useEffect(() => { if (buka) laci.current?.querySelector<HTMLElement>("button")?.focus(); }, [buka]);
  // Menu yang sedang dibuka selalu terlihat, juga di daftar panjang milik staf.
  useEffect(() => { const n = daftar.current, a = n?.querySelector<HTMLElement>("[aria-current]"); if (n && a) { const x = a.getBoundingClientRect(), y = n.getBoundingClientRect(); if (x.top < y.top + 24 || x.bottom > y.bottom - 48) n.scrollTop += x.top - y.top - y.height / 2; } }, [aktif, buka]);
  const tutup = () => { setBuka(false); setTimeout(() => pembuka.current?.focus()); };
  const tekan = () => { if (!lebar) return setBuka(true); setLipat(!lipat); try { localStorage.setItem(SIMPAN, lipat ? "0" : "1"); } catch {} };
  return (
    <KonteksMenu value={semua}><PenyediaSemester {...semester}><div className="portal min-h-dvh lg:flex">
      <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Langsung ke isi</a>
      {buka && <div className="fixed inset-0 z-40 bg-gelap/50 lg:hidden" onClick={tutup} />}
      <aside ref={laci} id="menu-portal" onKeyDown={(e) => e.key === "Escape" && buka && tutup()} className={`menu-kaca ${buka ? "fixed inset-y-0 left-0 z-50 flex w-72" : "hidden"} flex-col lg:sticky lg:top-0 lg:z-20 lg:h-dvh lg:w-66 lg:shrink-0 ${lipat ? "lg:hidden" : "lg:flex"}`}>
        <div className="flex h-16 shrink-0 lg:mt-3 items-center justify-between gap-2 px-5"><Link href={semua[0].u} className="flex items-center gap-3 font-bold leading-tight"><span className="grid size-11 place-items-center rounded-full bg-white/90 shadow-lg"><Image src="/logo.webp" alt="" width={34} height={36} className="h-8 w-auto" /></span><span>SMAN 1 Cikeusal<span className="block text-xs font-medium text-white/85">Portal sekolah</span></span></Link><button type="button" className="ikon-tekan hover:!bg-white/15 lg:hidden" aria-label="Tutup menu" onClick={tutup}><X aria-hidden /></button></div>
        <nav ref={daftar} aria-label="Menu portal" className="gulir-menu min-h-0 flex-1 overflow-y-auto pb-8 pl-4 pt-7 max-lg:pr-4">{kelompok.map((k, n) => <div key={k.judul ?? n} className="mb-3">{k.judul && <p className="mb-2 mt-5 px-3 text-xs font-semibold text-white/85">{k.judul}</p>}<ul className="space-y-1.5">{k.isi.map(({ u, n, i: Ikon }) => <li key={u}><Link href={u} aria-current={u === aktif ? "page" : undefined} className={`butir ${u === aktif ? "butir-aktif" : ""}`}><Ikon aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />{n}</Link></li>)}</ul></div>)}</nav>
        <Link href="/akun" className="kartu-akun"><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-white font-bold text-tua-2">{inisial(p.nama)}</span><span className="min-w-0"><span className="block truncate font-semibold">{p.nama}</span><span className="block truncate text-xs text-white/85">{p.login_id}</span></span></Link>
      </aside>
      <div className={`panel-kaca flex min-w-0 flex-1 flex-col ${lipat ? "lg:ml-3" : ""}`} inert={buka}>
        <header className="bilah-kaca sticky top-0 z-30 flex h-16 items-center justify-between gap-3 px-3 sm:px-6">
          <button ref={pembuka} type="button" className="ikon-tekan" aria-label="Menu" aria-expanded={lebar ? !lipat : buka} aria-controls="menu-portal" onClick={tekan}><IkonMenu aria-hidden /></button>
          <div className="flex min-w-0 items-center gap-2 text-sm"><MenuSemester peran={p.peran} /><span className="keping hidden md:flex"><ShieldUser aria-hidden className="size-4" />{wali ? `Guru, wali kelas ${wali.nama}` : NAMA_PERAN[p.peran]}</span><MenuAkun p={p} /></div>
        </header>
        <main id="isi" className="mx-auto w-full max-w-[100rem] flex-1 px-4 py-6 sm:px-6">{children}</main>
        <footer className="px-4 py-5 text-center text-sm text-redup">{new Date().getFullYear()} © SMAN 1 Cikeusal</footer>
      </div>
      <SesiHabis login_id={p.login_id} /><JagaSesi login_id={p.login_id} />
    </div></PenyediaSemester></KonteksMenu>
  );
}
function MenuAkun({ p }: { p: Orang }) {
  const { buka, setBuka, wadah, pembuka } = useMenuTurun(), baris = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-medium hover:bg-pucat";
  return <div {...wadah} className="relative min-w-0">
    <button ref={pembuka} type="button" aria-expanded={buka} aria-controls="menu-akun" className="flex min-h-11 max-w-full items-center gap-2 rounded-full pl-1 pr-3 hover:bg-white/70" onClick={() => setBuka(!buka)}><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-tua text-sm font-bold text-white">{inisial(p.nama)}</span><span className="max-w-44 truncate font-semibold max-sm:sr-only">{p.nama}</span><ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform ${buka ? "rotate-180" : ""}`} /></button>
    <div id="menu-akun" className={`${buka ? "block" : "hidden"} absolute right-0 top-full mt-2 w-64 rounded-2xl p-2 text-base kaca-pekat`}><p className="px-3 pt-1 font-semibold">{p.nama}</p><p className="mb-2 truncate border-b border-garis px-3 pb-2 text-sm text-redup">{NAMA_PERAN[p.peran]} · {p.login_id}</p>
      <Link href="/akun" className={baris}><UserRound aria-hidden className="size-5 text-tua" />Akun saya</Link><Link href="/ganti-kata-sandi" className={baris}><KeyRound aria-hidden className="size-5 text-tua" />Ganti kata sandi</Link>
      <button type="button" className={baris} onClick={async () => { await kirim("POST", "/auth/logout").catch(() => {}); location.replace("/login"); }}><LogOut aria-hidden className="size-5 text-tua" />Keluar</button></div>
  </div>;
}
/** Sesi habis saat mengisi formulir: login lagi tanpa kehilangan isian (PRD 5.1). */
function SesiHabis({ login_id }: { login_id: string }) {
  const [buka, setBuka] = useState(false), [g, setG] = useState<GalatApi | null>(null), [proses, setProses] = useState(false), antre = useRef<((b: boolean) => void)[]>([]);
  useEffect(() => { const f = (e: Event) => { e.preventDefault(); antre.current.push((e as CustomEvent).detail); setBuka(true); }; window.addEventListener("sesi-habis", f); return () => window.removeEventListener("sesi-habis", f); }, []);
  const selesai = (b: boolean) => { antre.current.splice(0).forEach((f) => f(b)); setBuka(false); };
  return <Jendela judul="Sesi Anda berakhir" buka={buka} tutup={() => selesai(false)}><p className="mb-4">Masukkan kata sandi untuk melanjutkan. Isian di halaman ini tidak hilang.</p><Formulir medan={[{ n: "kata_sandi", l: `Kata sandi untuk ${login_id}`, t: "password", wajib: true, auto: "current-password" }]} tombol="Lanjutkan" proses={proses} galat={g} kirim={async (v) => { setProses(true); setG(null); try { await kirim("POST", "/auth/login", { login_id, kata_sandi: v.kata_sandi }); selesai(true); } catch (e) { setG(e as GalatApi); } finally { setProses(false); } }} /></Jendela>;
}
