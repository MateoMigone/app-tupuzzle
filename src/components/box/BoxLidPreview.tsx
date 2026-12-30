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
  const isLongText = displayText.length > 26;

  const resolvedFontFamily = selectedFont
    ? getResolvedBoxFontFamily(selectedFont)
    : undefined;

  const iconElement = selectedIcon ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={selectedIcon.svgPath}
      alt={selectedIcon.label}
      draggable={false}
      className={
        compact
          ? "h-5 w-5 shrink-0 opacity-85 mix-blend-multiply select-none"
          : "h-9 w-9 shrink-0 opacity-85 mix-blend-multiply select-none sm:h-11 sm:w-11"
      }
    />
  ) : null;

  return (
    <div className="space-y-2.5">
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-xs select-none"
        aria-label="Vista previa en vivo de la tapa de la caja de madera"
      >
        {/* Foto frontal limpia de la tapa de madera */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={config.boxBackgroundImagePath}
          alt="Tapa de caja de madera natural"
          draggable={false}
          className="pointer-events-none h-full w-full object-cover select-none"
        />

        {/* Área segura de grabado/impresión con integración sobre la veta */}
        <div
          className={`pointer-events-none absolute inset-[16%] flex flex-col items-center justify-center px-3 text-center ${
            compact ? "gap-1.5" : "gap-2.5 sm:gap-3"
          }`}
        >
          {customization.iconPosition === "top" && iconElement}

          <p
            className={`max-w-full break-words leading-snug tracking-wide text-[#2b1c10] mix-blend-multiply transition-opacity ${
              trimmedText.length > 0 ? "opacity-90" : "opacity-40"
            } ${
              compact
                ? isLongText
                  ? "text-xs sm:text-sm"
                  : "text-sm sm:text-base"
                : isLongText
                  ? "text-lg sm:text-xl md:text-2xl"
                  : "text-xl sm:text-2xl md:text-3xl"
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
          <div className="pointer-events-none absolute bottom-2.5 right-2.5">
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
