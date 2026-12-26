import type { Metadata } from "next";
import { jaga } from "@/fitur/jaga";
import { Portal } from "@/komponen/portal";
export const metadata: Metadata = { title: "Portal", robots: { index: false } };
export default async function Tata({ children }: { children: React.ReactNode }) { const j = await jaga("kepala_sekolah"); return <Portal {...j}>{children}</Portal>; }
