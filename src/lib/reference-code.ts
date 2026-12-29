import type { ReferenceCode } from "@/types/product";

/**
 * Alfabeto seguro sin caracteres visualmente ambiguos (`0`, `1`, `I`, `L`, `O`).
 */
export const SAFE_REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const REFERENCE_CODE_TIMEZONE = "America/Argentina/Buenos_Aires";

const RANDOM_SEGMENT_LENGTH = 4;
const REFERENCE_CODE_REGEX = /^TP-(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

/**
 * Formatea `DDMM` usando la zona horaria local del taller (Argentina) para que
 * coincida con la fecha comercial real independientemente del reloj UTC del servidor.
 */
export function formatDateDdMm(
  date: Date,
  timeZone: string = REFERENCE_CODE_TIMEZONE,
): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return `${day}${month}`;
}

function generateUnbiasedRandomSegment(length: number): string {
  const alphabetLength = SAFE_REFERENCE_ALPHABET.length;
  // Límite para rejection sampling sin sesgo módulo sobre bytes 0..255
  const maxValidByte = Math.floor(256 / alphabetLength) * alphabetLength;
  const randomBuffer = new Uint8Array(length * 2);

  let result = "";
  while (result.length < length) {
    globalThis.crypto.getRandomValues(randomBuffer);
    for (let i = 0; i < randomBuffer.length && result.length < length; i += 1) {
      const value = randomBuffer[i];
      if (value !== undefined && value < maxValidByte) {
        result += SAFE_REFERENCE_ALPHABET[value % alphabetLength];
      }
    }
  }
  return result;
}

/**
 * Genera un código de referencia único con formato `TP-DDMM-XXXX` (ej. `TP-2812-K4M9`).
 */
export function generateReferenceCode(now: Date = new Date()): ReferenceCode {
  const ddmm = formatDateDdMm(now);
  const suffix = generateUnbiasedRandomSegment(RANDOM_SEGMENT_LENGTH);
  return `TP-${ddmm}-${suffix}`;
}

export function isValidReferenceCode(value: string): value is ReferenceCode {
  return REFERENCE_CODE_REGEX.test(value);
}
