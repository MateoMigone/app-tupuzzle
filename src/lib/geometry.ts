import type { PixelCropArea } from "@/types/editor";
import type { DimensionsMm, Orientation, ProductTemplate } from "@/types/product";

const MM_PER_INCH = 25.4;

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
 * Expande un rectángulo de recorte de corte final (trim) para incluir el sangrado (`bleedMm`)
 * en coordenadas de píxeles de la imagen original.
 * Nota: `x`/`y` pueden ser negativos o exceder los bordes de la foto cuando el recorte toca el límite.
 */
export function computeBleedExpandedCrop(
  trimCrop: PixelCropArea,
  effectiveDimensionsMm: DimensionsMm,
  bleedMm: number,
): PixelCropArea {
  if (
    bleedMm <= 0 ||
    effectiveDimensionsMm.width <= 0 ||
    effectiveDimensionsMm.height <= 0
  ) {
    return trimCrop;
  }

  const bleedPxX = (trimCrop.width / effectiveDimensionsMm.width) * bleedMm;
  const bleedPxY = (trimCrop.height / effectiveDimensionsMm.height) * bleedMm;

  return {
    x: trimCrop.x - bleedPxX,
    y: trimCrop.y - bleedPxY,
    width: trimCrop.width + bleedPxX * 2,
    height: trimCrop.height + bleedPxY * 2,
  };
}

export interface PixelDimensions {
  readonly width: number;
  readonly height: number;
}

/**
 * Calcula las dimensiones finales en píxeles para exportación de impresión:
 * - Limita al techo físico de `targetDpi` (ej. 300 DPI) sin hacer upscaling artificial.
 * - Respeta `maxCanvasAreaPx` para evitar crashes de memoria en Safari iOS.
 */
export function computePrintOutputDimensions(
  bleedCrop: PixelCropArea,
  dimensionsWithBleedMm: DimensionsMm,
  targetDpi: number,
  maxCanvasAreaPx: number,
): PixelDimensions {
  const maxDpiWidth = (dimensionsWithBleedMm.width / MM_PER_INCH) * targetDpi;
  const maxDpiHeight = (dimensionsWithBleedMm.height / MM_PER_INCH) * targetDpi;

  const scaleToDpiCap = Math.min(
    1,
    maxDpiWidth / Math.max(1, bleedCrop.width),
    maxDpiHeight / Math.max(1, bleedCrop.height),
  );

  let width = Math.max(1, Math.round(bleedCrop.width * scaleToDpiCap));
  let height = Math.max(1, Math.round(bleedCrop.height * scaleToDpiCap));

  const area = width * height;
  if (maxCanvasAreaPx > 0 && area > maxCanvasAreaPx) {
    const areaScale = Math.sqrt(maxCanvasAreaPx / area);
    width = Math.max(1, Math.floor(width * areaScale));
    height = Math.max(1, Math.floor(height * areaScale));
  }

  return { width, height };
}

/**
 * Formatea dimensiones en milímetros a centímetros legibles (ej. "30 × 21 cm").
 */
export function formatDimensionsCm(dimensionsMm: DimensionsMm): string {
  const widthCm = Number((dimensionsMm.width / 10).toFixed(1));
  const heightCm = Number((dimensionsMm.height / 10).toFixed(1));
  return `${widthCm} × ${heightCm} cm`;
}
