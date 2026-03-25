import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CloudSeedWatch — Cloud Seeding Transparency Dashboard",
  description:
    "Real-time cloud seeding monitoring with live ADS-B flight tracking, weather correlation, and seeding event detection across the continental US.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0b1120] antialiased">{children}</body>
    </html>
  );
}
