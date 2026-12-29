import {
  Courier_Prime,
  Dancing_Script,
  Montserrat,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import type { BoxFontOption } from "@/types/product";

export const uiSansFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui-sans",
  display: "swap",
});

export const playfairFont = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-box-playfair",
  display: "swap",
});

export const dancingFont = Dancing_Script({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-box-dancing",
  display: "swap",
});

export const montserratFont = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-box-montserrat",
  display: "swap",
});

export const courierPrimeFont = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-box-courier",
  display: "swap",
});

export const APP_FONT_VARIABLES = [
  uiSansFont.variable,
  playfairFont.variable,
  dancingFont.variable,
  montserratFont.variable,
  courierPrimeFont.variable,
].join(" ");

/**
 * Mapa de familias resueltas reales generadas por `next/font`.
 * Usar siempre este mapa (o `getResolvedBoxFontFamily`) al renderizar en HTML5 Canvas
 * en lugar de pasar `var(--font-...)` a `ctx.font`.
 */
export const BOX_FONT_STYLE_MAP: Readonly<Record<string, string>> = {
  "classic-serif": playfairFont.style.fontFamily,
  handwritten: dancingFont.style.fontFamily,
  "modern-sans": montserratFont.style.fontFamily,
  typewriter: courierPrimeFont.style.fontFamily,
};

export function getResolvedBoxFontFamily(font: BoxFontOption): string {
  const mapped = BOX_FONT_STYLE_MAP[font.id];
  if (mapped) {
    return mapped;
  }

  if (typeof window !== "undefined") {
    const computed = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(font.cssVariable)
      .trim();
    if (computed) {
      return computed;
    }
  }

  return font.canvasFontFamily;
}
