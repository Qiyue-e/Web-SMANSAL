"use client";
import Link from "next/link";
import { useState } from "react";
import { kirim, useKirim } from "./alat";
import { Formulir, Pesan } from "./ui";
const sama = (a: string, b: string) => { if (a !== b) throw { kode: "BEDA", pesan: "Kedua kata sandi tidak sama.", rincian: [{ kolom: "ulang", pesan: "Kedua kata sandi tidak sama." }], status: 422 }; };
export function FormLogin({ lanjut }: { lanjut: string | null }) {
  const k = useKirim();
  return <Formulir medan={[{ n: "login_id", l: "Email", wajib: true, auto: "username" }, { n: "kata_sandi", l: "Kata sandi", t: "password", wajib: true, auto: "current-password" }]} tombol="Masuk" proses={k.proses} galat={k.galat} kirim={(v) => k.jalan(async () => { const r = await kirim("POST", "/auth/login", v); document.cookie = "semester=; Path=/; Max-Age=0"; /* pilihan semester milik pengguna sebelumnya */ location.assign(r.wajib_ganti_sandi ? "/ganti-kata-sandi" : lanjut?.startsWith(r.tujuan) || lanjut === "/akun" || lanjut === "/semester" ? lanjut : r.tujuan); })} />;
}
export function FormLupa() { const k = useKirim(); return <><Pesan pesan={k.pesan} /><Formulir medan={[{ n: "email", l: "Email", t: "email", wajib: true, auto: "email" }]} tombol="Kirim tautan" proses={k.proses} galat={k.galat} kirim={(v) => k.jalan(() => kirim("POST", "/auth/lupa-sandi", v), "Kalau email terdaftar, tautan sudah dikirim. Tautan berlaku 30 menit.")} /></>; }
export function FormReset({ token }: { token: string }) {
  const k = useKirim(), [ok, setOk] = useState(false);
  if (ok) return <><Pesan pesan="Kata sandi baru sudah disimpan." /><Link href="/login" className="tombol">Masuk</Link></>;
  return <><Formulir medan={[{ n: "sandi_baru", l: "Kata sandi baru", t: "password", wajib: true, auto: "new-password", ket: "Minimal 10 karakter." }, { n: "ulang", l: "Ulangi kata sandi baru", t: "password", wajib: true, auto: "new-password" }]} tombol="Simpan kata sandi" proses={k.proses} galat={k.galat} kirim={async (v) => { if (await k.jalan(async () => { sama(v.sandi_baru, v.ulang); await kirim("POST", "/auth/reset-sandi", { token, sandi_baru: v.sandi_baru }); })) setOk(true); }} />{k.galat?.kode === "TAUTAN_KEDALUWARSA" && <Link href="/lupa-kata-sandi" className="tautan">Minta tautan baru</Link>}</>;
}
export function FormGanti({ minimal, tujuan }: { minimal: number; tujuan: string }) {
  const k = useKirim();
  return <Formulir medan={[{ n: "sandi_lama", l: "Kata sandi sekarang", t: "password", wajib: true, auto: "current-password" }, { n: "sandi_baru", l: "Kata sandi baru", t: "password", wajib: true, auto: "new-password", ket: `Minimal ${minimal} karakter. Jangan memakai NIS, email, atau tanggal lahir.` }, { n: "ulang", l: "Ulangi kata sandi baru", t: "password", wajib: true, auto: "new-password" }]} tombol="Simpan kata sandi" proses={k.proses} galat={k.galat} kirim={(v) => k.jalan(async () => { sama(v.sandi_baru, v.ulang); await kirim("POST", "/auth/ganti-sandi", { sandi_lama: v.sandi_lama, sandi_baru: v.sandi_baru }); location.assign(tujuan); })} />;
}
