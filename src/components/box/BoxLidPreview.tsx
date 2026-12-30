"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { getResolvedBoxFontFamily } from "@/config/fonts";
import { SITE_CONFIG } from "@/config/site";
import {
  BOX_LID_METRICS,
  buildSafeZonePolygonPoints,
  clampAbsoluteToNormalizedPosition,
  resolveBoxElementRectPct,
} from "@/lib/box-geometry";
import type {
  BoxCustomFieldsConfig,
  BoxCustomization,
} from "@/types/product";

export interface BoxLidPreviewProps {
  readonly config: BoxCustomFieldsConfig;
  readonly customization: BoxCustomization;
  readonly compact?: boolean;
  readonly onChange?: (partial: Partial<BoxCustomization>) => void;
}

type DragTarget = "text" | "icon";

interface ElementSizePct {
  readonly widthPct: number;
  readonly heightPct: number;
}

interface DragSession {
  readonly target: DragTarget;
  readonly pointerId: number;
  readonly startClientX: number;
  readonly startClientY: number;
  readonly startLeftPct: number;
  readonly startTopPct: number;
  readonly lidWidthPx: number;
  readonly lidHeightPx: number;
  readonly elWidthPct: number;
  readonly elHeightPct: number;
}

const DEFAULT_LID_WIDTH_PX = 400;
const DEFAULT_TEXT_SIZE_PCT: ElementSizePct = { widthPct: 40, heightPct: 8 };
const DEFAULT_ICON_SIZE_PCT: ElementSizePct = {
  widthPct: BOX_LID_METRICS.iconSizeRatio * 100,
  heightPct: BOX_LID_METRICS.iconSizeRatio * 100,
};

