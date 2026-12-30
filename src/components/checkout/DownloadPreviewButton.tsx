"use client";

import { useEffect, useState } from "react";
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

interface GeneratedPreviewState {
  readonly dataUrl: string;
  readonly blobUrl: string;
  readonly file: File;
  readonly filename: string;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("No se pudo leer la imagen generada."));
      }
    };
    reader.onerror = () => reject(new Error("Error al leer la vista previa."));
    reader.readAsDataURL(blob);
  });
}

function isLikelyMobileOrWebView(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  return /Android|iPhone|iPad|iPod|Instagram|FBAN|FBAV|WhatsApp/i.test(ua);
}

function canUseNativeFileShare(file: File): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  try {
    return (
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

export function DownloadPreviewButton({
  product,
  orientation,
  image,
  transform,
  box,
}: DownloadPreviewButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<GeneratedPreviewState | null>(null);

  useEffect(() => {
    if (!preview) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        URL.revokeObjectURL(preview.blobUrl);
        setPreview(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [preview]);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview.blobUrl);
      }
    };
  }, [preview]);

  const closeModal = () => {
    if (preview) {
      URL.revokeObjectURL(preview.blobUrl);
      setPreview(null);
    }
  };

  const triggerBrowserDownload = (blobUrl: string, filename: string) => {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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

      const filename = `tu-puzzle-${product.pieceCount}-piezas-vista-previa.jpg`;
      const [dataUrl, blobUrl] = await Promise.all([
        blobToDataUrl(blob),
        Promise.resolve(URL.createObjectURL(blob)),
      ]);
      const file = new File([blob], filename, { type: "image/jpeg" });

      if (preview) {
        URL.revokeObjectURL(preview.blobUrl);
      }

      const nextPreview: GeneratedPreviewState = {
        dataUrl,
        blobUrl,
        file,
        filename,
      };
      setPreview(nextPreview);

      // En escritorio disparamos la descarga inmediata además de mostrar la vista previa;
      // en celular / Instagram / WhatsApp abrimos el modal con Compartir nativo + mantener presionado
      if (!isLikelyMobileOrWebView()) {
        triggerBrowserDownload(blobUrl, filename);
      }
    } catch {
      setError(
        "No pudimos generar la vista previa en este momento. Intentá nuevamente.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNativeShare = async () => {
    if (!preview || isSharing) {
      return;
    }
    setIsSharing(true);
    try {
      await navigator.share({
        files: [preview.file],
        title: `Tu Puzzle · ${product.name}`,
        text: "Mirá cómo quedó mi rompecabezas personalizado de Tu Puzzle",
      });
    } catch {
      // El usuario canceló el menú compartir o el WebView lo restringió: sigue disponible guardar manteniendo presionado
    } finally {
      setIsSharing(false);
    }
  };

  const supportsFileShare = preview ? canUseNativeFileShare(preview.file) : false;

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={!image || isGenerating}
        onClick={() => void handleDownload()}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink/50 hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
      >
        {isGenerating ? (
          <>
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink"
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
        Generá una imagen ligera con marca de agua para guardar o compartir (no
        envía ningún pedido ni email).
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-[#fee2e2] px-3 py-2 text-xs font-medium text-[#991b1b]"
        >
          {error}
        </p>
      )}

      {/* Modal de vista previa: asegura guardado/compartido real incluso en Instagram, WhatsApp y Safari/Chrome móvil */}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
          onClick={closeModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2
                id="preview-modal-title"
                className="text-base font-bold text-ink"
              >
                Tu vista previa está lista
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Cerrar vista previa"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto bg-surface-muted/60 p-4">
              {/* Usamos dataUrl para que mantener presionada la imagen funcione incluso en WebView de Instagram/WhatsApp */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.dataUrl}
                alt={`Vista previa de tu rompecabezas de ${product.name}`}
                className="mx-auto w-full max-w-sm rounded-xl border border-line bg-white shadow-xs"
              />
              <p className="mt-3 text-center text-xs leading-relaxed text-ink-muted">
                ¿Estás desde Instagram o WhatsApp? Mantené presionada la imagen
                para guardarla en tu galería, o usá los botones de abajo.
              </p>
            </div>

            <div className="flex flex-col gap-2 border-t border-line p-4 sm:flex-row sm:justify-end">
              {supportsFileShare && (
                <button
                  type="button"
                  disabled={isSharing}
                  onClick={() => void handleNativeShare()}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg bg-cta px-5 text-sm font-bold text-ink transition-colors hover:bg-cta-hover disabled:opacity-60"
                >
                  {isSharing ? "Abriendo..." : "Guardar / Compartir imagen"}
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  triggerBrowserDownload(preview.blobUrl, preview.filename)
                }
                className={`inline-flex min-h-12 items-center justify-center rounded-lg px-5 text-sm font-bold transition-colors ${
                  supportsFileShare
                    ? "border border-line bg-surface text-ink hover:border-ink/50"
                    : "bg-cta text-ink hover:bg-cta-hover"
                }`}
              >
                Descargar JPG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
