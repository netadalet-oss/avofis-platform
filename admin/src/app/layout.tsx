import "./globals.css";
import type { Metadata } from "next";
import { AdminGate } from "@/components/admin-gate";

export const metadata: Metadata = {
  title: "AvOfis Admin",
  description: "CMS, moderasyon, kullanıcı ve sistem yönetimi"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body><AdminGate>{children}</AdminGate></body>
    </html>
  );
}
