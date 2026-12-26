import type { Metadata } from "next";
import Link from "next/link";
import { FormLupa } from "@/komponen/form-masuk";
export const metadata: Metadata = { title: "Lupa kata sandi" };
export default function Lupa() { return <><h1 className="text-2xl">Lupa kata sandi</h1>{/* Murid tidak punya kotak masuk email sekolah, jadi kata sandinya hanya bisa diganti di tata usaha. */}<p className="my-5 rounded-lg bg-pucat p-4">Punya kartu pelajar? Bawa ke ruang tata usaha untuk mendapat kata sandi baru.</p><FormLupa /><p className="mt-6"><Link href="/login" className="tautan">Kembali ke halaman masuk</Link></p></>; }
