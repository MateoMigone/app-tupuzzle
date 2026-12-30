"use client";

import type { Orientation } from "@/types/product";

export interface DieCutOverlayProps {
  readonly svgPath: string;
  readonly orientation: Orientation;
  readonly nativeOrientation?: Orientation;
  readonly cropWidth: number;
  readonly cropHeight: number;
}

/**
 * Capa puramente visual del troquel del rompecabezas sobre el área de recorte.
 * Rota 90° únicamente cuando la orientación elegida difiere de la orientación nativa del SVG.
 * Nunca bloquea gestos táctiles (`pointer-events-none`) ni se exporta en el archivo final.
 */
export function DieCutOverlay({
  svgPath,
  orientation,
  nativeOrientation = "portrait",
  cropWidth,
  cropHeight,
}: DieCutOverlayProps) {
  if (cropWidth <= 0 || cropHeight <= 0) {
    return null;
  }

  const shouldRotate = orientation !== nativeOrientation;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 overflow-hidden select-none"
      style={{
        width: `${cropWidth}px`,
        height: `${cropHeight}px`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={svgPath}
        alt=""
        draggable={false}
        className={
          shouldRotate
            ? "pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 object-fill opacity-90 drop-shadow-[0_0_1px_rgba(0,0,0,0.75)] select-none"
            : "pointer-events-none h-full w-full object-fill opacity-90 drop-shadow-[0_0_1px_rgba(0,0,0,0.75)] select-none"
        }
        style={
          shouldRotate
            ? {
                width: `${cropHeight}px`,
                height: `${cropWidth}px`,
                maxWidth: "none",
                maxHeight: "none",
              }
            : undefined
        }
      />
    </div>
  );
}
