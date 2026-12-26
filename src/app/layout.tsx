import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
export const metadata: Metadata = { metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"), title: { default: "SMAN 1 Cikeusal", template: "%s · SMAN 1 Cikeusal" }, description: "Situs resmi SMAN 1 Cikeusal, Kabupaten Serang, Banten." };
export const viewport: Viewport = { themeColor: "#0b7285" };
export default async function Akar({ children }: { children: React.ReactNode }) {
  await connection(); // Semua halaman dibuat per permintaan supaya nonce CSP-nya cocok.
  return <html lang="id" className={jakarta.variable}><body className="font-sans antialiased">{children}</body></html>;
}
