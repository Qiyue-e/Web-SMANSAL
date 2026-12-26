"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
export function MenuHp({ menu }: { menu: { u: string; n: string }[] }) {
  const [buka, setBuka] = useState(false), jalur = usePathname();
  useEffect(() => setBuka(false), [jalur]);
  return (
    <div className="lg:hidden" onKeyDown={(e) => e.key === "Escape" && setBuka(false)}>
      <button type="button" className="tombol-2" aria-expanded={buka} aria-controls="menu-hp" onClick={() => setBuka(!buka)}>{buka ? "Tutup" : "Menu"}</button>
      {buka && <nav id="menu-hp" aria-label="Menu utama" className="absolute inset-x-0 top-16 border-b border-garis bg-white px-4 py-3 shadow-lg">{menu.map((m) => <Link key={m.u} href={m.u} className="block rounded-lg px-3 py-3 font-medium hover:bg-pucat">{m.n}</Link>)}</nav>}
    </div>
  );
}
