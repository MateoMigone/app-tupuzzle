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

/**
 * Configuración de la tapa cuadrada real de Tu Puzzle (tapa-caja-clean.svg, 650×644).
 * La tapa se abre en dos mitades siguiendo la onda diagonal y el borde superior/izquierdo
 * del corazón. `rightBoundary` modela exactamente esa mitad izquierda con margen de seguridad
 * respecto al corte láser, las trabas de madera y el corazón.
 */
const DEFAULT_BOX_CUSTOM_FIELDS: BoxCustomFieldsConfig = {
  maxLength: 130,
  placeholder: "Ej. Familia García · 2026",
  boxBackgroundImagePath: "/assets/box/tapa-caja-clean.svg",
  boxAspectRatio: 650 / 644,
  engravingSafeZone: {
    leftPct: 5.5,
    topPct: 6.5,
    widthPct: 68,
    heightPct: 85,
    rightBoundary: [
      { yPct: 6.5, maxRightPct: 71.5 },
      { yPct: 12, maxRightPct: 73.5 },
      { yPct: 18, maxRightPct: 73.5 },
      { yPct: 24, maxRightPct: 71.5 },
      { yPct: 30, maxRightPct: 67.5 },
      { yPct: 34.5, maxRightPct: 62.0 },
      { yPct: 36, maxRightPct: 35.2 },
      { yPct: 44, maxRightPct: 34.0 },
      { yPct: 50, maxRightPct: 34.2 },
      { yPct: 56, maxRightPct: 37.5 },
      { yPct: 62, maxRightPct: 33.0 },
      { yPct: 68, maxRightPct: 27.0 },
      { yPct: 74, maxRightPct: 22.8 },
      { yPct: 80, maxRightPct: 20.5 },
      { yPct: 86, maxRightPct: 20.4 },
      { yPct: 91.5, maxRightPct: 21.5 },
    ],
  },
  defaultTextPosition: { x: 45, y: 18 },
  defaultIconPosition: { x: 45, y: 6 },
  allowedFonts: BOX_ALLOWED_FONTS,
  allowedIcons: BOX_ALLOWED_ICONS,
  allowedIconPositions: ["top", "bottom"],
};

/**
 * Catálogo data-driven de rompecabezas reales de Tu Puzzle (V1).
 * Todos los SVGs de troquel reales están en orientación nativa vertical (`portrait`).
 */
export const PRODUCT_TEMPLATES: readonly ProductTemplate[] = [
  {
    id: "puzzle-12",
    name: "12 piezas",
    subtitle: "Piezas grandes · ideal para los más chicos",
    pieceCount: 12,
    category: "puzzle",
    dimensionsMm: { width: 300, height: 210 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 300 / 210,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-12.svg",
    overlayNativeOrientation: "portrait",
    tiendanubeCartUrl:
      "https://tupuzzleok.mitiendanube.com/productos/12-piezas-30-cm-x-20-cm/",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-35",
    name: "35 piezas",
    subtitle: "Ideal para regalar o niños",
    pieceCount: 35,
    category: "puzzle",
    dimensionsMm: { width: 300, height: 230 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 300 / 230,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-35.svg",
    overlayNativeOrientation: "portrait",
    tiendanubeCartUrl:
      "https://tupuzzleok.mitiendanube.com/productos/35-piezas-31-cm-x-23-cm/",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-70",
    name: "70 piezas",
    subtitle: "Tamaño grande clásico · armado ágil",
    pieceCount: 70,
    category: "puzzle",
    dimensionsMm: { width: 450, height: 300 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 450 / 300,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-70.svg",
    overlayNativeOrientation: "portrait",
    tiendanubeCartUrl:
      "https://tupuzzleok.mitiendanube.com/productos/70-piezas-46-cm-x-31-cm/",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-150",
    name: "150 piezas",
    subtitle: "El más elegido",
    pieceCount: 150,
    category: "puzzle",
    dimensionsMm: { width: 450, height: 300 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 450 / 300,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-150.svg",
    overlayNativeOrientation: "portrait",
    tiendanubeCartUrl:
      "https://tupuzzleok.mitiendanube.com/productos/140-piezas-46-cm-x-31-cm/",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-260",
    name: "260 piezas",
    subtitle: "Desafío intermedio en gran formato",
    pieceCount: 260,
    category: "puzzle",
    dimensionsMm: { width: 450, height: 300 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 450 / 300,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-260.svg",
    overlayNativeOrientation: "portrait",
    tiendanubeCartUrl:
      "https://tupuzzleok.mitiendanube.com/productos/250-piezas-46-cm-x-31-cm/",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
  {
    id: "puzzle-500",
    name: "500 piezas",
    subtitle: "Gran desafío para enmarcar",
    pieceCount: 500,
    category: "puzzle",
    dimensionsMm: { width: 450, height: 300 },
    bleedMm: 3,
    minDpi: 150,
    exportTargetDpi: 300,
    aspectRatio: 450 / 300,
    allowOrientationToggle: true,
    overlaySvgPath: "/assets/die-cuts/puzzle-500.svg",
    overlayNativeOrientation: "portrait",
    tiendanubeCartUrl:
      "https://tupuzzleok.mitiendanube.com/productos/500-piezas-46-cm-x-31-cm/",
    customFields: DEFAULT_BOX_CUSTOM_FIELDS,
  },
] as const;

export const DEFAULT_PRODUCT_ID = PRODUCT_TEMPLATES[3].id; // 150 piezas

export function getProductById(productId: string): ProductTemplate | undefined {
  return PRODUCT_TEMPLATES.find((product) => product.id === productId);
}

export function getDefaultProduct(): ProductTemplate {
  return getProductById(DEFAULT_PRODUCT_ID) ?? PRODUCT_TEMPLATES[0];
}
