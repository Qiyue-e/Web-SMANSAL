import { mkdir, writeFile } from "node:fs/promises";
import nodemailer from "nodemailer";

/** Tanpa SMTP_URL (pengembangan), email ditulis ke .data/email supaya bisa dibuka. */
export async function kirimEmail(kepada: string, judul: string, isi: string) {
  if (process.env.SMTP_URL) return void (await nodemailer.createTransport(process.env.SMTP_URL).sendMail({ from: process.env.EMAIL_PENGIRIM, to: kepada, subject: judul, text: isi }));
  if (process.env.NODE_ENV === "production") throw new Error("SMTP_URL belum diisi");
  await mkdir(".data/email", { recursive: true });
  await writeFile(`.data/email/${Date.now()}.txt`, `Kepada: ${kepada}\nJudul: ${judul}\n\n${isi}\n`);
}
