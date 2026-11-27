import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
export const metadata: Metadata = {
  title: "XamaCar - Central de Corridas",
  description: "Central de corridas e painel do motorista XamaCar",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "XamaCar", statusBarStyle: "black-translucent" }
};
export const viewport: Viewport = {
  themeColor: "#09090b", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-50 select-none">{children}</body>
    </html>
  );
}