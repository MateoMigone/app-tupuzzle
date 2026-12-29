import type { PixelCropArea, ResolutionSeverity, ResolutionStatus } from "@/types/editor";
import type { DimensionsMm } from "@/types/product";

const MM_PER_INCH = 25.4;

function classifySeverity(effectiveDpi: number, minDpi: number): ResolutionSeverity {
  if (effectiveDpi >= minDpi) {
    return "ok";
  }
  const criticalThreshold = Math.min(100, Math.round(minDpi * 0.65));
  if (effectiveDpi < criticalThreshold) {
    return "critical";
  }
  return "warning";
}

/**
 * Calcula los DPI efectivos reales sobre el área recortada de la foto original
 * en relación con las medidas físicas (en pulgadas) del rompecabezas elegido.
 */
export function calculateResolutionStatus(
  croppedAreaPixels: PixelCropArea | null,
  effectiveDimensionsMm: DimensionsMm,
  minDpi: number,
): ResolutionStatus | null {
  if (
    !croppedAreaPixels ||
    croppedAreaPixels.width <= 0 ||
    croppedAreaPixels.height <= 0 ||
    effectiveDimensionsMm.width <= 0 ||
    effectiveDimensionsMm.height <= 0
  ) {
    return null;
  }

  const widthInches = effectiveDimensionsMm.width / MM_PER_INCH;
  const heightInches = effectiveDimensionsMm.height / MM_PER_INCH;

  const dpiX = croppedAreaPixels.width / widthInches;
  const dpiY = croppedAreaPixels.height / heightInches;
  const effectiveDpi = Math.floor(Math.min(dpiX, dpiY));

  return {
    effectiveDpi,
    minDpi,
    isBelowMinDpi: effectiveDpi < minDpi,
    severity: classifySeverity(effectiveDpi, minDpi),
  };
}

/**
 * Estimación inicial antes del primer evento del cropper: calcula el recorte
 * centrado máximo (cover) con la relación de aspecto del producto.
 */
export function estimateInitialResolutionStatus(
  naturalWidth: number,
  naturalHeight: number,
  effectiveDimensionsMm: DimensionsMm,
  minDpi: number,
): ResolutionStatus | null {
  if (
    naturalWidth <= 0 ||
    naturalHeight <= 0 ||
    effectiveDimensionsMm.width <= 0 ||
    effectiveDimensionsMm.height <= 0
  ) {
    return null;
  }

  const targetAspect = effectiveDimensionsMm.width / effectiveDimensionsMm.height;
  const imageAspect = naturalWidth / naturalHeight;

  const coverWidth =
    imageAspect > targetAspect ? naturalHeight * targetAspect : naturalWidth;
  const coverHeight =
    imageAspect > targetAspect ? naturalHeight : naturalWidth / targetAspect;

  return calculateResolutionStatus(
    {
      x: 0,
      y: 0,
      width: coverWidth,
      height: coverHeight,
    },
    effectiveDimensionsMm,
    minDpi,
  );
}
