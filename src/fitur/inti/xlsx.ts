import ExcelJS from "exceljs";
import { Galat } from "./galat";

export type Kolom = { kunci: string; judul?: string; lebar?: number; teks?: boolean };
/** Kolom bertanda teks memakai format "@" supaya angka nol di depan tidak hilang. */
export async function buatXlsx(nama: string, kolom: Kolom[], baris: Record<string, unknown>[], cadangan = 0) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(nama);
  ws.columns = kolom.map((k) => ({ header: k.judul ?? k.kunci, key: k.kunci, width: k.lebar ?? 18, style: k.teks ? { numFmt: "@" } : {} }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  for (const b of baris) ws.addRow(Object.fromEntries(kolom.map((k) => [k.kunci, k.teks && b[k.kunci] != null ? String(b[k.kunci]) : b[k.kunci] ?? ""])));
  for (let i = 0; i < cadangan; i++) for (const k of kolom) if (k.teks) ws.getCell(baris.length + 2 + i, kolom.indexOf(k) + 1).numFmt = "@";
  return Buffer.from(await wb.xlsx.writeBuffer());
}
export const unduh = (isi: Buffer | Uint8Array, nama: string, tipe: string, inline = false) =>
  new Response(new Uint8Array(isi), { headers: { "Content-Type": tipe, "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${nama.replace(/[^\w.\- ]/g, "_")}"`, "Cache-Control": "no-store" } });
export const TIPE_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function bacaXlsx(isi: ArrayBuffer): Promise<{ no: number; data: Record<string, string> }[]> {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(isi); } catch { throw new Galat(415, "JENIS_FILE_DITOLAK", "File ini bukan Excel .xlsx yang bisa dibaca."); }
  const ws = wb.worksheets[0], judul: string[] = [], hasil: { no: number; data: Record<string, string> }[] = [];
  if (!ws) throw new Galat(422, "ISIAN_TIDAK_VALID", "File tidak punya lembar kerja.");
  const nilai = (v: ExcelJS.CellValue): string => v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "object" ? ("text" in v ? String(v.text) : "result" in v ? nilai(v.result as ExcelJS.CellValue) : "richText" in v ? v.richText.map((r) => r.text).join("") : "") : String(v);
  ws.getRow(1).eachCell((c, i) => { judul[i] = nilai(c.value).trim().toLowerCase(); });
  ws.eachRow((r, no) => {
    if (no === 1) return;
    const data: Record<string, string> = {};
    judul.forEach((j, i) => { if (j) data[j] = nilai(r.getCell(i).value).trim(); });
    if (Object.values(data).some(Boolean)) hasil.push({ no, data });
  });
  return hasil;
}
