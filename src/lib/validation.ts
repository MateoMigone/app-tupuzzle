/**
 * Detecta y elimina emojis nativos de teclados móviles (incluyendo secuencias ZWJ,
 * modificadores de tono de piel, banderas regionales, keycaps y selectores de variación),
 * preservando caracteres latinos, tildes, ñ, números, fechas y signos de puntuación.
 */
const EMOJI_SEQUENCE_REGEX =
  /(?:[#*0-9]\uFE0F?\u20E3|\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*|[\u200D\uFE0F\uFE0E\u20E3])/gu;

export interface SanitizedBoxTextResult {
  readonly text: string;
  readonly hadEmojisRemoved: boolean;
  readonly wasTruncated: boolean;
}

export function containsNativeEmoji(input: string): boolean {
  EMOJI_SEQUENCE_REGEX.lastIndex = 0;
  return EMOJI_SEQUENCE_REGEX.test(input);
}

export function stripNativeEmojis(input: string): string {
  EMOJI_SEQUENCE_REGEX.lastIndex = 0;
  return input.replace(EMOJI_SEQUENCE_REGEX, "");
}

export function sanitizeBoxText(
  raw: string,
  maxLength: number,
): SanitizedBoxTextResult {
  const normalizedWhitespace = raw.replace(/[\r\n\t]+/g, " ");
  const withoutEmojis = stripNativeEmojis(normalizedWhitespace);
  const hadEmojisRemoved = withoutEmojis !== normalizedWhitespace;

  const safeMax = Math.max(0, maxLength);
  const wasTruncated = withoutEmojis.length > safeMax;
  const text = wasTruncated ? withoutEmojis.slice(0, safeMax) : withoutEmojis;

  return {
    text,
    hadEmojisRemoved,
    wasTruncated,
  };
}
