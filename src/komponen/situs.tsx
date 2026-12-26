import Image from "next/image";
import Link from "next/link";
import { pengaturan } from "@/fitur/pengaturan";
import { MenuHp } from "./menu-hp";

export const MENU = [["/profil", "Profil"], ["/berita", "Berita"], ["/pengumuman", "Pengumuman"], ["/galeri", "Galeri"], ["/kontak", "Kontak"]] as const;
export async function KepalaSitus() {
  const s = await pengaturan();
  return (
    <header className="sticky top-0 z-30 border-b border-garis bg-white">
      <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Langsung ke isi</a>
      <div className="wadah flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 font-bold">
          <Image src={s.logo_file_id ? `/api/publik/file/${s.logo_file_id}` : "/logo.webp"} alt="" width={40} height={42} className="h-10 w-auto" />
          <span className="leading-tight">{s.nama}<span className="block text-xs font-medium text-redup">Kab. Serang, Banten</span></span>
        </Link>
        <nav aria-label="Menu utama" className="hidden items-center gap-1 lg:flex">
          {MENU.map(([u, n]) => <Link key={u} href={u} className="rounded-lg px-3 py-2 font-medium hover:bg-pucat">{n}</Link>)}
          <Link href="/login" className="tombol ml-2">Masuk portal</Link>
        </nav>
        <MenuHp menu={[...MENU.map(([u, n]) => ({ u, n })), { u: "/login", n: "Masuk portal" }]} />
      </div>
    </header>
  );
}
export async function KakiSitus() {
  const s = await pengaturan();
  return (
    <footer className="bg-gelap text-white">
      <div className="wadah grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div><p className="text-lg font-bold">{s.nama}</p><p className="mt-2 max-w-md text-[#d5e6ea]">{s.alamat}</p><p className="mt-2"><a className="underline underline-offset-4" href={`mailto:${s.email}`}>{s.email}</a></p></div>
        <nav aria-label="Halaman"><p className="font-semibold">Halaman</p><ul className="mt-2 space-y-1">{[...MENU, ["/privasi", "Kebijakan privasi"] as const].map(([u, n]) => <li key={u}><Link className="inline-block py-1 text-[#d5e6ea] hover:text-white hover:underline" href={u}>{n}</Link></li>)}</ul></nav>
        <nav aria-label="Layanan"><p className="font-semibold">Layanan</p><ul className="mt-2 space-y-1">{s.tautan_layanan.filter((t) => t.untuk === "publik").map((t) => <li key={t.url}><a className="inline-block py-1 text-[#d5e6ea] hover:text-white hover:underline" href={t.url}>{t.nama}</a></li>)}<li><Link className="inline-block py-1 text-[#d5e6ea] hover:text-white hover:underline" href="/login">Portal murid dan pegawai</Link></li></ul></nav>
      </div>
      <p className="wadah border-t border-white/20 py-5 text-sm text-[#d5e6ea]">© {new Date().getFullYear()} {s.nama}. NPSN {s.npsn}.</p>
    </footer>
  );
}
export const JudulHalaman = ({ judul, ket }: { judul: string; ket?: string }) => <div className="border-b border-garis bg-pucat"><div className="wadah py-10 sm:py-14"><h1 className="text-3xl sm:text-4xl">{judul}</h1>{ket && <p className="mt-3 max-w-2xl text-lg text-redup">{ket}</p>}</div></div>;
/** Teks biasa dari editor staf: paragraf dan daftar bertanda "- ". Tidak pernah dianggap HTML. */
export function Teks({ isi }: { isi: string }) {
  return <div className="space-y-4">{isi.split(/\n{2,}/).filter((b) => b.trim()).map((b, i) => { const l = b.split("\n").filter((x) => x.trim()); return l.length && l.every((x) => /^[-•*]\s/.test(x.trim())) ? <ul key={i} className="list-disc space-y-1 pl-6">{l.map((x, j) => <li key={j}><Sisip t={x.trim().replace(/^[-•*]\s+/, "")} /></li>)}</ul> : <p key={i} className="whitespace-pre-line break-words"><Sisip t={b} /></p>; })}</div>;
}
const Sisip = ({ t }: { t: string }) => <>{t.split(/(https?:\/\/[^\s<>"')]+)/g).map((x, i) => (i % 2 ? <a key={i} className="tautan break-all" href={x} rel="nofollow noopener">{x}</a> : x))}</>;
export function Halaman({ dasar, kini, total, per }: { dasar: string; kini: number; total: number; per: number }) {
  const n = Math.ceil(total / per);
  return n > 1 ? <nav aria-label="Halaman daftar" className="mt-10 flex flex-wrap items-center justify-center gap-3">{kini > 1 && <Link className="tombol-2" href={`${dasar}?halaman=${kini - 1}`}>Sebelumnya</Link>}<span>Halaman {kini} dari {n}</span>{kini < n && <Link className="tombol-2" href={`${dasar}?halaman=${kini + 1}`}>Berikutnya</Link>}</nav> : null;
}
