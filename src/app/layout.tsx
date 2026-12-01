import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Buildemics Student Directory", template: "%s | Buildemics" },
  description:
    "A consent-first directory of Buildemics school students: their research, projects and skills. Browse, search and filter student profiles.",
  alternates: { canonical: "/" },
  openGraph: { siteName: "Buildemics Student Directory", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#F1F5F6", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <header className="border-b border-line bg-white/90 backdrop-blur">
          <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-ink">
              <span aria-hidden className="inline-block h-6 w-6 rounded-md bg-gradient-to-br from-lilac to-deep" />
              Buildemics <span className="hidden font-normal text-muted sm:inline">Student Directory</span>
            </Link>
            <div className="flex items-center gap-1 text-sm">
              <Link href="/students" className="rounded-md px-3 py-2 text-ink hover:bg-lavender">
                Students
              </Link>
              <Link href="/dashboard" className="rounded-md bg-spark px-3 py-2 font-medium text-white hover:bg-deep">
                My profile
              </Link>
            </div>
          </nav>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="bg-deep text-lavender">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>© Buildemics. Profiles are public only with each student&apos;s consent.</p>
            <p className="flex gap-4">
              <Link href="/students" className="underline-offset-4 hover:underline">
                Directory
              </Link>
              <a href="/llms.txt" className="underline-offset-4 hover:underline">
                llms.txt
              </a>
              <a href="/sitemap.xml" className="underline-offset-4 hover:underline">
                Sitemap
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
