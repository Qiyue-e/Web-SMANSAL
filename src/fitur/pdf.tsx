import { Document, Page, renderToBuffer, StyleSheet, Text, View, Image } from "@react-pdf/renderer";
import type { ReactElement, ReactNode } from "react";
import { tanggalPanjang } from "./inti/waktu";

export const TIPE_PDF = "application/pdf";
const c = StyleSheet.create({
  hal: { padding: 40, fontSize: 9.5, fontFamily: "Helvetica", color: "#16323A", lineHeight: 1.35 },
  kop: { borderBottomWidth: 1.5, borderBottomColor: "#0B7285", paddingBottom: 8, marginBottom: 12, textAlign: "center" },
  nama: { fontSize: 14, fontFamily: "Helvetica-Bold", lineHeight: 1.2, marginBottom: 4 },
  judul: { fontSize: 12, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 10 },
  sub: { fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 4 },
  baris: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#9DB4BA" },
  kepala: { flexDirection: "row", backgroundColor: "#E6F7FA", borderBottomWidth: 1, borderBottomColor: "#0B7285", fontFamily: "Helvetica-Bold" },
  sel: { padding: 4 },
});
export type Kop = { nama: string; npsn: string; alamat: string; email: string };
const KopSurat = ({ s }: { s: Kop }) => (
  <View style={c.kop}><Text style={c.nama}>{s.nama}</Text><Text>NPSN {s.npsn} · {s.alamat}</Text><Text>{s.email}</Text></View>
);
export function TabelPdf({ kolom, data }: { kolom: { j: string; l: number; r?: boolean }[]; data: (string | number)[][] }) {
  return (
    <View>
      <View style={c.kepala} fixed>{kolom.map((k, i) => <Text key={i} style={[c.sel, { width: `${k.l}%`, textAlign: k.r ? "right" : "left" }]}>{k.j}</Text>)}</View>
      {data.map((b, i) => <View key={i} style={c.baris} wrap={false}>{b.map((v, j) => <Text key={j} style={[c.sel, { width: `${kolom[j].l}%`, textAlign: kolom[j].r ? "right" : "left" }]}>{String(v)}</Text>)}</View>)}
    </View>
  );
}
export const cetak = (isi: ReactNode, judul: string) => renderToBuffer((<Document title={judul} language="id">{isi}</Document>) as ReactElement<any>);

export type Kartu = { nama: string; login_id: string; sandi: string; kelas?: string };
export const pdfKartu = (s: Kop, daftar: Kartu[]) => {
  const grup = [...Map.groupBy(daftar, (k) => k.kelas ?? "Pegawai")];
  return cetak(grup.map(([kelas, isi]) => (
    <Page key={kelas} size="A4" style={c.hal}>
      <Text style={c.judul} fixed>Kartu akun {kelas} · {s.nama}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {isi.map((k) => (
          <View key={k.login_id} wrap={false} style={{ width: "50%", padding: 4 }}>
            <View style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "#0B7285", padding: 8 }}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{k.nama}</Text>
              <Text>{k.login_id.includes("@") ? "Email" : "NIS"}: {k.login_id}</Text>
              <Text>Kata sandi awal: <Text style={{ fontFamily: "Courier-Bold", fontSize: 11 }}>{k.sandi}</Text></Text>
              <Text>Login di {process.env.APP_URL}/login</Text>
              <Text style={{ fontSize: 8, color: "#4A636B" }}>Kata sandi ini wajib diganti saat login pertama.</Text>
            </View>
          </View>
        ))}
      </View>
    </Page>
  )), "Kartu akun");
};


export type IsiSurat = { sekolah: Kop; nomor: string; nama: string; nis: string; kelas: string; keperluan: string; tanggal: string; kepala_sekolah: { nama: string; nip: string | null } };
export const pdfSurat = (s: IsiSurat, qr: string, tautan: string) => cetak(
  <Page size="A4" style={[c.hal, { fontSize: 11, padding: 56 }]}>
    <KopSurat s={s.sekolah} />
    <Text style={[c.judul, { fontSize: 13, marginBottom: 2 }]}>SURAT KETERANGAN AKTIF</Text>
    <Text style={{ textAlign: "center", marginBottom: 20 }}>Nomor: {s.nomor}</Text>
    <Text>Kepala {s.sekolah.nama} menerangkan bahwa:</Text>
    <View style={{ marginVertical: 12, marginLeft: 20 }}>{[["Nama", s.nama], ["NIS", s.nis], ["Kelas", s.kelas]].map(([a, b]) => <View key={a} style={{ flexDirection: "row" }}><Text style={{ width: 60 }}>{a}</Text><Text>: {b}</Text></View>)}</View>
    <Text>adalah benar murid aktif di {s.sekolah.nama}. Surat ini dibuat untuk keperluan: {s.keperluan}.</Text>
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 40 }}>
      <View style={{ width: 200 }}><Image src={qr} style={{ width: 84, height: 84 }} /><Text style={{ fontSize: 8, marginTop: 6, lineHeight: 1.3 }}>Periksa keaslian surat dengan memindai kode ini atau buka {tautan}</Text></View>
      <View style={{ width: 200 }}><Text>Serang, {tanggalPanjang(s.tanggal)}</Text><Text>Kepala sekolah,</Text><View style={{ height: 60 }} /><Text style={{ fontFamily: "Helvetica-Bold" }}>{s.kepala_sekolah.nama}</Text><Text>NIP {s.kepala_sekolah.nip || "-"}</Text></View>
    </View>
  </Page>, "Surat keterangan aktif");

export const pdfLaporan = (s: Kop, judul: string, periode: string, oleh: string, kolom: { j: string; l: number; r?: boolean }[], data: (string | number)[][]) => cetak(
  <Page size="A4" orientation={kolom.length > 7 ? "landscape" : "portrait"} style={c.hal}>
    <KopSurat s={s} /><Text style={c.judul}>{judul}</Text>
    <Text style={{ marginBottom: 8 }}>Periode: {periode}   ·   Dibuat {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date())} oleh {oleh}</Text>
    <TabelPdf kolom={kolom} data={data} />
  </Page>, judul);
