"use client";

import dynamic from "next/dynamic";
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
  extends Omit<PuzzleCropperCanvasProps, "imageUrl"> {
  readonly imageUrl: string | null;
}

export function PuzzleCropper({ imageUrl, ...rest }: PuzzleCropperProps) {
  if (!imageUrl) {
    return (
      <div className="flex h-[min(58dvh,440px)] min-h-[280px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface-muted/50 p-6 text-center">
        <p className="text-base font-semibold text-ink">
          Todavía no cargaste una foto
        </p>
        <p className="max-w-sm text-sm text-ink-muted">
          Acá vas a poder encuadrar, acercar y rotar tu imagen sobre el formato
          elegido una vez que conectemos la carga de foto.
        </p>
      </div>
    );
  }

  return <DynamicPuzzleCropperCanvas imageUrl={imageUrl} {...rest} />;
}
