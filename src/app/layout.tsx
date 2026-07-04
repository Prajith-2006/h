import type { Metadata } from "next";
import { Poppins, Inter } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n/context";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Arogya Setu District — AI Health Management",
  description: "One district. One view. Zero stock-outs. AI-powered District Health Management & Resource Optimization System for Varanasi District.",
  keywords: ["health management", "district hospital", "AI analytics", "medicine inventory", "bed management"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} ${inter.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased relative overflow-x-hidden">
        {/* Animated background layer */}
        <div className="gradient-bg" aria-hidden="true" />
        <div className="gradient-blob gradient-blob-1" aria-hidden="true" />
        <div className="gradient-blob gradient-blob-2" aria-hidden="true" />
        <div className="gradient-blob gradient-blob-3" aria-hidden="true" />

        {/* Theme initializer (prevents flash) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var stored = localStorage.getItem('arogya-theme');
                var theme = stored || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
                document.documentElement.setAttribute('data-theme', theme);
              })();
            `,
          }}
        />

        <I18nProvider>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
