"use client";

import { useCallback, useEffect, useRef } from "react";
import type { CropTransform } from "@/types/editor";

export interface EditorControlsProps {
  readonly transform: CropTransform;
  readonly minZoom?: number;
  readonly maxZoom?: number;
  readonly onTransformChange: (partial: Partial<CropTransform>) => void;
}

const ZOOM_STEP = 0.2;
const DESKTOP_ROTATE_STEP_DEG = 1;
const HOLD_INITIAL_DELAY_MS = 180;
const HOLD_REPEAT_INTERVAL_MS = 40;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizePositiveRotation(degrees: number): number {
  return ((Math.round(degrees) % 360) + 360) % 360;
}

function normalizeSignedRotation(degrees: number): number {
  const positive = normalizePositiveRotation(degrees);
  return positive > 180 ? positive - 360 : positive;
}

function formatSignedDegrees(degrees: number): string {
  const rounded = normalizeSignedRotation(degrees);
  if (rounded === 0) {
    return "0°";
  }
  return rounded > 0 ? `+${rounded}°` : `${rounded}°`;
}

export function EditorControls({
  transform,
  minZoom = 1,
  maxZoom = 4,
  onTransformChange,
}: EditorControlsProps) {
  const signedRotation = normalizeSignedRotation(transform.rotation);
  const positiveRotation = normalizePositiveRotation(transform.rotation);
  const zoomPercent = Math.round(transform.zoom * 100);
  const isAtDefault =
    transform.x === 0 &&
    transform.y === 0 &&
    Math.abs(transform.zoom - minZoom) < 0.001 &&
    signedRotation === 0;

  // Refs para sostener rotación continua fluida sin cierres obsoletos
  const currentRotationRef = useRef<number>(signedRotation);
  const holdDelayTimerRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    currentRotationRef.current = signedRotation;
  }, [signedRotation]);

  const stopContinuousRotation = useCallback(() => {
    if (holdDelayTimerRef.current !== null) {
      window.clearTimeout(holdDelayTimerRef.current);
      holdDelayTimerRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopContinuousRotation();
    };
  }, [stopContinuousRotation]);

  const applyProgressiveStep = useCallback(
    (direction: -1 | 1) => {
      const next = normalizeSignedRotation(
        currentRotationRef.current + direction * DESKTOP_ROTATE_STEP_DEG,
      );
      currentRotationRef.current = next;
      onTransformChange({ rotation: next });
    },
    [onTransformChange],
  );

  const startContinuousRotation = useCallback(
    (direction: -1 | 1) => {
      stopContinuousRotation();
      applyProgressiveStep(direction);
      holdDelayTimerRef.current = window.setTimeout(() => {
        holdIntervalRef.current = window.setInterval(() => {
          applyProgressiveStep(direction);
        }, HOLD_REPEAT_INTERVAL_MS);
      }, HOLD_INITIAL_DELAY_MS);
    },
    [applyProgressiveStep, stopContinuousRotation],
  );

  const handleProgressivePointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    direction: -1 | 1,
  ) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    startContinuousRotation(direction);
  };

  const handleProgressiveKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    direction: -1 | 1,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      applyProgressiveStep(direction);
    }
  };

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

  const handleRotationSlider = (event: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = Number.parseFloat(event.target.value);
    if (!Number.isNaN(parsed)) {
      const next = normalizeSignedRotation(parsed);
      currentRotationRef.current = next;
      onTransformChange({ rotation: next });
    }
  };

  const handleRotateLeft90 = () => {
    onTransformChange({
      rotation: normalizeSignedRotation(transform.rotation - 90),
    });
  };

  const handleRotateRight90 = () => {
    onTransformChange({
      rotation: normalizeSignedRotation(transform.rotation + 90),
    });
  };

  const handleReset = () => {
    stopContinuousRotation();
    currentRotationRef.current = 0;
    onTransformChange({
      x: 0,
      y: 0,
      zoom: minZoom,
      rotation: 0,
    });
  };

  return (
    <div
      className="space-y-3 rounded-xl border border-line bg-surface-muted/65 p-3.5 sm:p-4"
      aria-label="Controles de encuadre, zoom y rotación"
    >
      {/* Guía breve de gestos táctiles */}
      <p className="text-center text-xs font-medium text-ink-muted">
        Arrastrá la foto para encuadrar · Pellizcá con dos dedos o usá los
        controles para ajustar zoom y rotación
      </p>

      {/* Controles de zoom */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Alejar foto"
          disabled={transform.zoom <= minZoom}
          onClick={handleZoomOut}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-lg font-bold text-ink transition-colors hover:border-ink/45 disabled:cursor-not-allowed disabled:opacity-45"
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
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-lg font-bold text-ink transition-colors hover:border-ink/45 disabled:cursor-not-allowed disabled:opacity-45"
        >
          +
        </button>
      </div>

      {/* Rotación rápida de a 90° solo en vista móvil */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        <button
          type="button"
          onClick={handleRotateLeft90}
          aria-label="Rotar 90 grados a la izquierda"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-ink/45"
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
          onClick={handleRotateRight90}
          aria-label="Rotar 90 grados a la derecha"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-ink/45"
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
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink-muted transition-colors hover:border-ink/45 hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Centrar</span>
          {positiveRotation !== 0 && (
            <span className="tabular-nums text-[11px] text-brand">
              ({positiveRotation}°)
            </span>
          )}
        </button>
      </div>

      {/* Rotación progresiva en vista de escritorio */}
      <div className="hidden space-y-2 border-t border-line/80 pt-3 sm:block">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            title="Click para −1° o mantené presionado para girar continuamente"
            aria-label="Rotar progresivamente a la izquierda"
            onPointerDown={(event) => handleProgressivePointerDown(event, -1)}
            onPointerUp={stopContinuousRotation}
            onPointerCancel={stopContinuousRotation}
            onPointerLeave={stopContinuousRotation}
            onKeyDown={(event) => handleProgressiveKeyDown(event, -1)}
            className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-ink/45 active:bg-surface-muted select-none"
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
            <span>Girar</span>
          </button>

          <div className="flex flex-1 flex-col gap-1">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="puzzle-rotation-slider"
                className="font-semibold text-ink"
              >
                Rotación progresiva
              </label>
              <span className="tabular-nums font-semibold text-ink-muted">
                {formatSignedDegrees(signedRotation)}
              </span>
            </div>
            <input
              id="puzzle-rotation-slider"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={signedRotation}
              onChange={handleRotationSlider}
              aria-label="Ángulo de rotación en grados"
              className="h-11 w-full cursor-pointer touch-pan-x accent-brand"
            />
          </div>

          <button
            type="button"
            title="Click para +1° o mantené presionado para girar continuamente"
            aria-label="Rotar progresivamente a la derecha"
            onPointerDown={(event) => handleProgressivePointerDown(event, 1)}
            onPointerUp={stopContinuousRotation}
            onPointerCancel={stopContinuousRotation}
            onPointerLeave={stopContinuousRotation}
            onKeyDown={(event) => handleProgressiveKeyDown(event, 1)}
            className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-ink/45 active:bg-surface-muted select-none"
          >
            <span>Girar</span>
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
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={isAtDefault}
            aria-label="Centrar y restablecer encuadre"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:border-ink/45 hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            Centrar
          </button>
        </div>

        <p className="text-center text-[11px] text-ink-muted">
          Hacé click para girar de a 1°, mantené presionado para rotar
          continuamente o deslizá la barra.
        </p>
      </div>
    </div>
  );
}
