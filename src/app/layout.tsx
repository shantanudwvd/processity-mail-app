import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { SessionProviders } from "@/components/providers/SessionProviders";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Processity Mail",
  description: "Gmail-backed mail client with an AI assistant that drives the UI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Script id="processity-theme" strategy="beforeInteractive">
          {`
            (function () {
              try {
                var key = "processity-theme";
                var saved = localStorage.getItem(key);
                var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
                var isDark = saved === "dark" || (saved !== "light" && prefersDark);
                var root = document.documentElement;
                root.classList.toggle("dark", isDark);
              } catch (_) {}
            })();
          `}
        </Script>
        <SessionProviders>{children}</SessionProviders>
      </body>
    </html>
  );
}
