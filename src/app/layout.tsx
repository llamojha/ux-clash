import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

// Set NEXT_PUBLIC_SITE_URL in production; the fallback only serves local dev.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

export const metadata: Metadata = {
  title: {
    default: "UX Clash | La arena competitiva de UX/UI en código",
    template: "%s | UX Clash",
  },
  description:
    "Diseña interfaces con HTML + Tailwind para retos reales, compite en un leaderboard y consigue el voto de la comunidad.",
  keywords: ["UX", "UI", "diseño", "competición", "HTML", "Tailwind", "frontend"],
  authors: [{ name: "UX Clash" }],
  creator: "UX Clash",
  metadataBase: new URL(siteUrl),
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: siteUrl,
    siteName: "UX Clash",
    title: "UX Clash | La arena competitiva de UX/UI en código",
    description:
      "Diseña interfaces con HTML + Tailwind para retos reales, compite en un leaderboard y consigue el voto de la comunidad.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "UX Clash",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UX Clash | La arena competitiva de UX/UI en código",
    description:
      "Diseña interfaces con HTML + Tailwind para retos reales, compite en un leaderboard y consigue el voto de la comunidad.",
    images: ["/og.png"],
  },
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <head>
        {/* Applies a saved light theme before first paint (no flash). Default stays dark. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("uxclash-theme")==="light"){var c=document.documentElement.classList;c.remove("dark");c.add("light")}}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        {children}
        <SiteFooter />
        <Toaster />
      </body>
    </html>
  )
}
