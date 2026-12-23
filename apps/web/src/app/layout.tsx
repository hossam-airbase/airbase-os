
import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/components/auth-provider";
import "./design-tokens.css";
import "./trading-workspace.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Airbase Trader Pro — Quantitative Operations",
  description: "A risk-first workspace for quantitative research and supervised trading operations.",
  applicationName: "Airbase Trader Pro",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#101820",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
