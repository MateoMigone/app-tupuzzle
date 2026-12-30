import type { Metadata, Viewport } from "next";
import { APP_FONT_VARIABLES } from "@/config/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tu Puzzle — Diseñá tu rompecabezas personalizado",
  description:
    "Armá tu rompecabezas personalizado y personalizá la tapa de tu caja de madera en tiempo real.",
  icons: {
    icon: [{ url: "/assets/brand/logo.webp", type: "image/webp" }],
    apple: "/assets/brand/logo.webp",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${APP_FONT_VARIABLES} antialiased`}>
      <body className="min-h-dvh flex flex-col bg-canvas text-ink">
        {children}
      </body>
    </html>
  );
}
