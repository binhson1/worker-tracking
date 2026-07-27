import type { Metadata } from "next";
import { Orbitron, Rajdhani } from "next/font/google";
import { DashboardShell } from "@/components/layout/DashboardShell";
import "./globals.css";

const display = Orbitron({
  variable: "--font-mono-embed",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const body = Rajdhani({
  variable: "--font-sans-embed",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "NEXUS Worker Tracking",
  description:
    "Cyber-tech workforce intelligence dashboard — attendance, PPE, density & safety.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="dark">
      <body className={`${display.variable} ${body.variable} antialiased`}>
        <DashboardShell>{children}</DashboardShell>
      </body>
    </html>
  );
}
