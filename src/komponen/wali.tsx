"use client";
import type { ReactNode } from "react";
import { useData } from "./alat";
import { Kosong, Muat } from "./ui";
/** Halaman khusus wali kelas. Guru lain melihat penjelasan, dan server tetap menolak permintaannya. */
export function Wali({ children }: { children: (k: { id: string; nama: string; tingkat: number }) => ReactNode }) { const d = useData("/auth/saya"); return <Muat d={d}>{(x: any) => x.kelas_wali ? <>{children(x.kelas_wali)}</> : <Kosong>Halaman ini hanya untuk wali kelas.</Kosong>}</Muat>; }
