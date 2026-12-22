import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Airbase OS — Quantitative Operations",
  description: "A risk-first workspace for quantitative research and trading operations.",
  applicationName: "Airbase OS",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#080d14",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
