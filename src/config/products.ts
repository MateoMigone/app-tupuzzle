import type {
  BoxCustomFieldsConfig,
  BoxFontOption,
  BoxIconOption,
  ProductTemplate,
} from "@/types/product";

export const BOX_ALLOWED_FONTS: readonly BoxFontOption[] = [
  {
    id: "classic-serif",
    label: "Clásica",
    cssVariable: "--font-box-playfair",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    fontWeight: 600,
  },
  {
    id: "handwritten",
    label: "Manuscrita",
    cssVariable: "--font-box-dancing",
    canvasFontFamily: '"Dancing Script", cursive',
    fontWeight: 700,
  },
  {
    id: "modern-sans",
    label: "Moderna",
    cssVariable: "--font-box-montserrat",
    canvasFontFamily: '"Montserrat", sans-serif',
    fontWeight: 600,
  },
  {
    id: "typewriter",
    label: "Máquina",
    cssVariable: "--font-box-courier",
    canvasFontFamily: '"Courier Prime", monospace',
    fontWeight: 700,
  },
] as const;

export const BOX_ALLOWED_ICONS: readonly BoxIconOption[] = [
  {
    id: "heart",
    label: "Corazón",
    svgPath: "/assets/icons/heart.svg",
  },
  {
    id: "star",
    label: "Estrella",
    svgPath: "/assets/icons/star.svg",
  },
  {
    id: "infinity",
    label: "Infinito",
    svgPath: "/assets/icons/infinity.svg",
  },
  {
    id: "paw",
    label: "Huellita",
    svgPath: "/assets/icons/paw.svg",
  },
  {
    id: "sparkles",
    label: "Destellos",
    svgPath: "/assets/icons/sparkles.svg",
  },
  {
    id: "puzzle-piece",
    label: "Pieza",
    svgPath: "/assets/icons/puzzle-piece.svg",
  },
] as const;

const DEFAULT_BOX_CUSTOM_FIELDS: BoxCustomFieldsConfig = {
  maxLength: 45,
  placeholder: "Ej. Familia García · 2026",
  boxBackgroundImagePath: "/assets/box/wood-box-lid.svg",
  allowedFonts: BOX_ALLOWED_FONTS,
  allowedIcons: BOX_ALLOWED_ICONS,
  allowedIconPositions: ["top", "bottom"],
};

/**
 * Catálogo data-driven de rompecabezas de Tu Puzzle (V1).
 * Nota: las medidas físicas y URLs de carrito de Tiendanube son placeholders realistas
 * hasta recibir las medidas exactas y links definitivos del taller.
 */
export const PRODUCT_TEMPLATES: readonly ProductTemplate[] = [
  {
    id: "puzzle-35",
    name: "35 piezas",
    subtitle: "Ideal para regalar o niños",
    pieceCount: 35,
    category: "puzzle",
    dimensionsMm: { width: 200, height: 150 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 200 / 150,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-35.svg",
    tiendanubeCartUrl:
      "https://www.tupuzzle.com.ar/productos/puzzle-personalizado-35-piezas/?add-to-cart=placeholder-35",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-70",
    name: "70 piezas",
    subtitle: "Tamaño mediano clásico",
    pieceCount: 70,
    category: "puzzle",
    dimensionsMm: { width: 280, height: 200 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 280 / 200,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-70.svg",
    tiendanubeCartUrl:
      "https://www.tupuzzle.com.ar/productos/puzzle-personalizado-70-piezas/?add-to-cart=placeholder-70",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-120",
    name: "120 piezas",
    subtitle: "El más elegido",
    pieceCount: 120,
    category: "puzzle",
    dimensionsMm: { width: 300, height: 210 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 300 / 210,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-120.svg",
    tiendanubeCartUrl:
      "https://www.tupuzzle.com.ar/productos/puzzle-personalizado-120-piezas/?add-to-cart=placeholder-120",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-240",
    name: "240 piezas",
    subtitle: "Gran formato para enmarcar",
    pieceCount: 240,
    category: "puzzle",
    dimensionsMm: { width: 400, height: 300 },
    bleedMm: 4,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 400 / 300,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-240.svg",
    tiendanubeCartUrl:
      "https://www.tupuzzle.com.ar/productos/puzzle-personalizado-240-piezas/?add-to-cart=placeholder-240",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
] as const;

export const DEFAULT_PRODUCT_ID = PRODUCT_TEMPLATES[2].id; // 120 piezas

export function getProductById(productId: string): ProductTemplate | undefined {
  return PRODUCT_TEMPLATES.find((product) => product.id === productId);
}

export function getDefaultProduct(): ProductTemplate {
  return getProductById(DEFAULT_PRODUCT_ID) ?? PRODUCT_TEMPLATES[0];
}
