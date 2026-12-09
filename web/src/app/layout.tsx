import type { Metadata, Viewport } from "next";
import { Inter, Bricolage_Grotesque } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Pwa from "./Pwa";
import "./globals.css";

const inter = Inter({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Hriadka",
  description: "Komunitná záhrada · community garden",
  icons: { apple: "/icons/180.png" },
  appleWebApp: { capable: true, title: "Hriadka" },
};

export const viewport: Viewport = { themeColor: "#2e6b3e" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const tp = await getTranslations("pwa");
  return (
    <html lang={locale} className={`${inter.variable} ${bricolage.variable}`}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <Pwa label={tp("install")} />
      </body>
    </html>
  );
}
