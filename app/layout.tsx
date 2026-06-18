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
    // colorScheme: dark tells the browser to render native controls
    // (scrollbars, form fields, focus rings) for a dark UI.
    <html lang="en" className="dark" style={{ colorScheme: "dark" }}>
      <body className="bg-[#0b1120] antialiased">
        {/* First focusable element on every page: lets keyboard and screen-reader
            users jump straight past the toolbar to the content. Targets the
            <main id="main"> rendered inside the dashboard. */}
        <a href="#main" className="csd-skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
