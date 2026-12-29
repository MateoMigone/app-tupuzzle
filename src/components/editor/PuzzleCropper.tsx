"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { SITE_CONFIG } from "@/config/site";
import type { PuzzleCropperCanvasProps } from "./PuzzleCropperCanvas";

const DynamicPuzzleCropperCanvas = dynamic<PuzzleCropperCanvasProps>(
  () => import("./PuzzleCropperCanvas"),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-live="polite"
        className="flex h-[min(58dvh,440px)] min-h-[280px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-surface-muted/70 p-6 text-center"
      >
        <div
          aria-hidden="true"
          className="h-8 w-8 animate-spin rounded-full border-2 border-brand/30 border-t-brand"
        />
        <p className="text-sm font-medium text-ink-muted">
          Cargando editor de imagen...
        </p>
      </div>
    ),
  },
);

export interface PuzzleCropperProps
  extends Omit<PuzzleCropperCanvasProps, "imageUrl" | "showDieCut"> {
  readonly imageUrl: string | null;
}

export function PuzzleCropper({
  imageUrl,
  overlaySvgPath,
  ...rest
}: PuzzleCropperProps) {
  const [showDieCut, setShowDieCut] = useState(true);

  if (!imageUrl) {
    return (
      <div className="flex h-[min(58dvh,440px)] min-h-[280px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface-muted/50 p-6 text-center">
        <p className="text-base font-semibold text-ink">
          Todavía no cargaste una foto
        </p>
        <p className="max-w-sm text-sm text-ink-muted">
          Subí tu imagen para encuadrarla sobre el formato del rompecabezas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <DynamicPuzzleCropperCanvas
        imageUrl={imageUrl}
        overlaySvgPath={overlaySvgPath}
        showDieCut={showDieCut}
        {...rest}
      />

      <div className="flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-ink-muted">
          {SITE_CONFIG.illustrativePreviewNotice}
        </p>

        {overlaySvgPath && (
          <button
            type="button"
            aria-pressed={showDieCut}
            onClick={() => setShowDieCut((prev) => !prev)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center self-start rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand/45 sm:self-auto"
          >
            {showDieCut ? "Ocultar líneas de troquel" : "Mostrar líneas de troquel"}
          </button>
        )}
      </div>
    </div>
  );
}
