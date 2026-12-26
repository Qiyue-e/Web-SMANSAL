"use client";
import { useParams } from "next/navigation";
import { DataMurid } from "@/komponen/data-murid";
export default function Hal() { return <DataMurid id={useParams<{ id: string }>().id} kembali={["/guru/wali-kelas", "Kelas saya"]} />; }
