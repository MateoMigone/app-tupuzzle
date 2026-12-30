import { NextResponse } from "next/server";
import { getProductById } from "@/config/products";
import { SITE_CONFIG } from "@/config/site";
import { generateReferenceCode } from "@/lib/reference-code";
import {
  isJpegMagicBytes,
  sanitizeBoxText,
  validateCustomerInfo,
} from "@/lib/validation";
import { buildWhatsappOrderUrl } from "@/lib/whatsapp";
import { getOrderEmailService } from "@/services/email";
import type {
  BoxElementPosition,
  BoxIconPosition,
  CustomerInfo,
  OrderErrorCode,
  OrderErrorResponse,
  OrderMetadata,
  OrderSuccessResponse,
  Orientation,
} from "@/types/product";

function errorResponse(
  status: number,
  code: OrderErrorCode,
  message: string,
  fieldErrors?: Readonly<Record<string, string>>,
): NextResponse<OrderErrorResponse> {
  return NextResponse.json(
    {
      ok: false,
      code,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
    },
    { status },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOrientation(value: unknown): Orientation | null {
  if (value === "landscape" || value === "portrait") {
    return value;
  }
  return null;
}

function parseIconPosition(value: unknown): BoxIconPosition | null {
  if (value === "top" || value === "bottom") {
    return value;
  }
  return null;
}

function parsePositiveFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  return fallback;
}

function parseBoxPosition(
  value: unknown,
  fallback: BoxElementPosition,
): BoxElementPosition {
  if (!isRecord(value)) {
    return fallback;
  }
  const rawX = typeof value.x === "number" && Number.isFinite(value.x) ? value.x : fallback.x;
  const rawY = typeof value.y === "number" && Number.isFinite(value.y) ? value.y : fallback.y;
  return {
    x: Math.min(100, Math.max(0, Math.round(rawX * 10) / 10)),
    y: Math.min(100, Math.max(0, Math.round(rawY * 10) / 10)),
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Validación temprana de Content-Length respecto al límite de Vercel (4.5 MB)
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (
      !Number.isNaN(declaredLength) &&
      declaredLength > SITE_CONFIG.maxServerPayloadBytes
    ) {
      return errorResponse(
        413,
        "PAYLOAD_TOO_LARGE",
        "El archivo supera el tamaño máximo permitido para envío. Probá con otra foto.",
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "No pudimos procesar los datos enviados. Verificá tu conexión e intentá nuevamente.",
    );
  }

  const rawMetadata = formData.get("metadata");
  const printImageEntry = formData.get("printImage");
  const boxPreviewEntry = formData.get("boxPreviewImage");

  if (typeof rawMetadata !== "string") {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Faltan los datos del pedido.",
    );
  }

  if (!(printImageEntry instanceof File) || !(boxPreviewEntry instanceof File)) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Faltan las imágenes del diseño o de la tapa de la caja.",
    );
  }

  // 2. Validación estricta de peso real recibido
  const metadataBytes = Buffer.byteLength(rawMetadata, "utf8");
  const totalBytes =
    metadataBytes + printImageEntry.size + boxPreviewEntry.size;

  if (printImageEntry.size === 0 || boxPreviewEntry.size === 0) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Una de las imágenes adjuntas está vacía. Volvé a intentarlo.",
    );
  }

  if (totalBytes > SITE_CONFIG.maxServerPayloadBytes) {
    return errorResponse(
      413,
      "PAYLOAD_TOO_LARGE",
      "El envío supera el límite máximo permitido (4.2 MB). Probá con una foto menos pesada.",
    );
  }

  // 3. Parseo y validación estricta de metadata
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawMetadata);
  } catch {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "El formato de los datos del pedido es inválido.",
    );
  }

  if (!isRecord(parsedJson)) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Estructura de datos de pedido inválida.",
    );
  }

  const productId =
    typeof parsedJson.productId === "string" ? parsedJson.productId : "";
  const product = getProductById(productId);
  if (!product) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "El tamaño de rompecabezas seleccionado no es válido.",
    );
  }

  const orientation = parseOrientation(parsedJson.orientation);
  if (!orientation) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "La orientación del rompecabezas no es válida.",
    );
  }

  if (!isRecord(parsedJson.box) || !isRecord(parsedJson.customer)) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Faltan los datos de personalización de la caja o del cliente.",
    );
  }

  const customerInput: CustomerInfo = {
    fullName:
      typeof parsedJson.customer.fullName === "string"
        ? parsedJson.customer.fullName
        : "",
    email:
      typeof parsedJson.customer.email === "string"
        ? parsedJson.customer.email
        : "",
    whatsapp:
      typeof parsedJson.customer.whatsapp === "string"
        ? parsedJson.customer.whatsapp
        : "",
    instagramHandle:
      typeof parsedJson.customer.instagramHandle === "string"
        ? parsedJson.customer.instagramHandle
        : undefined,
  };

  const customerValidation = validateCustomerInfo(customerInput);
  if (!customerValidation.ok) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Revisá los campos marcados antes de confirmar.",
      customerValidation.fieldErrors,
    );
  }

  const rawBoxText =
    typeof parsedJson.box.text === "string" ? parsedJson.box.text : "";
  const sanitizedBox = sanitizeBoxText(
    rawBoxText,
    product.customFields.maxLength,
  );

  const rawFontId =
    typeof parsedJson.box.fontId === "string" ? parsedJson.box.fontId : "";
  const validFont =
    product.customFields.allowedFonts.find((font) => font.id === rawFontId) ??
    product.customFields.allowedFonts[0];

  const rawIconId =
    typeof parsedJson.box.iconId === "string" ? parsedJson.box.iconId : null;
  const validIconId =
    rawIconId !== null &&
    product.customFields.allowedIcons.some((icon) => icon.id === rawIconId)
      ? rawIconId
      : null;

  const validIconPosition =
    parseIconPosition(parsedJson.box.iconPosition) ??
    product.customFields.allowedIconPositions[0] ??
    "top";

  const validTextPosition = parseBoxPosition(
    parsedJson.box.textPosition,
    product.customFields.defaultTextPosition,
  );
  const validIconCoords = parseBoxPosition(
    parsedJson.box.iconCoords,
    product.customFields.defaultIconPosition,
  );

  const exportPixelDimensions = isRecord(parsedJson.exportPixelDimensions)
    ? {
        width: Math.round(
          parsePositiveFiniteNumber(parsedJson.exportPixelDimensions.width, 0),
        ),
        height: Math.round(
          parsePositiveFiniteNumber(parsedJson.exportPixelDimensions.height, 0),
        ),
      }
    : { width: 0, height: 0 };

  const validatedMetadata: OrderMetadata = {
    productId: product.id,
    orientation,
    effectiveDpi: Math.round(
      parsePositiveFiniteNumber(parsedJson.effectiveDpi, 0),
    ),
    lowResolutionAccepted: parsedJson.lowResolutionAccepted === true,
    exportQuality: Math.min(
      1,
      Math.max(0.5, parsePositiveFiniteNumber(parsedJson.exportQuality, 0.92)),
    ),
    exportPixelDimensions,
    box: {
      text: sanitizedBox.text,
      fontId: validFont?.id ?? "",
      iconId: validIconId,
      iconPosition: validIconPosition,
      textPosition: validTextPosition,
      iconCoords: validIconCoords,
    },
    customer: customerValidation.data,
  };

  // 4. Validación binaria de magic bytes JPEG (`FF D8 FF`)
  const [printArrayBuffer, boxArrayBuffer] = await Promise.all([
    printImageEntry.arrayBuffer(),
    boxPreviewEntry.arrayBuffer(),
  ]);

  const printBytes = new Uint8Array(printArrayBuffer);
  const boxBytes = new Uint8Array(boxArrayBuffer);

  if (!isJpegMagicBytes(printBytes) || !isJpegMagicBytes(boxBytes)) {
    return errorResponse(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Las imágenes adjuntas deben estar en formato JPEG válido.",
    );
  }

  // 5. Generación del código de referencia único y envío por email al taller
  const now = new Date();
  const referenceCode = generateReferenceCode(now);
  const createdAtIso = now.toISOString();

  try {
    const emailService = getOrderEmailService();
    await emailService.sendOrderNotification({
      referenceCode,
      createdAtIso,
      product,
      metadata: validatedMetadata,
      printImageAttachment: {
        filename: `${referenceCode}-impresion-${product.id}.jpg`,
        content: Buffer.from(printArrayBuffer),
        contentType: "image/jpeg",
      },
      boxPreviewAttachment: {
        filename: `${referenceCode}-tapa-caja.jpg`,
        content: Buffer.from(boxArrayBuffer),
        contentType: "image/jpeg",
      },
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Error desconocido";
    console.error(`[orders] Error al enviar email para ${referenceCode}: ${reason}`);
    return errorResponse(
      500,
      "EMAIL_DELIVERY_ERROR",
      "No pudimos enviar tu diseño al taller en este momento. Intentá nuevamente o escribinos por WhatsApp.",
    );
  }

  const responseBody: OrderSuccessResponse = {
    ok: true,
    referenceCode,
    tiendanubeCartUrl: product.tiendanubeCartUrl,
    whatsappFallbackUrl: buildWhatsappOrderUrl({
      referenceCode,
      product,
      orientation,
    }),
    createdAtIso,
  };

  return NextResponse.json(responseBody, { status: 200 });
}