export function BoxLidPreview({
  config,
  customization,
  compact = false,
  onChange,
}: BoxLidPreviewProps) {
  const lidRef = useRef<HTMLDivElement | null>(null);
  const textElRef = useRef<HTMLDivElement | null>(null);
  const iconElRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);

  const [activeDrag, setActiveDrag] = useState<DragTarget | null>(null);
  const [lidWidthPx, setLidWidthPx] = useState<number>(DEFAULT_LID_WIDTH_PX);
  const [textSizePct, setTextSizePct] = useState<ElementSizePct>(
    DEFAULT_TEXT_SIZE_PCT,
  );
  const [iconSizePct, setIconSizePct] = useState<ElementSizePct>(
    DEFAULT_ICON_SIZE_PCT,
  );

  const isInteractive = !compact && typeof onChange === "function";

  const selectedFont =
    config.allowedFonts.find((font) => font.id === customization.fontId) ??
    config.allowedFonts[0];

  const selectedIcon = customization.iconId
    ? (config.allowedIcons.find((icon) => icon.id === customization.iconId) ??
      null)
    : null;

  const trimmedText = customization.text.trim();
  const showPlaceholder = trimmedText.length === 0 && !compact;
  const displayText =
    trimmedText.length > 0
      ? trimmedText
      : showPlaceholder
        ? config.placeholder
        : "";
  const isLongText = displayText.length > BOX_LID_METRICS.longTextThreshold;

  const resolvedFontFamily = selectedFont
    ? getResolvedBoxFontFamily(selectedFont)
    : undefined;

  // Escala tipográfica y de ícono estrictamente proporcional al ancho real de la tapa
  // (idéntica a `renderBoxLidCanvas` en `src/lib/canvas-export.ts` para paridad 1:1 en todos los dispositivos)
  const fontSizePx =
    lidWidthPx *
    (isLongText
      ? BOX_LID_METRICS.longTextFontRatio
      : BOX_LID_METRICS.shortTextFontRatio);
  const lineHeightPx = fontSizePx * BOX_LID_METRICS.lineHeightMultiplier;
  const iconSizePx = lidWidthPx * BOX_LID_METRICS.iconSizeRatio;

  // Medir ancho real de la tapa y cajas reales de frase/dibujo en % para acotar 1:1 al corte diagonal
  useLayoutEffect(() => {
    const lidEl = lidRef.current;
    if (!lidEl) {
      return;
    }

    const measure = () => {
      const lidRect = lidEl.getBoundingClientRect();
      if (lidRect.width <= 0 || lidRect.height <= 0) {
        return;
      }

      setLidWidthPx((prev) =>
        Math.abs(prev - lidRect.width) < 0.5 ? prev : lidRect.width,
      );

      if (textElRef.current) {
        const tRect = textElRef.current.getBoundingClientRect();
        const nextW = Math.min(
          BOX_LID_METRICS.maxTextWidthPct,
          (tRect.width / lidRect.width) * 100,
        );
        const nextH = Math.min(60, (tRect.height / lidRect.height) * 100);
        setTextSizePct((prev) =>
          Math.abs(prev.widthPct - nextW) < 0.2 &&
          Math.abs(prev.heightPct - nextH) < 0.2
            ? prev
            : { widthPct: nextW, heightPct: nextH },
        );
      }

      if (iconElRef.current) {
        const iRect = iconElRef.current.getBoundingClientRect();
        const nextW = Math.min(20, (iRect.width / lidRect.width) * 100);
        const nextH = Math.min(20, (iRect.height / lidRect.height) * 100);
        setIconSizePct((prev) =>
          Math.abs(prev.widthPct - nextW) < 0.2 &&
          Math.abs(prev.heightPct - nextH) < 0.2
            ? prev
            : { widthPct: nextW, heightPct: nextH },
        );
      }
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(lidEl);
    if (textElRef.current) {
      observer.observe(textElRef.current);
    }
    if (iconElRef.current) {
      observer.observe(iconElRef.current);
    }
    return () => observer.disconnect();
  }, [displayText, customization.fontId, customization.iconId, compact, lidWidthPx]);

  const zone = config.engravingSafeZone;
  const textRect = resolveBoxElementRectPct(
    zone,
    customization.textPosition,
    textSizePct.widthPct,
    textSizePct.heightPct,
  );
  const iconRect = resolveBoxElementRectPct(
    zone,
    customization.iconCoords,
    iconSizePct.widthPct,
    iconSizePct.heightPct,
  );

  const polygonPoints = buildSafeZonePolygonPoints(zone);

  const handleElementPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
    target: DragTarget,
  ) => {
    if (!isInteractive || event.button !== 0) {
      return;
    }

    const lidEl = lidRef.current;
    if (!lidEl) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const lidRect = lidEl.getBoundingClientRect();
    const itemRect = event.currentTarget.getBoundingClientRect();
    const elWidthPct = (itemRect.width / lidRect.width) * 100;
    const elHeightPct = (itemRect.height / lidRect.height) * 100;
    const startRect = target === "text" ? textRect : iconRect;

    dragSessionRef.current = {
      target,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLeftPct: startRect.leftPct,
      startTopPct: startRect.topPct,
      lidWidthPx: Math.max(1, lidRect.width),
      lidHeightPx: Math.max(1, lidRect.height),
      elWidthPct,
      elHeightPct,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
    setActiveDrag(target);
  };

  const handleElementPointerMove = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId || !onChange) {
      return;
    }

    event.preventDefault();
    const deltaLeftPct =
      ((event.clientX - session.startClientX) / session.lidWidthPx) * 100;
    const deltaTopPct =
      ((event.clientY - session.startClientY) / session.lidHeightPx) * 100;

    const nextNormalized = clampAbsoluteToNormalizedPosition(
      zone,
      session.startLeftPct + deltaLeftPct,
      session.startTopPct + deltaTopPct,
      session.elWidthPct,
      session.elHeightPct,
    );

    if (session.target === "text") {
      onChange({ textPosition: nextNormalized });
    } else {
      onChange({ iconCoords: nextNormalized });
    }
  };

  const handleElementPointerEnd = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragSessionRef.current = null;
    setActiveDrag(null);
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={lidRef}
        className="group relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-xs select-none"
        style={{ aspectRatio: String(config.boxAspectRatio) }}
        aria-label="Vista previa en vivo de la tapa de la caja de madera"
      >
        {/* Tapa frontal de madera (proporción real 1:1 con apertura diagonal, corazón y logo) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={config.boxBackgroundImagePath}
          alt="Tapa de caja de madera Tu Puzzle"
          draggable={false}
          className="pointer-events-none h-full w-full object-cover select-none"
        />

        {/* Contorno exacto de la mitad izquierda que surge del corte diagonal y el corazón */}
        {isInteractive && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon
              points={polygonPoints}
              vectorEffect="non-scaling-stroke"
              strokeDasharray="5 4"
              strokeWidth={activeDrag ? 1.8 : 1.2}
              className={
                activeDrag
                  ? "fill-cta/14 stroke-ink/60 transition-all"
                  : "fill-transparent stroke-ink/25 transition-all group-hover:fill-cta/8 group-hover:stroke-ink/45"
              }
            />
          </svg>
        )}

        {/* Frase arrastrable libremente dentro de la mitad izquierda diagonal */}
        {displayText.length > 0 && (
          <div
            ref={textElRef}
            role={isInteractive ? "group" : undefined}
            aria-label={
              isInteractive
                ? "Mover posición de la frase en la mitad izquierda de la tapa"
                : undefined
            }
            onPointerDown={(event) => handleElementPointerDown(event, "text")}
            onPointerMove={handleElementPointerMove}
            onPointerUp={handleElementPointerEnd}
            onPointerCancel={handleElementPointerEnd}
            className={`absolute text-center ${
              isInteractive
                ? `touch-none select-none rounded-md transition-shadow ${
                    activeDrag === "text"
                      ? "z-20 cursor-grabbing bg-white/30 ring-2 ring-ink/55 ring-offset-2 ring-offset-transparent"
                      : "z-10 cursor-grab hover:bg-white/20 hover:ring-1 hover:ring-ink/35 hover:ring-offset-2 hover:ring-offset-transparent"
                  }`
                : "pointer-events-none"
            }`}
            style={{
              left: `${textRect.leftPct}%`,
              top: `${textRect.topPct}%`,
              width: "max-content",
              maxWidth: `${BOX_LID_METRICS.maxTextWidthPct}%`,
            }}
          >
            <p
              className={`break-words text-[#2b1c10] mix-blend-multiply transition-opacity ${
                trimmedText.length > 0 ? "opacity-90" : "opacity-40"
              }`}
              style={{
                fontFamily: resolvedFontFamily,
                fontWeight: selectedFont?.fontWeight ?? 600,
                fontSize: `${fontSizePx}px`,
                lineHeight: `${lineHeightPx}px`,
              }}
            >
              {displayText}
            </p>
          </div>
        )}

        {/* Dibujo monocromático arrastrable independientemente dentro de la mitad izquierda */}
        {selectedIcon && (
          <div
            ref={iconElRef}
            role={isInteractive ? "group" : undefined}
            aria-label={
              isInteractive
                ? "Mover posición del dibujo en la mitad izquierda de la tapa"
                : undefined
            }
            onPointerDown={(event) => handleElementPointerDown(event, "icon")}
            onPointerMove={handleElementPointerMove}
            onPointerUp={handleElementPointerEnd}
            onPointerCancel={handleElementPointerEnd}
            className={`absolute flex items-center justify-center ${
              isInteractive
                ? `touch-none select-none rounded-md transition-shadow ${
                    activeDrag === "icon"
                      ? "z-20 cursor-grabbing bg-white/30 ring-2 ring-ink/55 ring-offset-2 ring-offset-transparent"
                      : "z-10 cursor-grab hover:bg-white/20 hover:ring-1 hover:ring-ink/35 hover:ring-offset-2 hover:ring-offset-transparent"
                  }`
                : "pointer-events-none"
            }`}
            style={{
              left: `${iconRect.leftPct}%`,
              top: `${iconRect.topPct}%`,
              width: `${iconSizePx}px`,
              height: `${iconSizePx}px`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selectedIcon.svgPath}
              alt={selectedIcon.label}
              draggable={false}
              className="h-full w-full shrink-0 opacity-85 mix-blend-multiply select-none"
            />
          </div>
        )}

        {/* Etiqueta discreta del estado interactivo */}
        {!compact && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5">
            <span className="rounded-full bg-ink/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
              {activeDrag === "text"
                ? "Moviendo frase en la mitad izquierda..."
                : activeDrag === "icon"
                  ? "Moviendo dibujo en la mitad izquierda..."
                  : isInteractive
                    ? "Arrastrá la frase o el dibujo dentro de la mitad izquierda"
                    : trimmedText.length > 0 || selectedIcon
                      ? "Tapa personalizada"
                      : "Sin dedicatoria aún"}
            </span>
          </div>
        )}
      </div>

      {!compact && (
        <p className="px-1 text-xs leading-relaxed text-ink-muted">
          {SITE_CONFIG.illustrativePreviewNotice}
        </p>
      )}
    </div>
  );
}
