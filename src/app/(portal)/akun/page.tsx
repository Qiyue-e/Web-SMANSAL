import type { Metadata } from "next";
import { jaga } from "@/fitur/jaga";
import { Akun } from "@/komponen/akun";
import { Portal } from "@/komponen/portal";
export const metadata: Metadata = { title: "Akun saya", robots: { index: false } };
export default async function HalamanAkun() { const j = await jaga(); return <Portal {...j}><Akun /></Portal>; }
