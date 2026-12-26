"use client";
import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { keluarOtomatis, kirim } from "./alat";

const BATAS = 15 * 60_000, PERINGATAN = 60_000, LAPOR = 60_000, KUNCI = "aktif-terakhir";
const SENTUHAN = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;

/** Keluar otomatis setelah 15 menit tanpa gerakan, ketikan, atau sentuhan (AUTH-06). Semua tab berbagi catatan waktu yang sama.
    Server menerapkan batasnya sendiri, jadi sesi tetap habis walaupun browser ditutup atau laptop tidur. */
export function JagaSesi({ login_id }: { login_id: string }) {
  const [sisa, setSisa] = useState<number | null>(null), lanjut = useRef(() => {}), kotak = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let terakhir = Date.now(), lapor = terakhir, tangani = 0, letak = "", selesai = false, mengirim = false;
    const simpan = (t: number) => { terakhir = t; try { localStorage.setItem(KUNCI, JSON.stringify([login_id, t])); } catch {} };
    const baca = () => {
      try {
        const [id, t] = JSON.parse(localStorage.getItem(KUNCI) ?? "[]") as [string?, number?];
        // Akun lain sudah masuk di tab lain: jangan biarkan data akun lama tetap tampil.
        if (id && id !== login_id) { selesai = true; location.reload(); return Date.now(); }
        return Math.min(Date.now(), Math.max(terakhir, t ?? 0));
      } catch { return terakhir; }
    };
    const keluar = async () => {
      selesai = true;
      keluarOtomatis.berjalan = true;
      await fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", keepalive: true, signal: AbortSignal.timeout(4000) }).catch(() => {});
      location.replace("/login?habis=1");
    };
    const periksa = () => { if (selesai) return; const diam = Date.now() - baca(); if (selesai) return; if (diam >= BATAS) void keluar(); else setSisa(diam >= BATAS - PERINGATAN ? Math.ceil((BATAS - diam) / 1000) : null); };
    const aktif = (e?: Event) => {
      const kini = Date.now();
      // Browser bisa mengirim "gerakan" palsu saat isi halaman bergeser di bawah kursor yang diam.
      if (e?.type === "pointermove") { const { screenX, screenY } = e as PointerEvent, l = `${screenX},${screenY}`, sama = l === letak || !letak; letak = l; if (sama) return; }
      if (kini - tangani < 1000) return;
      tangani = kini;
      periksa(); // Gerakan pertama setelah laptop bangun tidak boleh menghidupkan lagi sesi yang sudah lewat batas.
      if (selesai) return;
      simpan(kini);
      // Sentuhan di dalam kotak peringatan tidak langsung menutupnya, supaya ketukannya tidak jatuh ke tombol di bawahnya.
      if (!e || !kotak.current?.contains(e.target as Node)) setSisa(null);
      if (kini - lapor >= LAPOR && !mengirim) { lapor = kini; mengirim = true; kirim("POST", "/auth/aktif").catch(() => {}).finally(() => { mengirim = false; }); }
    };
    const kembali = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); };
    lanjut.current = () => { tangani = 0; aktif(); };
    simpan(terakhir);
    const jam = setInterval(periksa, 1000);
    for (const s of SENTUHAN) window.addEventListener(s, aktif, { passive: true, capture: true });
    document.addEventListener("visibilitychange", periksa); window.addEventListener("pageshow", kembali);
    return () => { clearInterval(jam); for (const s of SENTUHAN) window.removeEventListener(s, aktif, { capture: true }); document.removeEventListener("visibilitychange", periksa); window.removeEventListener("pageshow", kembali); };
  }, [login_id]);
  if (sisa === null) return null;
  return <div ref={kotak} className="kaca-pekat fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl p-4"><p className="flex items-center gap-3"><Clock aria-hidden className="size-6 shrink-0 text-awas" /><span><strong role="alert" className="block">Anda akan keluar otomatis sebentar lagi.</strong><span aria-hidden>Sisa {sisa} detik. </span>Isian yang belum disimpan akan hilang.</span></p><button type="button" className="tombol" onClick={() => lanjut.current()}>Tetap di sini</button></div>;
}
