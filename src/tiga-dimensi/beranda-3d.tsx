"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Kendali } from "./adegan";
import kontrak from "./kontrak.json";

const Adegan = dynamic(() => import("./adegan"), { ssr: false });
export type Area = { kode: string; nama: string; deskripsi: string; foto: string | null };
const KUNCI = "beranda-ringan", TUJUH_HARI = 7 * 86400_000;
type Mode = "awal" | "penuh" | "ringan";

/** Syarat mode ringan yang sudah diketahui sebelum mengunduh apa pun (A3D-05). */
function perluRingan() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || n.connection?.saveData || (n.deviceMemory ?? 8) <= 2) return true;
  try { const s = Number(localStorage.getItem(KUNCI)); if (s && Date.now() - s < TUJUH_HARI) return true; } catch { /* penyimpanan diblokir */ }
  try { const g = document.createElement("canvas").getContext("webgl2"); if (!g) return true; g.getExtension("WEBGL_lose_context")?.loseContext(); } catch { return true; }
  return false;
}
class Pengaman extends Component<{ gagal: () => void; children: ReactNode }, { rusak: boolean }> { state = { rusak: false }; static getDerivedStateFromError() { return { rusak: true }; } componentDidCatch() { this.props.gagal(); } render() { return this.state.rusak ? null : this.props.children; } }

