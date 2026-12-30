export type ProductCategory = "puzzle";

export type Orientation = "landscape" | "portrait";

export type BoxIconPosition = "top" | "bottom";

export interface DimensionsMm {
  readonly width: number;
  readonly height: number;
}

export interface BoxFontOption {
  readonly id: string;
  readonly label: string;
  /** Variable CSS expuesta por next/font para uso en DOM/Tailwind (ej. "--font-box-playfair") */
  readonly cssVariable: string;
  /**
   * Familia tipográfica resuelta para HTML5 Canvas (`ctx.font`), proveniente de
   * `next/font` (`.style.fontFamily`) o resuelta vía `getComputedStyle`.
   * Nunca debe pasarse `var(--font-...)` directamente a `ctx.font`.
   */
  readonly canvasFontFamily: string;
  /** Peso por defecto usado tanto en la vista previa DOM como en Canvas */
  readonly fontWeight: number;
}

export interface BoxIconOption {
  readonly id: string;
  readonly label: string;
  /** Ruta pública al SVG monocromático (ej. "/assets/icons/heart.svg") */
  readonly svgPath: string;
}

export interface BoxEngravingSafeZone {
  /** Posición izquierda del área grabable en porcentaje (0–100) sobre la tapa */
  readonly leftPct: number;
  /** Posición superior del área grabable en porcentaje (0–100) sobre la tapa */
  readonly topPct: number;
  /** Ancho del área grabable en porcentaje (0–100) */
  readonly widthPct: number;
  /** Alto del área grabable en porcentaje (0–100) */
  readonly heightPct: number;
}

export interface BoxCustomFieldsConfig {
  readonly maxLength: number;
  readonly placeholder: string;
  readonly boxBackgroundImagePath: string;
  /** Proporción ancho / alto real de la imagen frontal de la tapa de la caja */
  readonly boxAspectRatio: number;
  /** Área segura donde se ubica la frase e ícono sin chocar con calados ni logo */
  readonly engravingSafeZone: BoxEngravingSafeZone;
  readonly allowedFonts: readonly BoxFontOption[];
  readonly allowedIcons: readonly BoxIconOption[];
  readonly allowedIconPositions: readonly BoxIconPosition[];
}

export interface ProductTemplate {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly pieceCount: number;
  readonly category: ProductCategory;
  /** Medidas físicas de corte final (sin sangrado) en orientación base (landscape) */
  readonly dimensionsMm: DimensionsMm;
  /** Margen de sangrado uniforme por lado en milímetros */
  readonly bleedMm: number;
  /** Resolución mínima recomendada para activar alerta reactiva */
  readonly minDpi: number;
  /** Resolución objetivo máxima al exportar (por defecto 300 DPI) */
  readonly exportTargetDpi: number;
  /** Proporción base width / height (se invierte dinámicamente en portrait) */
  readonly aspectRatio: number;
  readonly allowOrientationToggle: boolean;
  /** Ruta opcional al SVG ilustrativo del troquel (nunca se exporta en la imagen final) */
  readonly overlaySvgPath?: string;
  /** Orientación nativa del archivo SVG del troquel (ej. "portrait" si altura > ancho) */
  readonly overlayNativeOrientation?: Orientation;
  /** URL directa al carrito de Tiendanube para esta variante */
  readonly tiendanubeCartUrl: string;
  readonly customFields: BoxCustomFieldsConfig;
}

export interface BoxCustomization {
  readonly text: string;
  readonly fontId: string;
  readonly iconId: string | null;
  readonly iconPosition: BoxIconPosition;
}

/** Código de referencia único generado en el servidor: TP-DDMM-XXXX */
export type ReferenceCode = `TP-${string}-${string}`;

export interface CustomerInfo {
  readonly fullName: string;
  readonly email: string;
  readonly whatsapp: string;
  readonly instagramHandle?: string;
}

export interface OrderMetadata {
  readonly productId: string;
  readonly orientation: Orientation;
  readonly effectiveDpi: number;
  readonly lowResolutionAccepted: boolean;
  readonly exportQuality: number;
  readonly exportPixelDimensions: {
    readonly width: number;
    readonly height: number;
  };
  readonly box: BoxCustomization;
  readonly customer: CustomerInfo;
}

/** Representación tipada del payload completo (cliente -> FormData -> servidor) */
export interface OrderPayload {
  readonly metadata: OrderMetadata;
  /** JPEG de alta calidad recortado desde la imagen original con bleedMm y sin troquel */
  readonly printImage: Blob;
  /** Captura ligera (JPEG) de la vista previa de la tapa de la caja */
  readonly boxPreviewImage: Blob;
}

export type OrderErrorCode =
  | "VALIDATION_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "EMAIL_DELIVERY_ERROR"
  | "INTERNAL_ERROR";

export interface OrderSuccessResponse {
  readonly ok: true;
  readonly referenceCode: ReferenceCode;
  readonly tiendanubeCartUrl: string;
  readonly whatsappFallbackUrl: string;
  readonly createdAtIso: string;
}

export interface OrderErrorResponse {
  readonly ok: false;
  readonly code: OrderErrorCode;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

export type OrderResponse = OrderSuccessResponse | OrderErrorResponse;
