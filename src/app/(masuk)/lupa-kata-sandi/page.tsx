import type { Metadata } from "next";
import Link from "next/link";
import { FormLupa } from "@/komponen/form-masuk";
export const metadata: Metadata = { title: "Lupa kata sandi" };
export default function Lupa() { return <><h1 className="text-2xl">Lupa kata sandi</h1><div className="my-5 rounded-lg bg-pucat p-4"><h2 className="text-base">Murid</h2><p className="mt-1">Datang ke ruang tata usaha dengan membawa kartu pelajar. Staf akan memberi kata sandi baru.</p></div><h2 className="mb-3 text-base">Guru, staf, dan kepala sekolah</h2><FormLupa /><p className="mt-6"><Link href="/login" className="tautan">Kembali ke halaman masuk</Link></p></>; }
