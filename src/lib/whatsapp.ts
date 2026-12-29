import { SITE_CONFIG } from "@/config/site";
import { formatDimensionsCm, getEffectiveDimensionsMm } from "@/lib/geometry";
import type {
  Orientation,
  ProductTemplate,
  ReferenceCode,
} from "@/types/product";

export interface BuildWhatsappOrderUrlParams {
  readonly referenceCode?: ReferenceCode | null;
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly phoneNumber?: string;
}

/**
 * Construye el enlace directo de WhatsApp (`https://wa.me/...`) con mensaje prearmado
 * para clientes que prefieran abonar por transferencia o consultar dudas sobre su diseño.
 */
export function buildWhatsappOrderUrl({
  referenceCode,
  product,
  orientation,
  phoneNumber = SITE_CONFIG.whatsappNumber,
}: BuildWhatsappOrderUrlParams): string {
  const digitsOnly = phoneNumber.replace(/\D/g, "");
  const dims = formatDimensionsCm(getEffectiveDimensionsMm(product, orientation));
  const orientationLabel =
    orientation === "landscape" ? "horizontal" : "vertical";

  const lines = [
    "¡Hola Tu Puzzle! 👋",
    referenceCode
      ? `Acabo de armar mi diseño (código *${referenceCode}*) para un rompecabezas de *${product.name}* (${orientationLabel}, ${dims}).`
      : `Estoy armando un rompecabezas personalizado de *${product.name}* (${orientationLabel}, ${dims}).`,
    "Quería consultar para abonar por transferencia / sacarme una duda.",
  ];

  const encodedMessage = encodeURIComponent(lines.join(" "));
  return `https://wa.me/${digitsOnly}?text=${encodedMessage}`;
}
