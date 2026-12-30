"use client";

import { getResolvedBoxFontFamily } from "@/config/fonts";
import { SITE_CONFIG } from "@/config/site";
import type {
  BoxCustomFieldsConfig,
  BoxCustomization,
} from "@/types/product";

export interface BoxLidPreviewProps {
  readonly config: BoxCustomFieldsConfig;
  readonly customization: BoxCustomization;
  readonly compact?: boolean;
}

export function BoxLidPreview({
  config,
  customization,
  compact = false,
}: BoxLidPreviewProps) {
  const selectedFont =
    config.allowedFonts.find((font) => font.id === customization.fontId) ??
    config.allowedFonts[0];

  const selectedIcon = customization.iconId
    ? (config.allowedIcons.find((icon) => icon.id === customization.iconId) ??
      null)
    : null;

  const trimmedText = customization.text.trim();
  const hasContent = trimmedText.length > 0 || selectedIcon !== null;
  const displayText = trimmedText.length > 0 ? trimmedText : config.placeholder;
  const isLongText = displayText.length > 24;

  const resolvedFontFamily = selectedFont
    ? getResolvedBoxFontFamily(selectedFont)
    : undefined;

  const { leftPct, topPct, widthPct, heightPct } = config.engravingSafeZone;

  const iconElement = selectedIcon ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={selectedIcon.svgPath}
      alt={selectedIcon.label}
      draggable={false}
      className={
        compact
          ? "h-4 w-4 shrink-0 opacity-85 mix-blend-multiply select-none"
          : "h-7 w-7 shrink-0 opacity-85 mix-blend-multiply select-none sm:h-9 sm:w-9"
      }
    />
  ) : null;

  return (
    <div className="space-y-2.5">
      <div
        className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-xs select-none"
        style={{ aspectRatio: String(config.boxAspectRatio) }}
        aria-label="Vista previa en vivo de la tapa de la caja de madera"
      >
        {/* Tapa frontal de madera (proporción real 1:1 con corazón y logo Tu Puzzle) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={config.boxBackgroundImagePath}
          alt="Tapa de caja de madera Tu Puzzle"
          draggable={false}
          className="pointer-events-none h-full w-full object-cover select-none"
        />

        {/* Área segura de grabado (zona superior izquierda libre de onda, corazón y logo) */}
        <div
          className={`pointer-events-none absolute flex flex-col items-center justify-center px-2 text-center ${
            compact ? "gap-1" : "gap-1.5 sm:gap-2"
          }`}
          style={{
            left: `${leftPct}%`,
            top: `${topPct}%`,
            width: `${widthPct}%`,
            height: `${heightPct}%`,
          }}
        >
          {customization.iconPosition === "top" && iconElement}

          <p
            className={`max-w-full break-words leading-snug tracking-wide text-[#2b1c10] mix-blend-multiply transition-opacity ${
              trimmedText.length > 0 ? "opacity-90" : "opacity-40"
            } ${
              compact
                ? isLongText
                  ? "text-[9px] sm:text-[10px]"
                  : "text-[10px] sm:text-xs"
                : isLongText
                  ? "text-sm sm:text-base md:text-lg"
                  : "text-base sm:text-lg md:text-xl"
            }`}
            style={{
              fontFamily: resolvedFontFamily,
              fontWeight: selectedFont?.fontWeight ?? 600,
            }}
          >
            {displayText}
          </p>

          {customization.iconPosition === "bottom" && iconElement}
        </div>

        {/* Etiqueta discreta del estado de personalización */}
        {!compact && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5">
            <span className="rounded-full bg-ink/70 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
              {hasContent ? "Tapa personalizada" : "Sin dedicatoria aún"}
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
