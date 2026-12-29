"use client";

import type { ResolutionStatus } from "@/types/editor";

export interface ResolutionWarningProps {
  readonly status: ResolutionStatus | null;
  readonly currentZoom: number;
}

export function ResolutionWarning({
  status,
  currentZoom,
}: ResolutionWarningProps) {
  if (!status) {
    return null;
  }

  const isZoomedIn = currentZoom > 1.15;

  if (status.severity === "ok") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 sm:text-sm"
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600"
          />
          <p className="font-medium">
            Buena calidad de imagen para este tamaño de puzzle.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-900">
          {status.effectiveDpi} DPI
        </span>
      </div>
    );
  }

  const isCritical = status.severity === "critical";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border px-4 py-3 text-sm ${
        isCritical
          ? "border-red-200 bg-[#fee2e2] text-[#991b1b]"
          : "border-amber-200 bg-[#fef3c7] text-[#92400e]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">
          {isCritical
            ? "Resolución muy baja: la impresión puede verse pixelada"
            : "Resolución por debajo de lo recomendado"}
        </p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
            isCritical
              ? "bg-red-200/80 text-[#991b1b]"
              : "bg-amber-200/80 text-[#92400e]"
          }`}
        >
          {status.effectiveDpi} DPI (mín. {status.minDpi} DPI)
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed opacity-90 sm:text-sm">
        {isZoomedIn
          ? "Al acercar demasiado el recorte baja la nitidez. Probá alejar el zoom, elegir un tamaño más chico o usar la foto original (sin pasarla por WhatsApp). Igual podés continuar si querés."
          : "La foto tiene menos píxeles de los ideales para este tamaño. Para mejor nitidez, probá subir el archivo original de tu cámara o elegir un tamaño más chico. Igual podés continuar si querés."}
      </p>
    </div>
  );
}
