import { getLocale } from "@/lib/i18n/server"
import { messages } from "@/lib/i18n/public"
import { LocaleProvider } from "@/lib/i18n/provider"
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

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const { site: title, description } = messages[locale]
  return {
    title: { default: title, template: "%s | UX Clash" },
    description,
    keywords: ["UX", "UI", ...(locale === "en" ? ["design", "competition"] : ["diseño", "competición"]), "HTML", "Tailwind", "frontend"],
    authors: [{ name: "UX Clash" }],
    creator: "UX Clash",
    metadataBase: new URL(siteUrl),
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "es_ES",
      url: siteUrl,
      siteName: "UX Clash",
      title,
      description,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: "UX Clash" }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
    icons: { icon: "/logo.svg", apple: "/logo.svg" },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const locale = await getLocale()
  return (
    <html
      lang={locale}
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
        <LocaleProvider locale={locale}>
          <SiteHeader />
          {children}
          <SiteFooter />
          <Toaster />
        </LocaleProvider>
      </body>
    </html>
  )
}