export function Beranda3D({ area, children }: { area: Area[]; children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("awal"), [siap, setSiap] = useState(false), [pembuka, setPembuka] = useState(false), [tampak, setTampak] = useState(true), [t, setT] = useState<{ kode: string; x: number; y: number } | null>(null), [buka, setBuka] = useState<string | null>(null), wadah = useRef<HTMLDivElement>(null), dibuka = useRef<HTMLDivElement>(null), tombol = useRef<HTMLButtonElement>(null);
  const ringan = useCallback((ingat: boolean) => { setMode("ringan"); setSiap(false); setT(null); setBuka(null); if (ingat) try { localStorage.setItem(KUNCI, String(Date.now())); } catch { /* abaikan */ } }, []);

  useEffect(() => {
    if (perluRingan()) { setMode("ringan"); return; }
    let sudah = false; try { sudah = !!sessionStorage.getItem("pembuka"); sessionStorage.setItem("pembuka", "1"); } catch { /* abaikan */ }
    setPembuka(!sudah);
    const mulai = () => setMode("penuh"), tunda = () => ("requestIdleCallback" in window ? requestIdleCallback(mulai, { timeout: 2500 }) : setTimeout(mulai, 600));
    if (document.readyState === "complete") tunda(); else addEventListener("load", tunda, { once: true });
    return () => removeEventListener("load", tunda);
  }, []);
  useEffect(() => { if (mode !== "penuh" || siap) return; const w = setTimeout(() => ringan(false), 15_000); return () => clearTimeout(w); }, [mode, siap, ringan]);
  useEffect(() => { if (!wadah.current) return; const o = new IntersectionObserver(([e]) => setTampak(e.isIntersecting)); o.observe(wadah.current); return () => o.disconnect(); }, []);
  useEffect(() => { setBuka(null); }, [t?.kode]);
  useEffect(() => { if (buka) dibuka.current?.focus(); }, [buka]);

  const gulir = useCallback(() => { const w = wadah.current; if (!w) return 0; const r = w.getBoundingClientRect(), j = r.height - innerHeight; return j <= 0 ? 0 : Math.min(1, Math.max(0, -r.top / j)); }, []);
  const k = useMemo<Kendali>(() => ({ gulir, pembuka, hitung: (fps) => { if (process.env.NODE_ENV !== "production") console.warn("Beranda 3D pindah ke mode ringan, fps:", fps); ringan(fps >= 0); }, siap: () => setSiap(true), selesaiPembuka: () => setPembuka(false), titik: setT }), [gulir, pembuka, ringan]);
  const ke = (p: number) => { const w = wadah.current!; scrollTo({ top: w.offsetTop + p * (w.offsetHeight - innerHeight), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const kini = area.find((a) => a.kode === t?.kode), isi = area.find((a) => a.kode === buka), penuh = mode !== "ringan";

  return (
    <>
      <section ref={wadah} aria-label="Berkeliling SMAN 1 Cikeusal" className={penuh ? "relative h-[500vh]" : "relative"}>
        <div className={`${penuh ? "sticky top-16 h-[calc(100svh-4rem)]" : "relative h-[min(calc(100svh-4rem),46rem)]"} overflow-hidden bg-[#cfeaf5]`}>
          <picture><source media="(max-aspect-ratio: 1/1)" srcSet="/3d/gedung-potret.webp" /><img src="/3d/gedung-lanskap.webp" alt="Ilustrasi gedung SMAN 1 Cikeusal dilihat dari Jalan Raya Cilayang: gerbang biru putih, halaman depan, dan lapangan olahraga di tengah sekolah." width={1920} height={1080} fetchPriority="high" className="absolute inset-0 size-full object-cover" /></picture>
          {mode === "penuh" && <div className={`absolute inset-0 transition-opacity duration-500 ${siap ? "opacity-100" : "opacity-0"}`}><Pengaman gagal={() => ringan(false)}><Adegan k={k} jalan={tampak} /></Pengaman></div>}
          <div className={`pointer-events-none absolute inset-x-0 bottom-0 transition-opacity duration-500 ${kini ? "opacity-0" : "opacity-100"}`} inert={!!kini}><div className="wadah pb-8 sm:pb-12"><div className="pointer-events-auto max-w-xl rounded-2xl bg-white p-5 sm:p-7">{children}</div></div></div>
          {kini && t && siap && <>
            {!isi && <button ref={tombol} type="button" onClick={() => setBuka(kini.kode)} style={{ left: `${Math.min(88, Math.max(12, t.x))}%`, top: `${Math.min(70, Math.max(14, t.y))}%` }} className="absolute flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full border-2 border-white bg-tua px-4 font-semibold text-white hover:bg-tua-2">{kini.nama}<span className="font-normal">Lihat</span></button>}
            {isi && <div ref={dibuka} role="dialog" aria-label={isi.nama} tabIndex={-1} onKeyDown={(e) => { if (e.key === "Escape") { setBuka(null); requestAnimationFrame(() => tombol.current?.focus()); } }} className="absolute inset-x-4 bottom-20 max-h-[70%] overflow-y-auto rounded-2xl bg-white p-5 outline-none sm:left-auto sm:right-8 sm:w-96">{isi.foto && <Image src={isi.foto} alt={`Foto ${isi.nama}`} width={640} height={400} className="mb-4 aspect-[16/10] w-full rounded-lg object-cover" />}<h2 className="text-xl">{isi.nama}</h2><p className="mt-2">{isi.deskripsi}</p><button type="button" className="tombol-2 mt-4" onClick={() => { setBuka(null); requestAnimationFrame(() => tombol.current?.focus()); }}>Tutup</button></div>}</>}
          {mode === "penuh" && siap && <div className="absolute right-4 top-4 flex flex-wrap justify-end gap-2">{pembuka && <button type="button" className="tombol-2" onClick={() => ke(0.02)}>Lewati</button>}<button type="button" className="tombol-2" onClick={() => ringan(true)}>Matikan animasi</button></div>}
          {mode === "penuh" && siap && !pembuka && <nav aria-label="Pilih area sekolah" className="absolute inset-x-0 bottom-0 grid grid-cols-4 gap-1 bg-white/95 px-1 py-2 sm:flex sm:justify-center transition-opacity" style={kini ? undefined : { opacity: 0, pointerEvents: "none" }} inert={!kini}>{kontrak.area.map((a) => { const x = area.find((y) => y.kode === a.kode); return x && <button key={a.kode} type="button" aria-current={kini?.kode === a.kode || undefined} onClick={() => ke(a.diam)} className={`min-h-11 rounded-lg px-1 text-xs font-semibold sm:px-4 sm:text-base ${kini?.kode === a.kode ? "bg-tua text-white" : "hover:bg-pucat"}`}>{x.nama.replace(/ olahraga$/, "")}</button>; })}</nav>}
        </div>
      </section>
      <section aria-labelledby="keliling" className={penuh ? "sr-only" : "wadah py-14"}><h2 id="keliling" className="text-2xl sm:text-3xl">Area sekolah</h2><ul className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">{area.map((a) => <li key={a.kode} className="border-t-4 border-muda pt-4">{a.foto && !penuh && <Image src={a.foto} alt={`Foto ${a.nama}`} width={480} height={300} className="mb-3 aspect-[16/10] w-full rounded-lg object-cover" />}<h3 className="text-lg">{a.nama}</h3><p className="mt-1 text-redup">{a.deskripsi}</p></li>)}</ul>
        {mode === "ringan" && <button type="button" className="tombol-2 mt-8" onClick={() => { try { localStorage.removeItem(KUNCI); } catch { /* abaikan */ } setMode("penuh"); scrollTo({ top: 0 }); }}>Tampilkan animasi 3D</button>}</section>
    </>
  );
}
