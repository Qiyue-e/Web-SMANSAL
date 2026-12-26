import type { Metadata } from "next";
import { jaga } from "@/fitur/jaga";
import { Portal } from "@/komponen/portal";
import { DaftarSemester } from "@/komponen/semester";
export const metadata: Metadata = { title: "Daftar semester", robots: { index: false } };
export default async function HalamanSemester() { const j = await jaga(); return <Portal {...j}><DaftarSemester peran={j.p.peran} /></Portal>; }
