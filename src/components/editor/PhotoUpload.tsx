"use client";

import { useCallback, useId, useRef, useState } from "react";
import { ACCEPTED_IMAGE_MIME_TYPES } from "@/lib/exif";
import type { LoadedImageAsset } from "@/types/editor";

export interface PhotoUploadProps {
  readonly image: LoadedImageAsset | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly onFileSelect: (file: File | null) => Promise<void>;
  readonly onClearImage: () => void;
}

const ACCEPT_ATTR = ACCEPTED_IMAGE_MIME_TYPES.join(",");

function formatFileSizeMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function PhotoUpload({
  image,
  isLoading,
  error,
  onFileSelect,
  onClearImage,
}: PhotoUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = useCallback(() => {
    if (isLoading) {
      return;
    }
    inputRef.current?.click();
  }, [isLoading]);

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFile = event.target.files?.[0] ?? null;
      // Permitir volver a elegir el mismo archivo si el usuario lo desea
      event.target.value = "";
      void onFileSelect(selectedFile);
    },
    [onFileSelect],
  );

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!isLoading) {
        setIsDragging(true);
      }
    },
    [isLoading],
  );

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);
      if (isLoading) {
        return;
      }
      const droppedFile = event.dataTransfer.files?.[0] ?? null;
      void onFileSelect(droppedFile);
    },
    [isLoading, onFileSelect],
  );

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT_ATTR}
        disabled={isLoading}
        onChange={handleInputChange}
        className="sr-only"
      />

      {!image ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex min-h-[260px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? "border-brand bg-brand-soft/60"
              : "border-line bg-surface-muted/45"
          }`}
        >
          <div
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-6 w-6"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 16V4m0 0-4 4m4-4 4 4M4 16.5v1.75A1.75 1.75 0 0 0 5.75 20h12.5A1.75 1.75 0 0 0 20 18.25V16.5"
              />
            </svg>
          </div>

          <h2 className="mt-4 text-base font-bold text-ink sm:text-lg">
            Subí tu foto favorita
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">
            Elegí la imagen original desde tu galería (sin pasarla por WhatsApp)
            para mantener la mejor calidad de impresión.
          </p>

          <button
            type="button"
            disabled={isLoading}
            onClick={openPicker}
            className="mt-5 inline-flex min-h-12 min-w-44 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
                Cargando foto...
              </>
            ) : (
              "Elegir foto del dispositivo"
            )}
          </button>

          <p className="mt-3 text-xs text-ink-muted">
            Formatos JPG, PNG o WebP · Hasta 25 MB
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-canvas p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {image.originalFile.name}
            </p>
            <p className="text-xs text-ink-muted">
              {image.naturalWidth} × {image.naturalHeight} px ·{" "}
              {formatFileSizeMb(image.fileSizeBytes)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={openPicker}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand/45 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {isLoading ? "Cargando..." : "Cambiar foto"}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={onClearImage}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:border-red-300 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              Quitar
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-[#fee2e2] px-4 py-3 text-sm font-medium text-[#991b1b]"
        >
          {error}
        </div>
      )}
    </div>
  );
}
