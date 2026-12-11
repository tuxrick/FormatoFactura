import type { Metadata } from "next";
import { Geist, Outfit } from "next/font/google";
import { AppHeader } from "@/shared/ui/AppHeader";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

/** Geometric display face close to the Grupo PDC wordmark. */
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Grupo PDC · Formato de facturas",
  description:
    "Sube tus facturas y recíbelas en el formato que exige cada dependencia de gobierno.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${outfit.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
