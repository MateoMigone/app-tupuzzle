"use client";

import { useState } from "react";
import { generateWatermarkedPreviewBlob } from "@/lib/canvas-export";
import type { CropTransform, LoadedImageAsset } from "@/types/editor";
import type {
  BoxCustomization,
  Orientation,
  ProductTemplate,
} from "@/types/product";

export interface DownloadPreviewButtonProps {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset | null;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
}

export function DownloadPreviewButton({
  product,
  orientation,
  image,
  transform,
  box,
}: DownloadPreviewButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!image || isGenerating) {
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const blob = await generateWatermarkedPreviewBlob({
        product,
        orientation,
        image,
        transform,
        box,
      });

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `tu-puzzle-${product.pieceCount}-piezas-vista-previa.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Liberar el ObjectURL tras un breve margen para que Safari/Chrome móvil complete la descarga
      window.setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 1500);
    } catch {
      setError(
        "No pudimos generar la vista previa en este momento. Intentá nuevamente.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={!image || isGenerating}
        onClick={() => void handleDownload()}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-brand/50 hover:bg-brand-soft/45 disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
      >
        {isGenerating ? (
          <>
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-brand/35 border-t-brand"
            />
            Generando vista previa...
          </>
        ) : (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              className="h-4 w-4 shrink-0"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v11m0 0-4-4m4 4 4-4M4 16.5v1.75A1.75 1.75 0 0 0 5.75 20h12.5A1.75 1.75 0 0 0 20 18.25V16.5"
              />
            </svg>
            Descargar vista previa
          </>
        )}
      </button>

      <p className="text-xs text-ink-muted">
        Descargá una imagen ligera con marca de agua para compartir (no envía
        ningún pedido ni email).
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-[#fee2e2] px-3 py-2 text-xs font-medium text-[#991b1b]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
