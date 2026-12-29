import type { DimensionsMm, Orientation, ProductTemplate } from "@/types/product";

/**
 * Devuelve las dimensiones físicas efectivas de corte (sin sangrado) en mm
 * según la orientación elegida por el usuario.
 */
export function getEffectiveDimensionsMm(
  product: ProductTemplate,
  orientation: Orientation,
): DimensionsMm {
  const { width, height } = product.dimensionsMm;
  if (orientation === "portrait" && width > height) {
    return { width: height, height: width };
  }
  if (orientation === "landscape" && height > width) {
    return { width: height, height: width };
  }
  return { width, height };
}

/**
 * Devuelve las dimensiones físicas totales incluyendo el sangrado uniforme por lado.
 */
export function getDimensionsWithBleedMm(
  product: ProductTemplate,
  orientation: Orientation,
): DimensionsMm {
  const base = getEffectiveDimensionsMm(product, orientation);
  const totalBleed = product.bleedMm * 2;
  return {
    width: base.width + totalBleed,
    height: base.height + totalBleed,
  };
}

/**
 * Devuelve la relación de aspecto efectiva (width / height) según la orientación.
 */
export function getEffectiveAspectRatio(
  product: ProductTemplate,
  orientation: Orientation,
): number {
  const { width, height } = getEffectiveDimensionsMm(product, orientation);
  return width / height;
}

/**
 * Formatea dimensiones en milímetros a centímetros legibles (ej. "30 × 21 cm").
 */
export function formatDimensionsCm(dimensionsMm: DimensionsMm): string {
  const widthCm = Number((dimensionsMm.width / 10).toFixed(1));
  const heightCm = Number((dimensionsMm.height / 10).toFixed(1));
  return `${widthCm} × ${heightCm} cm`;
}
