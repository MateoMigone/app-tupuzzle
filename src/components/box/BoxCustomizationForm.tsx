"use client";

import { useId, useState } from "react";
import { sanitizeBoxText } from "@/lib/validation";
import type {
  BoxCustomFieldsConfig,
  BoxCustomization,
} from "@/types/product";

export interface BoxCustomizationFormProps {
  readonly config: BoxCustomFieldsConfig;
  readonly customization: BoxCustomization;
  readonly onChange: (partial: Partial<BoxCustomization>) => void;
}

export function BoxCustomizationForm({
  config,
  customization,
  onChange,
}: BoxCustomizationFormProps) {
  const textInputId = useId();
  const helperId = useId();
  const [emojiBlockedNotice, setEmojiBlockedNotice] = useState(false);

  const currentLength = customization.text.length;
  const remaining = Math.max(0, config.maxLength - currentLength);
  const isNearLimit = remaining <= 5;

  const handleTextChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const result = sanitizeBoxText(event.target.value, config.maxLength);
    setEmojiBlockedNotice(result.hadEmojisRemoved);
    onChange({ text: result.text });
  };

  const handleClearText = () => {
    setEmojiBlockedNotice(false);
    onChange({ text: "" });
  };

  return (
    <div className="space-y-5 rounded-3xl border border-line bg-surface p-4 shadow-xs sm:p-5">
      {/* Input de frase / nombre / fecha */}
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
            automáticamente. Usá los íconos monocromáticos disponibles de Tu
            Puzzle.
          </div>
        )}
      </div>
    </div>
  );
}
