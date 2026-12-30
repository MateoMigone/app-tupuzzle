import type {
  BoxElementPosition,
  BoxEngravingSafeZone,
} from "@/types/product";

/**
 * Métricas proporcionales únicas compartidas entre la vista previa interactiva DOM (`BoxLidPreview`)
 * y el renderizado en HTML5 Canvas (`renderBoxLidCanvas`) para garantizar paridad visual 1:1
 * en editor, miniatura del resumen, vista previa descargable e imagen enviada al taller.
 */
export const BOX_LID_METRICS = {
  shortTextFontRatio: 0.044,
  longTextFontRatio: 0.036,
  longTextThreshold: 24,
  lineHeightMultiplier: 1.24,
  maxTextWidthPct: 56,
  iconSizeRatio: 0.072,
} as const;

export interface ResolvedBoxElementRectPct {
  /** Posición izquierda del elemento en % (0–100) respecto a la tapa completa */
  readonly leftPct: number;
  /** Posición superior del elemento en % (0–100) respecto a la tapa completa */
  readonly topPct: number;
  /** Rango horizontal disponible [minLeftPct, maxLeftPct] para la altura resuelta */
  readonly minLeftPct: number;
  readonly maxLeftPct: number;
  /** Rango vertical disponible [minTopPct, maxTopPct] donde el elemento cabe sin cruzar el corte */
  readonly minTopPct: number;
  readonly maxTopPct: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Devuelve el límite derecho máximo (en % 0–100 de la tapa) para una altura `yPct` dada,
 * interpolando linealmente el contorno diagonal de la mitad izquierda cuando está definido.
 */
export function getSafeRightLimitAtY(
  zone: BoxEngravingSafeZone,
  yPct: number,
): number {
  const fallbackRight = zone.leftPct + zone.widthPct;
  const boundary = zone.rightBoundary;
  if (!boundary || boundary.length === 0) {
    return fallbackRight;
  }

  const first = boundary[0];
  const last = boundary[boundary.length - 1];
  if (!first || !last) {
    return fallbackRight;
  }

  if (yPct <= first.yPct) {
    return first.maxRightPct;
  }
  if (yPct >= last.yPct) {
    return last.maxRightPct;
  }

  for (let i = 0; i < boundary.length - 1; i += 1) {
    const a = boundary[i];
    const b = boundary[i + 1];
    if (!a || !b) {
      continue;
    }
    if (yPct >= a.yPct && yPct <= b.yPct) {
      const span = b.yPct - a.yPct;
      if (span <= 0.0001) {
        return Math.min(a.maxRightPct, b.maxRightPct);
      }
      const t = (yPct - a.yPct) / span;
      return a.maxRightPct + t * (b.maxRightPct - a.maxRightPct);
    }
  }

  return fallbackRight;
}

/**
 * Calcula el borde derecho más restrictivo a lo largo de todo el alto vertical `[topY, bottomY]`
 * que ocupa un elemento, garantizando que ninguna esquina cruce la línea de corte diagonal ni el corazón.
 */
export function getMinSafeRightForVerticalSpan(
  zone: BoxEngravingSafeZone,
  topPct: number,
  heightPct: number,
): number {
  const bottomPct = topPct + Math.max(0, heightPct);
  let minRight = Math.min(
    getSafeRightLimitAtY(zone, topPct),
    getSafeRightLimitAtY(zone, (topPct + bottomPct) / 2),
    getSafeRightLimitAtY(zone, bottomPct),
  );

  if (zone.rightBoundary) {
    for (const point of zone.rightBoundary) {
      if (point.yPct >= topPct && point.yPct <= bottomPct) {
        minRight = Math.min(minRight, point.maxRightPct);
      }
    }
  }

  return minRight;
}

/**
 * Calcula el rango vertical `[minTopPct, maxTopPct]` donde un elemento de tamaño
 * `(elWidthPct, elHeightPct)` cabe íntegramente dentro de la mitad izquierda diagonal.
 */
export function computeValidVerticalRangePct(
  zone: BoxEngravingSafeZone,
  elWidthPct: number,
  elHeightPct: number,
): { readonly minTopPct: number; readonly maxTopPct: number } {
  const minTopPct = zone.topPct;
  const hardMaxTopPct = Math.max(
    minTopPct,
    zone.topPct + zone.heightPct - elHeightPct,
  );

  if (!zone.rightBoundary || zone.rightBoundary.length === 0) {
    return { minTopPct, maxTopPct: hardMaxTopPct };
  }

  let maxFittingTop = minTopPct;
  const step = 0.5;
  for (let y = minTopPct; y <= hardMaxTopPct + 0.001; y += step) {
    const candidateY = Math.min(y, hardMaxTopPct);
    const maxRight = getMinSafeRightForVerticalSpan(
      zone,
      candidateY,
      elHeightPct,
    );
    if (maxRight - zone.leftPct >= elWidthPct - 0.1) {
      maxFittingTop = candidateY;
    }
  }

  return {
    minTopPct,
    maxTopPct: Math.max(minTopPct, maxFittingTop),
  };
}

/**
 * Convierte una posición normalizada `(x: 0–100, y: 0–100)` en coordenadas exactas `(leftPct, topPct)`
 * sobre la tapa completa (0–100%), compartida 1:1 entre `BoxLidPreview` (DOM) y `renderBoxLidCanvas` (Canvas).
 *
 * `y` mantiene significado físico estable sobre la altura de la mitad izquierda y se acota
 * automáticamente al límite inferior donde el elemento entra sin cruzar la onda ni el corazón.
 */
export function resolveBoxElementRectPct(
  zone: BoxEngravingSafeZone,
  normalizedPos: BoxElementPosition,
  elWidthPct: number,
  elHeightPct: number,
): ResolvedBoxElementRectPct {
  const { minTopPct, maxTopPct } = computeValidVerticalRangePct(
    zone,
    elWidthPct,
    elHeightPct,
  );

  const fullVerticalSpan = Math.max(0, zone.heightPct - elHeightPct);
  const desiredTopPct =
    minTopPct + (clamp(normalizedPos.y, 0, 100) / 100) * fullVerticalSpan;
  const topPct = clamp(desiredTopPct, minTopPct, maxTopPct);

  const minLeftPct = zone.leftPct;
  const maxRightPct = getMinSafeRightForVerticalSpan(zone, topPct, elHeightPct);
  const maxLeftPct = Math.max(minLeftPct, maxRightPct - elWidthPct);

  const normX = clamp(normalizedPos.x, 0, 100) / 100;
  const leftPct = minLeftPct + normX * Math.max(0, maxLeftPct - minLeftPct);

  return {
    leftPct,
    topPct,
    minLeftPct,
    maxLeftPct,
    minTopPct,
    maxTopPct,
  };
}

/**
 * Convierte una posición objetivo absoluta `(desiredLeftPct, desiredTopPct)` (durante arrastre libre)
 * a coordenadas normalizadas `(x: 0–100, y: 0–100)` estrictamente dentro de la mitad izquierda diagonal.
 */
export function clampAbsoluteToNormalizedPosition(
  zone: BoxEngravingSafeZone,
  desiredLeftPct: number,
  desiredTopPct: number,
  elWidthPct: number,
  elHeightPct: number,
): BoxElementPosition {
  const { minTopPct, maxTopPct } = computeValidVerticalRangePct(
    zone,
    elWidthPct,
    elHeightPct,
  );

  const clampedTop = clamp(desiredTopPct, minTopPct, maxTopPct);
  const fullVerticalSpan = Math.max(0, zone.heightPct - elHeightPct);
  const normY =
    fullVerticalSpan > 0.05
      ? ((clampedTop - minTopPct) / fullVerticalSpan) * 100
      : 0;

  const minLeftPct = zone.leftPct;
  const maxRightPct = getMinSafeRightForVerticalSpan(
    zone,
    clampedTop,
    elHeightPct,
  );
  const maxLeftPct = Math.max(minLeftPct, maxRightPct - elWidthPct);
  const clampedLeft = clamp(desiredLeftPct, minLeftPct, maxLeftPct);
  const horizontalSpan = maxLeftPct - minLeftPct;
  const normX =
    horizontalSpan > 0.05
      ? ((clampedLeft - minLeftPct) / horizontalSpan) * 100
      : 50;

  return {
    x: round1(clamp(normX, 0, 100)),
    y: round1(clamp(normY, 0, 100)),
  };
}

/**
 * Genera el string de puntos SVG (`0..100` en ambos ejes) del polígono de la mitad izquierda
 * que surge de la línea diagonal de apertura y el contorno del corazón.
 */
export function buildSafeZonePolygonPoints(zone: BoxEngravingSafeZone): string {
  const left = zone.leftPct;
  const top = zone.topPct;
  const bottom = zone.topPct + zone.heightPct;

  if (!zone.rightBoundary || zone.rightBoundary.length === 0) {
    const right = left + zone.widthPct;
    return `${left},${top} ${right},${top} ${right},${bottom} ${left},${bottom}`;
  }

  const pts: string[] = [`${left},${top}`];
  for (const p of zone.rightBoundary) {
    pts.push(`${p.maxRightPct},${p.yPct}`);
  }
  pts.push(`${left},${bottom}`);
  return pts.join(" ");
}
