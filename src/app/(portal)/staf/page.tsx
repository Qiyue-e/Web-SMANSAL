"use client";
import { useData } from "@/komponen/alat";
import { Angka } from "@/komponen/bersama";
import { Bagian, Judul, Muat } from "@/komponen/ui";
export default function Beranda() { const d = useData("/dashboard"); return <><Judul ket="Yang perlu dikerjakan">Beranda</Judul><Muat d={d}>{(x: any) => <><div className="mb-6 grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4"><Angka n={x.surat} l="Surat menunggu diproses" href="/staf/surat" /><Angka n={x.tanpa_persetujuan} l="Murid tanpa persetujuan orang tua/wali" href="/staf/murid?tanpa_persetujuan=1" /><Angka n={x.draf_berita} l="Draf berita" href="/staf/berita" /><Angka n={x.masa_simpan} l="Data melewati masa simpan" href="/staf/masa-simpan" /></div><Bagian judul="Layanan lain"><ul className="flex flex-wrap gap-2">{x.tautan.map((t: any) => <li key={t.url}><a className="tombol-2" href={t.url} target="_blank" rel="noopener">{t.nama}</a></li>)}</ul></Bagian></>}</Muat></>; }
