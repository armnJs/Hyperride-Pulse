import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HyperRide Pulse — Marketplace Diagnostics & Intelligence",
  description: "Multi-user BI & Operations Analytics platform for two-wheeler mobility.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#0b0f17] text-[#e6edf7] font-sans">
        {children}
      </body>
    </html>
  );
}
