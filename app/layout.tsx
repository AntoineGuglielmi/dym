import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "DYM — Audio downloader", description: "Convertisseur audio local" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
