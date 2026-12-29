export interface PrintExportAttempt {
  readonly targetDpi: number;
  readonly quality: number;
}

/**
 * Margen reservado para el JSON `metadata` y cabeceras `multipart/form-data`
 * (real < 5 KB; reservamos 24 KB para margen seguro).
 */
export const ESTIMATED_MULTIPART_OVERHEAD_BYTES = 24 * 1024;

/**
 * Genera la escalera determinista de exportación JPEG para respetar calidad de imprenta
 * (`0.95` -> `0.92` a 300 DPI) con salvaguardas excepcionales si la foto supera el presupuesto.
 */
export function buildPrintExportAttempts(
  baseTargetDpi: number,
): readonly PrintExportAttempt[] {
  const safeBaseDpi = Math.max(150, Math.round(baseTargetDpi));
  const fallbackDpi1 = Math.min(safeBaseDpi, 250);
  const fallbackDpi2 = Math.min(safeBaseDpi, 220);

  return [
    { targetDpi: safeBaseDpi, quality: 0.95 },
    { targetDpi: safeBaseDpi, quality: 0.92 },
    { targetDpi: fallbackDpi1, quality: 0.92 },
    { targetDpi: fallbackDpi2, quality: 0.88 },
  ];
}

export interface PayloadBudgetCheck {
  readonly fits: boolean;
  readonly totalBytes: number;
  readonly maxBytes: number;
  readonly printBytesBudget: number;
}

export function evaluatePayloadBudget(
  printImageBytes: number,
  boxPreviewBytes: number,
  maxPayloadBytes: number,
  overheadBytes: number = ESTIMATED_MULTIPART_OVERHEAD_BYTES,
): PayloadBudgetCheck {
  const totalBytes = printImageBytes + boxPreviewBytes + overheadBytes;
  const printBytesBudget = Math.max(0, maxPayloadBytes - boxPreviewBytes - overheadBytes);

  return {
    fits: totalBytes <= maxPayloadBytes,
    totalBytes,
    maxBytes: maxPayloadBytes,
    printBytesBudget,
  };
}
