import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TUJUAN } from "@/fitur/auth";
import { penggunaSekarang } from "@/fitur/jaga";
import { FormLogin } from "@/komponen/form-masuk";
export const metadata: Metadata = { title: "Masuk portal" };
export default async function Login({ searchParams }: { searchParams: Promise<{ lanjut?: string; habis?: string }> }) {
  const p = await penggunaSekarang(), { lanjut: l, habis } = await searchParams;
  // Setelah keluar otomatis, form tetap tampil walaupun permintaan logout gagal terkirim. Sesinya habis sendiri di server.
  if (p && !habis) redirect(p.wajib_ganti_sandi ? "/ganti-kata-sandi" : TUJUAN[p.peran]);
  return <><h1 className="mb-6 text-2xl">Masuk portal</h1>{habis && <p role="status" className="mb-5 rounded-xl bg-awas-pucat px-4 py-3 text-awas">Sesi Anda telah habis.</p>}<FormLogin lanjut={l && /^\/(?![/\\])/.test(l) ? l : null} /><p className="mt-6"><Link href="/lupa-kata-sandi" className="tautan">Lupa kata sandi</Link></p></>;
}
