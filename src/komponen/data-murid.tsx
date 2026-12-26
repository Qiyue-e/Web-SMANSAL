"use client";
import { emailMurid } from "@/fitur/identitas";
import { tanggal, useData } from "./alat";
import { IsiKehadiran } from "./bersama";
import { Bagian, Judul, Muat } from "./ui";
export function DataMurid({ id, kembali }: { id: string; kembali: [string, string] }) {
  const d = useData(`/murid/${id}`), h = useData(`/kehadiran?murid_id=${id}`);
  return <Muat d={d}>{(m: any) => <><Judul kembali={kembali} ket={`NIS ${m.nis} · ${m.keanggotaan.filter((a: any) => !a.selesai).map((a: any) => a.kelas.nama).join(", ") || "Tanpa kelas"}`}>{m.pengguna.nama}</Judul><Bagian judul="Data murid"><dl className="kartu grid gap-x-8 sm:grid-cols-2">{[["NISN", m.nisn], ["Email", emailMurid(m.nis)], ["No. HP", m.no_hp], ["Agama", m.agama], ["Tempat, tanggal lahir", `${m.tempat_lahir ?? "-"}, ${tanggal(m.tanggal_lahir)}`], ["Alamat", m.alamat], ["Orang tua/wali", m.nama_wali], ["Telepon orang tua/wali", m.telepon_wali]].map(([a, b]) => <div key={a} className="py-1.5"><dt className="text-sm text-redup">{a}</dt><dd className="font-semibold">{b || "-"}</dd></div>)}</dl></Bagian><h2 className="mb-3 text-lg">Kehadiran semester ini</h2><Muat d={h}>{(x: any) => <IsiKehadiran d={x} />}</Muat></>}</Muat>;
}
