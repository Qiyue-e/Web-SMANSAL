import type { Metadata } from "next";
import { TUJUAN } from "@/fitur/auth";
import { jaga } from "@/fitur/jaga";
import { JagaSesi } from "@/komponen/jaga-sesi";
import { FormGanti } from "@/komponen/form-masuk";
export const metadata: Metadata = { title: "Ganti kata sandi" };
export default async function Ganti() { const { p } = await jaga(); return <><h1 className="text-2xl">Ganti kata sandi</h1><p className="mb-6 mt-2">{p.wajib_ganti_sandi ? "Anda masih memakai kata sandi awal. Buat kata sandi baru yang hanya Anda ketahui." : "Setelah diganti, perangkat lain yang sedang masuk akan dikeluarkan."}</p><FormGanti minimal={p.peran === "murid" ? 8 : 10} tujuan={TUJUAN[p.peran]} /><JagaSesi login_id={p.login_id} /></>; }
