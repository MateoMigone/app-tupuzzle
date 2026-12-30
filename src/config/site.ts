export const SITE_CONFIG = {
  brandName: "Tu Puzzle",
  tagline: "Rompecabezas personalizados en caja de madera",
  storeUrl: "https://tupuzzleok.mitiendanube.com/",
  instagramUrl: "https://www.instagram.com/tupuzzleok/",
  /** Número de WhatsApp del taller en formato internacional sin + (placeholder editable vía env) */
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "5491100000000",
  /** Límites estrictos de peso para respetar el tope de 4.5 MB de Vercel */
  maxClientPayloadBytes: Math.floor(3.8 * 1024 * 1024),
  maxServerPayloadBytes: Math.floor(4.2 * 1024 * 1024),
  maxUploadFileBytes: 25 * 1024 * 1024,
  /** Techo seguro de área de Canvas en Safari iOS (~16.7 MP reales) */
  maxCanvasAreaPx: 14_000_000,
  /** Aviso obligatorio de vista previa ilustrativa */
  illustrativePreviewNotice:
    "Vista previa ilustrativa: puede existir una variación mínima de milímetros en el corte y grabado real.",
} as const;
