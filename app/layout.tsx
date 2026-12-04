import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Manrope, Siemreap, Cormorant_Garamond } from "next/font/google";
import { cookies } from "next/headers";
import { I18nProvider, type Lang } from "@/lib/i18n/provider";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap"
});

const siemreap = Siemreap({
  subsets: ["khmer"],
  weight: "400",
  variable: "--font-siemreap",
  display: "swap"
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-cormorant",
  display: "swap"
});

export const metadata: Metadata = {
  title: "Tonle Events",
  description: "Tour-style events for Cambodia"
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#F5F1E8"
};

export default async function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const store = await cookies();
  const lang = (store.get("tonle_lang")?.value as Lang) ?? "km";
  return (
    <html
      lang={lang}
      className={`${manrope.variable} ${siemreap.variable} ${cormorant.variable}`}
    >
      <body>
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <I18nProvider initialLang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
