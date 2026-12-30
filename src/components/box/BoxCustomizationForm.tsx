"use client";

import { useEffect, useId, useRef, useState } from "react";
import { getResolvedBoxFontFamily } from "@/config/fonts";
import { sanitizeBoxText } from "@/lib/validation";
import type {
  BoxCustomFieldsConfig,
  BoxCustomization,
  BoxIconPosition,
} from "@/types/product";

export interface BoxCustomizationFormProps {
  readonly config: BoxCustomFieldsConfig;
  readonly customization: BoxCustomization;
  readonly onChange: (partial: Partial<BoxCustomization>) => void;
}

const POSITION_LABELS: Readonly<Record<BoxIconPosition, string>> = {
  top: "Arriba del texto",
  bottom: "Abajo del texto",
};

export function BoxCustomizationForm({
  config,
  customization,
  onChange,
}: BoxCustomizationFormProps) {
  const textInputId = useId();
  const helperId = useId();
  const [emojiBlockedNotice, setEmojiBlockedNotice] = useState(false);
  const emojiNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (emojiNoticeTimerRef.current !== null) {
        window.clearTimeout(emojiNoticeTimerRef.current);
      }
    };
  }, []);

  const currentLength = customization.text.length;
  const remaining = Math.max(0, config.maxLength - currentLength);
  const isNearLimit = remaining <= 5;

  const clearEmojiNoticeTimer = () => {
    if (emojiNoticeTimerRef.current !== null) {
      window.clearTimeout(emojiNoticeTimerRef.current);
      emojiNoticeTimerRef.current = null;
    }
  };

  const handleTextChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const result = sanitizeBoxText(event.target.value, config.maxLength);
    if (result.hadEmojisRemoved) {
      clearEmojiNoticeTimer();
      setEmojiBlockedNotice(true);
      emojiNoticeTimerRef.current = window.setTimeout(() => {
        setEmojiBlockedNotice(false);
        emojiNoticeTimerRef.current = null;
      }, 5500);
    }
    onChange({ text: result.text });
  };

  const handleClearText = () => {
    clearEmojiNoticeTimer();
    setEmojiBlockedNotice(false);
    onChange({ text: "" });
  };

  return (
    <div className="space-y-6 rounded-3xl border border-line bg-surface p-4 shadow-xs sm:p-5">
      {/* 1. Input de frase / nombre / fecha */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={textInputId}
            className="text-sm font-semibold text-ink"
          >
            Frase, nombre o fecha (opcional)
          </label>
          <span
            aria-live="polite"
            className={`text-xs font-semibold tabular-nums ${
              isNearLimit ? "text-brand" : "text-ink-muted"
            }`}
          >
            {currentLength} / {config.maxLength}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            id={textInputId}
            type="text"
            value={customization.text}
            onChange={handleTextChange}
            maxLength={config.maxLength}
            placeholder={config.placeholder}
            autoComplete="off"
            aria-describedby={helperId}
            className="min-h-12 w-full rounded-xl border border-line bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted/65 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
          />

          {currentLength > 0 && (
            <button
              type="button"
              onClick={handleClearText}
              aria-label="Borrar texto de la caja"
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas px-3.5 text-sm font-semibold text-ink-muted transition-colors hover:border-brand/45 hover:text-ink"
            >
              Borrar
            </button>
          )}
        </div>

        <p id={helperId} className="text-xs leading-relaxed text-ink-muted">
          Se graba tal como la escribís. Si preferís la caja lisa sin texto,
          dejá este campo vacío.
        </p>

        {emojiBlockedNotice && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-amber-200 bg-[#fef3c7] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#92400e]"
          >
            Los emojis del teclado no se pueden grabar en madera y se filtraron
            automáticamente. Usá los íconos monocromáticos disponibles abajo.
          </div>
        )}
      </div>

      {/* 2. Selector de tipografía permitida */}
      <div className="space-y-2.5 border-t border-line pt-5">
        <p className="text-sm font-semibold text-ink">Tipografía</p>
        <div
          role="radiogroup"
          aria-label="Tipografía para la tapa de la caja"
          className="grid grid-cols-2 gap-2.5"
        >
          {config.allowedFonts.map((font) => {
            const isSelected = customization.fontId === font.id;
            const resolvedFamily = getResolvedBoxFontFamily(font);

            return (
              <button
                key={font.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange({ fontId: font.id })}
                className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-all ${
                  isSelected
                    ? "border-brand bg-brand-soft/75 text-ink ring-2 ring-brand/25"
                    : "border-line bg-canvas text-ink hover:border-brand/45"
                }`}
              >
                <span
                  className="text-base leading-tight"
                  style={{
                    fontFamily: resolvedFamily,
                    fontWeight: font.fontWeight,
                  }}
                >
                  {font.label}
                </span>
                <span
                  className="mt-0.5 text-[11px] text-ink-muted"
                  style={{
                    fontFamily: resolvedFamily,
                    fontWeight: font.fontWeight,
                  }}
                >
                  Aa · 2026
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Galería cerrada de íconos SVG monocromáticos */}
      <div className="space-y-3 border-t border-line pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">
            Ícono monocromático (opcional)
          </p>
          <span className="text-xs text-ink-muted">Máx. 1 ícono</span>
        </div>

        <div
          role="radiogroup"
          aria-label="Ícono opcional para la tapa de la caja"
          className="grid grid-cols-3 gap-2 sm:grid-cols-4"
        >
          <button
            type="button"
            role="radio"
            aria-checked={customization.iconId === null}
            onClick={() => onChange({ iconId: null })}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-all ${
              customization.iconId === null
                ? "border-brand bg-brand-soft/75 text-brand ring-2 ring-brand/25"
                : "border-line bg-canvas text-ink-muted hover:border-brand/45 hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs"
            >
              ✕
            </span>
            <span>Sin ícono</span>
          </button>

          {config.allowedIcons.map((icon) => {
            const isSelected = customization.iconId === icon.id;

            return (
              <button
                key={icon.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange({ iconId: icon.id })}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-all ${
                  isSelected
                    ? "border-brand bg-brand-soft/75 text-ink ring-2 ring-brand/25"
                    : "border-line bg-canvas text-ink-muted hover:border-brand/45 hover:text-ink"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={icon.svgPath}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="h-6 w-6 object-contain select-none"
                />
                <span className="truncate">{icon.label}</span>
              </button>
            );
          })}
        </div>

        {/* Posición fija del ícono (solo visible cuando hay un ícono seleccionado) */}
        {customization.iconId !== null &&
          config.allowedIconPositions.length > 1 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-ink-muted">
                Posición del ícono
              </p>
              <div
                role="radiogroup"
                aria-label="Posición del ícono respecto al texto"
                className="grid grid-cols-2 gap-2"
              >
                {config.allowedIconPositions.map((position) => {
                  const isSelected = customization.iconPosition === position;

                  return (
                    <button
                      key={position}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => onChange({ iconPosition: position })}
                      className={`inline-flex min-h-11 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors sm:text-sm ${
                        isSelected
                          ? "border-brand bg-brand text-white"
                          : "border-line bg-canvas text-ink hover:border-brand/45"
                      }`}
                    >
                      {POSITION_LABELS[position]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
