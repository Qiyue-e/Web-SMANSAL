import { Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { Fragment, isValidElement, type ComponentProps, type ReactNode } from "react";
import { ARTI_PREDIKAT, BATAS_PREDIKAT } from "./hitung";
import { tanggalPanjang } from "./inti/waktu";
import { cetak } from "./pdf";
import { KELOMPOK, kelompokkan, type IsiRapor } from "./rapor-isi";

/** Susunan ini mengikuti rapor cetak SMAN 1 Cikeusal: empat halaman per semester. Bagian A (Sikap) dicetak di halaman terakhir, sesuai permintaan sekolah. */
// Kata Indonesia terpotong keliru oleh aturan bawaan, jadi kata selalu utuh.
Font.registerHyphenationCallback((kata) => [kata]);
const G = 0.75, c = StyleSheet.create({
  hal: { paddingTop: 30, paddingHorizontal: 40, paddingBottom: 28, fontSize: 10, fontFamily: "Times-Roman", color: "#000", lineHeight: 1.25 },
  tebal: { fontFamily: "Times-Bold" },
  tabel: { borderTopWidth: G, borderLeftWidth: G, borderColor: "#000" },
  baris: { flexDirection: "row" },
  /** Tepi kiri per baris, supaya garisnya berhenti di baris terakhir kalau tabel berlanjut ke lembar berikutnya. */
  tepi: { borderLeftWidth: G, borderColor: "#000" },
  sel: { borderRightWidth: G, borderBottomWidth: G, borderColor: "#000", paddingHorizontal: 4, paddingVertical: 3, justifyContent: "center" },
  judul: { fontFamily: "Times-Bold", fontSize: 11, marginTop: 11, marginBottom: 5 },
});
type Style = Extract<ComponentProps<typeof View>["style"], { width?: unknown }>;
type Isi = string | number | null | undefined;
const Sel = ({ l, t, b, tengah, children, gaya }: { l?: number | string; t?: number; b?: boolean; tengah?: boolean; children?: ReactNode; gaya?: Style }) => <View style={[c.sel, l ? { width: typeof l === "number" ? `${l}%` : l } : { flex: 1 }, t ? { minHeight: t } : {}, gaya ?? {}]}>{isValidElement(children) ? children : <Text style={{ ...(b ? c.tebal : {}), textAlign: tengah ? "center" : "left" }}>{children ?? "-"}</Text>}</View>;
const Judul = ({ children }: { children: ReactNode }) => <Text style={c.judul} minPresenceAhead={40}>{children}</Text>;

/** "SMAN 1 Cikeusal" ditulis lengkap di rapor. */
const namaSekolah = (s: string) => s.replace(/^SMAN\b/i, "SMA Negeri").toUpperCase();
/** Nomor halaman mengikuti buku rapor: empat halaman tiap semester, dimulai dari halaman 5 di kelas X semester ganjil. */
const halamanAwal = (r: IsiRapor) => 5 + ((r.tingkat - 10) * 2 + (r.semester === "genap" ? 1 : 0)) * 4;

function Halaman({ r, ke, kotak, children }: { r: IsiRapor; ke: number; kotak?: boolean; children: ReactNode }) {
  const kiri = [["Nama Sekolah", namaSekolah(r.sekolah.nama)], ["Alamat", r.sekolah.alamat.split(",")[0]], ["Nama Peserta Didik", r.murid.nama], ["NISN / NIS", `${r.murid.nisn ?? "-"} / ${r.murid.nis}`]], kanan = [["Kelas", r.kelas], ["Semester", r.semester === "ganjil" ? "1 / Ganjil" : "2 / Genap"], ["Tahun Pelajaran", r.tahun_ajaran.replace("/", "-")]];
  const kolom = (d: string[][], l: number) => d.map(([a, b]) => <View key={a} style={[c.baris, { marginBottom: 3 }]}><Text style={{ width: l }}>{a}</Text><Text style={{ width: 10 }}>:</Text><Text style={[c.tebal, { flex: 1 }]}>{b}</Text></View>);
  return <Page size="A4" style={c.hal}>
    <View style={kotak ? { borderWidth: G, padding: 8, paddingBottom: 4 } : { borderBottomWidth: 1.2, paddingBottom: 6 }}>
      <Text style={{ textAlign: "center", marginBottom: 10 }}>- {halamanAwal(r) + ke} -</Text>
      <View style={c.baris}><View style={{ width: "62%" }}>{kolom(kiri, 100)}</View><View style={{ width: "38%" }}>{kolom(kanan, 82)}</View></View>
    </View>
    {children}
    {r.versi > 1 && <Text fixed style={{ position: "absolute", bottom: 14, right: 40, fontSize: 7.5 }}>Rapor versi {r.versi}</Text>}
  </Page>;
}
function Sikap({ judul, s }: { judul: string; s: { predikat: string | null; deskripsi: string | null } | undefined }) {
  return <><Text style={[c.tebal, { marginTop: 18, marginBottom: 6 }]}>{judul}</Text><View style={c.tabel}><View style={c.baris}><Sel l={25} b tengah t={28}>Predikat</Sel><Sel b tengah>Deskripsi</Sel></View><View style={c.baris}><Sel l={25} tengah t={84}>{s?.predikat}</Sel><Sel gaya={{ paddingHorizontal: 10 }}><Text style={{ fontFamily: "Times-Italic", fontSize: 10.5 }}>{s?.deskripsi || "-"}</Text></Sel></View></View></>;
}
/** Baris tabel yang jumlahnya tetap, supaya baris kosong tampil dengan tanda "-" seperti di rapor cetak. */
const isiBaris = (d: Isi[][], min: number, kolom: number) => [...d, ...Array.from({ length: Math.max(0, min - d.length) }, () => Array<Isi>(kolom).fill("-"))];
const JudulKelompok = ({ k }: { k: keyof typeof KELOMPOK }) => <View style={[c.baris, c.tepi]} minPresenceAhead={30}><Sel b gaya={{ paddingVertical: 2.4 }}>{KELOMPOK[k]}</Sel></View>;

function Rapor({ r }: { r: IsiRapor }) {
  const grup = kelompokkan(r.mapel), nama = (m: IsiRapor["mapel"][number]) => m.nama_rapor || m.nama, kkm = [...new Set(r.mapel.map((m) => m.batas_tuntas))].sort((a, b) => a - b), P = ARTI_PREDIKAT;
  const ttd = (atas: string, n: string, nip?: string | null) => <><Text>{atas}</Text><View style={{ height: 40 }} /><Text style={c.tebal}>{n}</Text>{nip !== undefined && <Text>NIP. {nip || "-"}</Text>}</>;
  return <>
    <Halaman r={r} ke={0} kotak>
      <Judul>B.  Pengetahuan dan Keterampilan</Judul>
      <View style={[c.tabel, { borderLeftWidth: 0 }]}>
        <View style={[c.baris, c.tepi, c.tebal]} fixed><Sel l={6} b tengah>No</Sel><Sel l={36} b tengah>Mata Pelajaran</Sel><Sel l={14} b tengah>{"Kriteria\nKetuntasan\nMinimal\n(KKM)"}</Sel>
          <View style={{ width: "44%" }}><View style={c.baris}><Sel b tengah>Nilai Hasil Belajar</Sel></View><View style={c.baris}><Sel l={50} b tengah>Pengetahuan</Sel><Sel l={50} b tengah>Praktik</Sel></View><View style={[c.baris, { flexGrow: 1 }]}>{["Nilai", "Predikat", "Nilai", "Predikat"].map((x, i) => <Sel key={i} l={25} b tengah>{x}</Sel>)}</View></View></View>
        {grup.map(([k, d]) => <Fragment key={k ?? "-"}>{k && <JudulKelompok k={k} />}{d.map((m, i) => <View key={i} style={[c.baris, c.tepi]} wrap={false}><Sel l={6} tengah t={21}>{i + 1}</Sel><Sel l={36}>{nama(m)}</Sel><Sel l={14} tengah>{m.batas_tuntas}</Sel><Sel l={11} tengah>{m.nilai_akhir}</Sel><Sel l={11} tengah>{m.predikat}</Sel><Sel l={11} tengah>{m.nilai_praktik}</Sel><Sel l={11} tengah>{m.predikat_praktik}</Sel></View>)}</Fragment>)}
      </View>
      <View wrap={false} style={{ marginTop: 18, paddingHorizontal: 30 }}>
        <Text style={[c.tebal, { textAlign: "center", marginBottom: 6 }]}>Tabel Interval Predikat Berdasarkan KKM</Text>
        <View style={c.tabel}><View style={c.baris}><Sel l={24} b tengah>KKM</Sel><View style={{ width: "76%" }}><View style={c.baris}><Sel b tengah>Predikat</Sel></View><View style={c.baris}>{(["D", "C", "B", "A"] as const).map((x) => <Sel key={x} l={25} b tengah>{x} = {P[x]}</Sel>)}</View></View></View>
          {kkm.map((n) => <View key={n} style={c.baris}><Sel l={24} b tengah t={24}>{n}</Sel>{[`< ${n}`, n < BATAS_PREDIKAT.B ? `${n} - ${BATAS_PREDIKAT.B - 1}` : "-", n < BATAS_PREDIKAT.A ? `${Math.max(n, BATAS_PREDIKAT.B)} - ${BATAS_PREDIKAT.A - 1}` : "-", `${Math.max(n, BATAS_PREDIKAT.A)} - 100`].map((x, i) => <Sel key={i} l={19} b tengah>{x}</Sel>)}</View>)}</View>
      </View>
    </Halaman>
    <Halaman r={r} ke={1} kotak>
      <Text style={[c.judul, { marginTop: 10 }]}>Deskripsi Pengetahuan dan Keterampilan</Text>
      <View style={[c.tabel, { borderLeftWidth: 0, fontSize: 7.6, lineHeight: 1.1 }]}>
        <View style={[c.baris, c.tepi]} fixed><Sel l={6} b tengah>No</Sel><Sel l={23} b tengah>Mata Pelajaran</Sel><Sel l={11} b tengah>Aspek</Sel><Sel l={60} b tengah>Deskripsi</Sel></View>
        {grup.map(([k, d]) => <Fragment key={k ?? "-"}>{k && <JudulKelompok k={k} />}{d.map((m, i) => <View key={i} style={[c.baris, c.tepi]} wrap={false}><Sel l={6} tengah>{i + 1}</Sel><Sel l={23}>{nama(m)}</Sel><View style={{ width: "71%" }}>{([["Pengetahuan", m.capaian], ["Keterampilan", m.capaian_praktik]] as const).map(([a, b]) => <View key={a} style={[c.baris, { flexGrow: 1 }]}><Sel l={`${1100 / 71}%`} gaya={{ paddingVertical: 0.6 }}>{a}</Sel><Sel l={`${6000 / 71}%`} gaya={{ paddingVertical: 0.6 }}>{b || "-"}</Sel></View>)}</View></View>)}</Fragment>)}
      </View>
    </Halaman>
    <Halaman r={r} ke={2} kotak>
      <Judul>C.  Ekstra Kurikuler</Judul>
      <View style={c.tabel}><View style={c.baris}><Sel l={6} b tengah>No.</Sel><Sel l={32} b tengah>Kegiatan Ekstrakurikuler</Sel><Sel l={12} b tengah>Nilai</Sel><Sel l={50} b tengah>Deskripsi</Sel></View>{isiBaris(r.ekstrakurikuler.map((e) => [e.nama, e.nilai, e.keterangan]), 3, 3).map(([a, b, d], i) => <View key={i} style={c.baris} wrap={false}><Sel l={6} tengah>{i + 1}.</Sel><Sel l={32}>{a}</Sel><Sel l={12} tengah>{b}</Sel><Sel l={50}>{d}</Sel></View>)}</View>
      <Judul>D.  Prestasi</Judul>
      <View style={c.tabel}><View style={c.baris}><Sel l={6} b tengah>No.</Sel><Sel l={44} b tengah>Jenis Kegiatan</Sel><Sel l={50} b tengah>Keterangan</Sel></View>{isiBaris((r.prestasi ?? []).map((p) => [p.kegiatan, p.keterangan]), 3, 2).map(([a, b], i) => <View key={i} style={c.baris} wrap={false}><Sel l={6} tengah>{i + 1}.</Sel><Sel l={44}>{a}</Sel><Sel l={50}>{b}</Sel></View>)}</View>
      <Judul>E.  Ketidakhadiran</Judul>
      <View style={[c.tabel, { width: "62%" }]}>{([["Sakit", r.kehadiran.sakit], ["Izin", r.kehadiran.izin], ["Tanpa Keterangan", r.kehadiran.alpa]] as const).map(([a, b]) => <View key={a} style={c.baris}><Sel l={60}>{a}</Sel><Sel l={40}><View style={[c.baris, { justifyContent: "space-around" }]}><Text>{b || "-"}</Text><Text>hari</Text></View></Sel></View>)}</View>
      <View wrap={false}><Judul>F.  Catatan Wali Kelas</Judul><View style={{ borderWidth: G, padding: 8, minHeight: 44, justifyContent: "center" }}><Text style={{ fontFamily: "Times-Italic", fontSize: 10.5 }}>{r.catatan_wali || "-"}</Text></View></View>
      <View wrap={false}><Judul>G.  Tanggapan Orang tua / Wali</Judul><View style={{ borderWidth: G, height: 44 }} /></View>
      <View wrap={false} style={{ marginTop: 12 }}>
        {r.keputusan && <Text style={[c.tebal, { marginBottom: 8 }]}>Keputusan: {{ naik: r.tingkat < 12 ? `Naik ke kelas ${r.tingkat === 10 ? "XI" : "XII"}` : "Naik kelas", tinggal: "Tinggal di kelas yang sama", lulus: "Lulus" }[r.keputusan]}</Text>}
        <View style={[c.baris, { justifyContent: "space-between" }]}><View style={{ width: "40%" }}>{ttd("Mengetahui :\nOrang Tua / Wali Siswa,", "..............................")}</View><View style={{ width: "38%" }}>{ttd(`Cikeusal, ${tanggalPanjang(r.tanggal)}\nWali Kelas,`, r.wali_kelas.nama, r.wali_kelas.nip)}</View></View>
        <View style={{ width: "40%", marginLeft: "32%", marginTop: 6 }}>{ttd("Kepala Sekolah,", r.kepala_sekolah.nama, r.kepala_sekolah.nip)}</View>
      </View>
    </Halaman>
    <Halaman r={r} ke={3}>
      <Text style={[c.tebal, { fontSize: 13, textAlign: "center", marginTop: 40, marginBottom: 14 }]}>CAPAIAN HASIL BELAJAR</Text>
      <View style={{ paddingHorizontal: 24 }}><Text style={[c.tebal, { fontSize: 11 }]}>A.  Sikap</Text><Sikap judul="1. Sikap Spiritual" s={r.sikap?.spiritual} /><Sikap judul="2. Sikap Sosial" s={r.sikap?.sosial} /></View>
    </Halaman>
  </>;
}
export const pdfRapor = (daftar: IsiRapor[]) => cetak(daftar.map((r, i) => <Rapor key={i} r={r} />), "Rapor");
