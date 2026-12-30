import type { CustomerInfo } from "@/types/product";

/**
 * Detecta y elimina emojis nativos de teclados móviles (incluyendo secuencias ZWJ,
 * modificadores de tono de piel, banderas regionales, keycaps y selectores de variación),
 * preservando caracteres latinos, tildes, ñ, números, fechas y signos de puntuación.
 */
const EMOJI_SEQUENCE_REGEX =
  /(?:[#*0-9]\uFE0F?\u20E3|\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*|[\u200D\uFE0F\uFE0E\u20E3])/gu;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INSTAGRAM_HANDLE_REGEX = /^@[a-zA-Z0-9._]{1,30}$/;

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
  const cleaned = hadEmojisRemoved
    ? withoutEmojis.replace(/ {2,}/g, " ")
    : withoutEmojis;

  const safeMax = Math.max(0, maxLength);
  const wasTruncated = cleaned.length > safeMax;
  const text = wasTruncated ? cleaned.slice(0, safeMax) : cleaned;

  return {
    text,
    hadEmojisRemoved,
    wasTruncated,
  };
}

export function normalizeInstagramHandle(raw?: string): string | undefined {
  if (!raw) {
    return undefined;
  }
  const cleaned = raw.trim().replace(/^@+/, "");
  if (cleaned.length === 0) {
    return undefined;
  }
  return `@${cleaned}`;
}

export type CustomerFieldName = keyof CustomerInfo;
export type CustomerFieldErrors = Partial<Record<CustomerFieldName, string>>;

export type CustomerValidationResult =
  | { readonly ok: true; readonly data: CustomerInfo }
  | { readonly ok: false; readonly fieldErrors: CustomerFieldErrors };

export function validateCustomerInfo(
  input: CustomerInfo,
): CustomerValidationResult {
  const fieldErrors: CustomerFieldErrors = {};

  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  if (fullName.length < 2) {
    fieldErrors.fullName = "Ingresá tu nombre y apellido.";
  } else if (fullName.length > 100) {
    fieldErrors.fullName = "El nombre no puede superar los 100 caracteres.";
  }

  const email = input.email.trim().toLowerCase();
  if (email.length === 0 || !EMAIL_REGEX.test(email) || email.length > 160) {
    fieldErrors.email = "Ingresá un email válido (ej. nombre@correo.com).";
  }

  const whatsapp = input.whatsapp.trim();
  const whatsappDigits = whatsapp.replace(/\D/g, "");
  if (whatsappDigits.length < 8 || whatsappDigits.length > 16) {
    fieldErrors.whatsapp =
      "Ingresá un WhatsApp válido con código de área (entre 8 y 16 dígitos).";
  }

  const instagramHandle = normalizeInstagramHandle(input.instagramHandle);
  if (
    instagramHandle !== undefined &&
    !INSTAGRAM_HANDLE_REGEX.test(instagramHandle)
  ) {
    fieldErrors.instagramHandle =
      "Ingresá un @usuario de Instagram válido (letras, números, puntos o guiones bajos).";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      fullName,
      email,
      whatsapp,
      ...(instagramHandle ? { instagramHandle } : {}),
    },
  };
}

/**
 * Verifica los primeros 3 bytes de un archivo binario para confirmar que sea JPEG real (`FF D8 FF`).
 */
export function isJpegMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}
