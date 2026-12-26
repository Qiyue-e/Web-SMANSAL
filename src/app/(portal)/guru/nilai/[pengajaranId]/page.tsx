"use client";
import { useParams } from "next/navigation";
import { TabelNilai } from "@/komponen/tabel-nilai";
export default function Hal() { return <TabelNilai id={useParams<{ pengajaranId: string }>().pengajaranId} kembali={["/guru/nilai", "Semua kelas"]} />; }
