"use client";

import type { CropTransform } from "@/types/editor";

export interface EditorControlsProps {
  readonly transform: CropTransform;
  readonly minZoom?: number;
  readonly maxZoom?: number;
  readonly onTransformChange: (partial: Partial<CropTransform>) => void;
}

const ZOOM_STEP = 0.2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeRotation(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function EditorControls({
  transform,
  minZoom = 1,
  maxZoom = 4,
  onTransformChange,
}: EditorControlsProps) {
  const normalizedRotation = normalizeRotation(transform.rotation);
  const zoomPercent = Math.round(transform.zoom * 100);
  const isAtDefault =
    transform.x === 0 &&
    transform.y === 0 &&
    Math.abs(transform.zoom - minZoom) < 0.001 &&
    normalizedRotation === 0;

  const handleZoomOut = () => {
    const nextZoom = Number(
      clamp(transform.zoom - ZOOM_STEP, minZoom, maxZoom).toFixed(2),
    );
    onTransformChange({ zoom: nextZoom });
  };

  const handleZoomIn = () => {
    const nextZoom = Number(
      clamp(transform.zoom + ZOOM_STEP, minZoom, maxZoom).toFixed(2),
    );
    onTransformChange({ zoom: nextZoom });
  };

  const handleZoomSlider = (event: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = Number.parseFloat(event.target.value);
    if (!Number.isNaN(parsed)) {
      onTransformChange({ zoom: clamp(parsed, minZoom, maxZoom) });
    }
  };

  const handleRotateLeft = () => {
    onTransformChange({
      rotation: normalizeRotation(transform.rotation - 90),
    });
  };

  const handleRotateRight = () => {
    onTransformChange({
      rotation: normalizeRotation(transform.rotation + 90),
    });
  };

  const handleReset = () => {
    onTransformChange({
      x: 0,
      y: 0,
      zoom: minZoom,
      rotation: 0,
    });
  };

  return (
    <div
      className="space-y-3 rounded-2xl border border-line bg-canvas p-3.5 sm:p-4"
      aria-label="Controles de encuadre, zoom y rotación"
    >
      {/* Guía breve de gestos táctiles */}
      <p className="text-center text-xs font-medium text-ink-muted">
        Arrastrá la foto para encuadrar · Pellizcá con dos dedos o usá los
        controles para hacer zoom
      </p>

      {/* Controles de zoom */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Alejar foto"
          disabled={transform.zoom <= minZoom}
          onClick={handleZoomOut}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-lg font-bold text-ink transition-colors hover:border-brand/50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          −
        </button>

        <div className="flex flex-1 flex-col gap-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="puzzle-zoom-slider" className="font-semibold text-ink">
              Zoom
            </label>
            <span className="tabular-nums font-medium text-ink-muted">
              {zoomPercent}%
            </span>
          </div>
          <input
            id="puzzle-zoom-slider"
            type="range"
            min={minZoom}
            max={maxZoom}
            step={0.05}
            value={transform.zoom}
            onChange={handleZoomSlider}
            aria-label="Nivel de zoom"
            className="h-11 w-full cursor-pointer touch-pan-x accent-brand"
          />
        </div>

        <button
          type="button"
          aria-label="Acercar foto"
          disabled={transform.zoom >= maxZoom}
          onClick={handleZoomIn}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-lg font-bold text-ink transition-colors hover:border-brand/50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          +
        </button>
      </div>

      {/* Controles de rotación y centrado */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleRotateLeft}
          aria-label="Rotar 90 grados a la izquierda"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-brand/50 sm:text-sm"
        >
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
              d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"
            />
          </svg>
          <span>−90°</span>
        </button>

        <button
          type="button"
          onClick={handleRotateRight}
          aria-label="Rotar 90 grados a la derecha"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-brand/50 sm:text-sm"
        >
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
              d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13"
            />
          </svg>
          <span>+90°</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          disabled={isAtDefault}
          aria-label="Centrar y restablecer encuadre"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-xs font-semibold text-ink-muted transition-colors hover:border-brand/50 hover:text-ink disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
        >
          <span>Centrar</span>
          {normalizedRotation !== 0 && (
            <span className="tabular-nums text-[11px] text-brand">
              ({normalizedRotation}°)
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
