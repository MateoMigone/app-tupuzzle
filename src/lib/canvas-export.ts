import { getResolvedBoxFontFamily } from "@/config/fonts";
import { SITE_CONFIG } from "@/config/site";
import {
  BOX_LID_METRICS,
  resolveBoxElementRectPct,
} from "@/lib/box-geometry";
import {
  buildPrintExportAttempts,
  evaluatePayloadBudget,
} from "@/lib/export-budget";
import {
  computeBleedExpandedCrop,
  computePrintOutputDimensions,
  formatDimensionsCm,
  getDimensionsWithBleedMm,
  getEffectiveAspectRatio,
  getEffectiveDimensionsMm,
} from "@/lib/geometry";
import type { CropTransform, LoadedImageAsset, PixelCropArea } from "@/types/editor";
import type {
  BoxCustomization,
  Orientation,
  ProductTemplate,
} from "@/types/product";

export interface DecodedSourceImage {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly release: () => void;
}

export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function dataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const parts = dataUrl.split(",");
  const header = parts[0] ?? "";
  const base64 = parts[1] ?? "";
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch?.[1] ?? fallbackMime;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const fallbackViaDataUrl = () => {
      try {
        const dataUrl = canvas.toDataURL(mimeType, quality);
        if (dataUrl && dataUrl.startsWith("data:")) {
          resolve(dataUrlToBlob(dataUrl, mimeType));
          return;
        }
      } catch {
        // Si toDataURL también falla, devolvemos error controlado abajo
      }
      reject(new Error("No se pudo generar la imagen desde el Canvas."));
    };

    if (typeof canvas.toBlob !== "function") {
      fallbackViaDataUrl();
      return;
    }

    try {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            resolve(blob);
          } else {
            fallbackViaDataUrl();
          }
        },
        mimeType,
        quality,
      );
    } catch {
      fallbackViaDataUrl();
    }
  });
}

function isCrossOriginUrl(src: string): boolean {
  if (
    src.startsWith("/") ||
    src.startsWith("blob:") ||
    src.startsWith("data:")
  ) {
    return false;
  }
  if (typeof window === "undefined") {
    return false;
  }
  try {
    const parsed = new URL(src, window.location.href);
    return parsed.origin !== window.location.origin;
  } catch {
    return false;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    if (isCrossOriginUrl(src)) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(() => resolve(img))
          .catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => {
      reject(new Error(`No se pudo cargar la imagen: ${src}`));
    };
    img.src = src;
  });
}

const svgDataUrlCache = new Map<string, string>();

/**
 * Carga un SVG local como `data:image/svg+xml;charset=utf-8,...` para dibujarlo en HTML5 Canvas
 * sin provocar `SecurityError` (tainted canvas) en Safari iOS, Chrome iOS ni WebViews móviles.
 */
async function loadCanvasSafeSvgImage(src: string): Promise<HTMLImageElement> {
  try {
    let dataUrl = svgDataUrlCache.get(src);
    if (!dataUrl) {
      const response = await fetch(src, { credentials: "same-origin" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const svgText = await response.text();
      dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
      svgDataUrlCache.set(src, dataUrl);
    }
    return await loadHtmlImage(dataUrl);
  } catch {
    return await loadHtmlImage(src);
  }
}

/**
 * Decodifica la imagen original respetando la orientación EXIF real del celular.
 * Siempre devolver `release()` para liberar GPU/RAM en Safari iOS y Android WebView.
 */
export async function decodeOrientedSourceImage(
  asset: LoadedImageAsset,
): Promise<DecodedSourceImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(asset.originalFile, {
        imageOrientation: "from-image",
      });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Fallback para WebViews antiguos sin soporte de imageOrientation en createImageBitmap
    }
  }

  try {
    const img = await loadHtmlImage(asset.objectUrl);
    return {
      source: img,
      width: img.naturalWidth || asset.naturalWidth,
      height: img.naturalHeight || asset.naturalHeight,
      release: () => {
        img.src = "";
      },
    };
  } catch {
    // Si el objectUrl previo se invalidó (ej. tras dormir la pestaña móvil), regeneramos desde File
    const freshUrl = URL.createObjectURL(asset.originalFile);
    try {
      const img = await loadHtmlImage(freshUrl);
      return {
        source: img,
        width: img.naturalWidth || asset.naturalWidth,
        height: img.naturalHeight || asset.naturalHeight,
        release: () => {
          img.src = "";
          URL.revokeObjectURL(freshUrl);
        },
      };
    } catch (err) {
      URL.revokeObjectURL(freshUrl);
      throw err;
    }
  }
}

function getRotatedBoundingBox(
  width: number,
  height: number,
  rotationDeg: number,
): { readonly width: number; readonly height: number } {
  const rad = (rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  return {
    width: Math.ceil(width * absCos + height * absSin),
    height: Math.ceil(width * absSin + height * absCos),
  };
}

function computeFallbackCoverCrop(
  sourceWidth: number,
  sourceHeight: number,
  targetAspectRatio: number,
): PixelCropArea {
  const sourceAspect = sourceWidth / sourceHeight;
  if (sourceAspect > targetAspectRatio) {
    const width = sourceHeight * targetAspectRatio;
    return {
      x: (sourceWidth - width) / 2,
      y: 0,
      width,
      height: sourceHeight,
    };
  }
  const height = sourceWidth / targetAspectRatio;
  return {
    x: 0,
    y: (sourceHeight - height) / 2,
    width: sourceWidth,
    height,
  };
}

/**
 * Dibuja la foto del usuario con su rotación y recorte exactos dentro de un Canvas objetivo.
 */
function drawCroppedPhotoOntoCanvas(
  ctx: CanvasRenderingContext2D,
  decoded: DecodedSourceImage,
  transform: CropTransform,
  targetAspectRatio: number,
  destX: number,
  destY: number,
  destWidth: number,
  destHeight: number,
): void {
  const normalizedRotation = ((transform.rotation % 360) + 360) % 360;
  const rotatedBounds = getRotatedBoundingBox(
    decoded.width,
    decoded.height,
    normalizedRotation,
  );

  const crop: PixelCropArea =
    transform.croppedAreaPixels ??
    computeFallbackCoverCrop(
      rotatedBounds.width,
      rotatedBounds.height,
      targetAspectRatio,
    );

  // Si no hay rotación, dibujamos directamente desde la imagen decodificada sin Canvas intermedio
  if (normalizedRotation === 0) {
    ctx.drawImage(
      decoded.source,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      destX,
      destY,
      destWidth,
      destHeight,
    );
    return;
  }

  // Con rotación: rotamos la imagen sobre un Canvas acotado al límite seguro de iOS
  const scaleDown = Math.min(
    1,
    Math.sqrt(
      SITE_CONFIG.maxCanvasAreaPx /
        Math.max(1, rotatedBounds.width * rotatedBounds.height),
    ),
  );
  const rotW = Math.max(1, Math.round(rotatedBounds.width * scaleDown));
  const rotH = Math.max(1, Math.round(rotatedBounds.height * scaleDown));

  const rotatedCanvas = document.createElement("canvas");
  rotatedCanvas.width = rotW;
  rotatedCanvas.height = rotH;

  try {
    const rCtx = rotatedCanvas.getContext("2d");
    if (!rCtx) {
      return;
    }
    rCtx.imageSmoothingEnabled = true;
    rCtx.imageSmoothingQuality = "high";
    rCtx.translate(rotW / 2, rotH / 2);
    rCtx.rotate((normalizedRotation * Math.PI) / 180);
    rCtx.drawImage(
      decoded.source,
      (-decoded.width * scaleDown) / 2,
      (-decoded.height * scaleDown) / 2,
      decoded.width * scaleDown,
      decoded.height * scaleDown,
    );

    ctx.drawImage(
      rotatedCanvas,
      crop.x * scaleDown,
      crop.y * scaleDown,
      crop.width * scaleDown,
      crop.height * scaleDown,
      destX,
      destY,
      destWidth,
      destHeight,
    );
  } finally {
    releaseCanvas(rotatedCanvas);
  }
}

function splitOverlongWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  maxWidth: number,
): string[] {
  if (ctx.measureText(word).width <= maxWidth) {
    return [word];
  }
  const chunks: string[] = [];
  let part = "";
  for (const ch of word) {
    const candidate = part + ch;
    if (part.length > 0 && ctx.measureText(candidate).width > maxWidth) {
      chunks.push(part);
      part = ch;
    } else {
      part = candidate;
    }
  }
  if (part.length > 0) {
    chunks.push(part);
  }
  return chunks;
}

/**
 * Envuelve texto en múltiples líneas replicando `overflow-wrap: break-word` del DOM
 * sin truncar ni desbordar horizontalmente el ancho máximo permitido.
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const rawWords = text.split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) {
    return [];
  }

  const words = rawWords.flatMap((word) =>
    splitOverlongWord(ctx, word, maxWidth),
  );

  const lines: string[] = [];
  let current = words[0] ?? "";

  for (let i = 1; i < words.length; i += 1) {
    const word = words[i] ?? "";
    const candidate = `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
}

async function ensureCanvasFontReady(
  fontWeight: number,
  fontSizePx: number,
  resolvedFontFamily: string,
): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return;
  }
  await document.fonts.ready;
  try {
    await document.fonts.load(`${fontWeight} ${fontSizePx}px ${resolvedFontFamily}`);
  } catch {
    // Algunos navegadores lanzan si el descriptor contiene múltiples fallbacks; document.fonts.ready ya garantizó carga
  }
}

/**
 * Renderiza la vista previa de la tapa de la caja de madera en un Canvas.
 * Usa exactamente las mismas constantes `BOX_LID_METRICS` y `resolveBoxElementRectPct` que `BoxLidPreview`
 * para mantener paridad 1:1 entre editor, miniatura del Paso 4, descarga y email del taller.
 */
export async function renderBoxLidCanvas(
  product: ProductTemplate,
  box: BoxCustomization,
  width = 800,
): Promise<HTMLCanvasElement> {
  const config = product.customFields;
  const height = Math.max(1, Math.round(width / config.boxAspectRatio));

  const selectedFont =
    config.allowedFonts.find((f) => f.id === box.fontId) ??
    config.allowedFonts[0];
  const selectedIcon = box.iconId
    ? (config.allowedIcons.find((i) => i.id === box.iconId) ?? null)
    : null;

  const resolvedFontFamily = selectedFont
    ? getResolvedBoxFontFamily(selectedFont)
    : "serif";
  const fontWeight = selectedFont?.fontWeight ?? 600;

  const zone = config.engravingSafeZone;
  const maxTextWrapWidth = width * (BOX_LID_METRICS.maxTextWidthPct / 100);

  const trimmedText = box.text.trim();
  const baseFontSize =
    width *
    (trimmedText.length > BOX_LID_METRICS.longTextThreshold
      ? BOX_LID_METRICS.longTextFontRatio
      : BOX_LID_METRICS.shortTextFontRatio);

  await ensureCanvasFontReady(fontWeight, Math.round(baseFontSize), resolvedFontFamily);

  let bgImage: HTMLImageElement | null = null;
  try {
    bgImage = config.boxBackgroundImagePath.endsWith(".svg")
      ? await loadCanvasSafeSvgImage(config.boxBackgroundImagePath)
      : await loadHtmlImage(config.boxBackgroundImagePath);
  } catch {
    bgImage = null;
  }

  let iconImage: HTMLImageElement | null = null;
  if (selectedIcon) {
    try {
      iconImage = selectedIcon.svgPath.endsWith(".svg")
        ? await loadCanvasSafeSvgImage(selectedIcon.svgPath)
        : await loadHtmlImage(selectedIcon.svgPath);
    } catch {
      iconImage = null;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    releaseCanvas(canvas);
    throw new Error("No se pudo inicializar el contexto 2D para la caja.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (bgImage) {
    ctx.drawImage(bgImage, 0, 0, width, height);
  } else {
    ctx.fillStyle = "#E5E0D6";
    ctx.fillRect(0, 0, width, height);
  }

  const iconSize = width * BOX_LID_METRICS.iconSizeRatio;

  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(43, 28, 16, 0.90)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${fontWeight} ${baseFontSize}px ${resolvedFontFamily}`;

  const lines =
    trimmedText.length > 0
      ? wrapTextLines(ctx, trimmedText, maxTextWrapWidth)
      : [];
  const lineHeight = baseFontSize * BOX_LID_METRICS.lineHeightMultiplier;
  const textBlockHeight = lines.length * lineHeight;

  if (lines.length > 0) {
    const measuredLineWidths = lines.map((line) => ctx.measureText(line).width);
    const textBlockWidth = Math.min(
      maxTextWrapWidth,
      Math.max(1, ...measuredLineWidths),
    );
    const textPos = box.textPosition ?? config.defaultTextPosition;
    const textRectPct = resolveBoxElementRectPct(
      zone,
      textPos,
      (textBlockWidth / width) * 100,
      (textBlockHeight / height) * 100,
    );
    const textLeft = (textRectPct.leftPct / 100) * width;
    const textTop = (textRectPct.topPct / 100) * height;
    const textCenterX = textLeft + textBlockWidth / 2;

    for (let i = 0; i < lines.length; i += 1) {
      const lineY = textTop + lineHeight * (i + 0.5);
      ctx.fillText(lines[i] ?? "", textCenterX, lineY);
    }
  }

  if (iconImage) {
    const iconPos = box.iconCoords ?? config.defaultIconPosition;
    const iconRectPct = resolveBoxElementRectPct(
      zone,
      iconPos,
      (iconSize / width) * 100,
      (iconSize / height) * 100,
    );
    const iconLeft = (iconRectPct.leftPct / 100) * width;
    const iconTop = (iconRectPct.topPct / 100) * height;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(iconImage, iconLeft, iconTop, iconSize, iconSize);
    ctx.restore();
  }

  ctx.restore();
  return canvas;
}

/**
 * Genera un Data URL ligero de la foto exactamente recortada, con zoom, rotación y troquel
 * para mostrar en la miniatura del Paso 4 (resumen del pedido) 100% fiel al Paso 2.
 */
export async function renderPuzzleThumbnailDataUrl(params: {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset;
  readonly transform: CropTransform;
  readonly maxDimension?: number;
}): Promise<string> {
  const { product, orientation, image, transform, maxDimension = 440 } = params;
  const aspectRatio = getEffectiveAspectRatio(product, orientation);
  const outW =
    aspectRatio >= 1
      ? maxDimension
      : Math.max(1, Math.round(maxDimension * aspectRatio));
  const outH =
    aspectRatio >= 1
      ? Math.max(1, Math.round(maxDimension / aspectRatio))
      : maxDimension;

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  let decoded: DecodedSourceImage | null = null;

  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo crear el contexto de miniatura.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#181411";
    ctx.fillRect(0, 0, outW, outH);

    decoded = await decodeOrientedSourceImage(image);
    drawCroppedPhotoOntoCanvas(
      ctx,
      decoded,
      transform,
      aspectRatio,
      0,
      0,
      outW,
      outH,
    );

    if (product.overlaySvgPath) {
      try {
        const dieCutImg = await loadCanvasSafeSvgImage(product.overlaySvgPath);
        const shouldRotateOverlay =
          orientation !== (product.overlayNativeOrientation ?? "landscape");
        ctx.save();
        ctx.globalAlpha = 0.78;
        if (shouldRotateOverlay) {
          ctx.translate(outW / 2, outH / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.drawImage(dieCutImg, -outH / 2, -outW / 2, outH, outW);
        } else {
          ctx.drawImage(dieCutImg, 0, 0, outW, outH);
        }
        ctx.restore();
      } catch {
        // Si falla el SVG ilustrativo, devolvemos la foto recortada igualmente
      }
    }

    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    decoded?.release();
    releaseCanvas(canvas);
  }
}

/**
 * Genera un Data URL ligero de la tapa de la caja usando el mismo renderer Canvas
 * del email y la vista previa descargable (garantizando paridad 1:1 en el resumen del Paso 4).
 */
export async function renderBoxLidPreviewDataUrl(
  product: ProductTemplate,
  box: BoxCustomization,
  width = 480,
): Promise<string> {
  const canvas = await renderBoxLidCanvas(product, box, width);
  try {
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    releaseCanvas(canvas);
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDiagonalWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  uiFontFamily: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();

  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate((-26 * Math.PI) / 180);

  const fontSize = Math.max(18, Math.round(Math.min(width, height) * 0.058));
  ctx.font = `700 ${fontSize}px ${uiFontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const label = "TU PUZZLE · VISTA PREVIA";
  const stepX = Math.round(fontSize * 15);
  const stepY = Math.round(fontSize * 4.2);

  for (let row = -3; row <= 3; row += 1) {
    for (let col = -2; col <= 2; col += 1) {
      const px = col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const py = row * stepY;

      ctx.strokeStyle = "rgba(31, 26, 23, 0.24)";
      ctx.lineWidth = 3;
      ctx.strokeText(label, px, py);

      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.fillText(label, px, py);
    }
  }

  ctx.restore();
}

export interface WatermarkedPreviewParams {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
}

/**
 * Genera una imagen ligera compartible (JPEG) con el encuadre del rompecabezas,
 * el troquel ilustrativo, la tapa de la caja personalizada y marca de agua de Tu Puzzle.
 * Uso exclusivo del botón "Descargar vista previa" (no se envía al taller).
 */
export async function generateWatermarkedPreviewBlob({
  product,
  orientation,
  image,
  transform,
  box,
}: WatermarkedPreviewParams): Promise<Blob> {
  const uiFontFamily =
    typeof window !== "undefined"
      ? window.getComputedStyle(document.body).fontFamily || "sans-serif"
      : "sans-serif";

  await ensureCanvasFontReady(700, 32, uiFontFamily);

  const canvasWidth = 1080;
  const padding = 56;
  const contentWidth = canvasWidth - padding * 2;
  const headerHeight = 112;
  const sectionGap = 40;
  const footerHeight = 76;

  const aspectRatio = getEffectiveAspectRatio(product, orientation);
  const effectiveDims = getEffectiveDimensionsMm(product, orientation);
  const isPortrait = orientation === "portrait";

  // Caja del puzzle: limitada para que incluso en vertical no quede desproporcionada
  const maxPuzzleHeight = 680;
  let puzzleW = contentWidth;
  let puzzleH = Math.round(puzzleW / aspectRatio);
  if (puzzleH > maxPuzzleHeight) {
    puzzleH = maxPuzzleHeight;
    puzzleW = Math.round(puzzleH * aspectRatio);
  }
  const puzzleX = Math.round((canvasWidth - puzzleW) / 2);
  const puzzleY = padding + headerHeight;

  // Tapa de la caja debajo del puzzle (proporción real configurada en product.customFields)
  const boxW = Math.min(contentWidth, 560);
  const boxH = Math.round(boxW / product.customFields.boxAspectRatio);
  const boxX = Math.round((canvasWidth - boxW) / 2);
  const boxLabelY = puzzleY + puzzleH + sectionGap;
  const boxY = boxLabelY + 34;

  const canvasHeight = boxY + boxH + footerHeight + padding;

  const mainCanvas = document.createElement("canvas");
  mainCanvas.width = canvasWidth;
  mainCanvas.height = canvasHeight;

  let decodedPhoto: DecodedSourceImage | null = null;
  let boxCanvas: HTMLCanvasElement | null = null;

  try {
    const ctx = mainCanvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo crear el lienzo de vista previa.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Fondo blanco limpio estilo Tiendanube con franja roja superior de marca
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.fillStyle = "#C0392B";
    ctx.fillRect(0, 0, canvasWidth, 16);

    // Encabezado con logo real de Tu Puzzle
    let logoDrawn = false;
    try {
      const brandLogo = await loadHtmlImage("/assets/brand/logo.webp");
      ctx.drawImage(brandLogo, padding - 4, padding - 4, 68, 68);
      logoDrawn = true;
    } catch {
      logoDrawn = false;
    }

    if (!logoDrawn) {
      ctx.fillStyle = "#C0392B";
      drawRoundedRectPath(ctx, padding, padding, 56, 56, 12);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 22px ${uiFontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("TP", padding + 28, padding + 29);
    }

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#111111";
    ctx.font = `700 32px ${uiFontFamily}`;
    ctx.fillText(SITE_CONFIG.brandName, padding + 76, padding + 20);

    ctx.fillStyle = "#5C5C5C";
    ctx.font = `500 20px ${uiFontFamily}`;
    ctx.fillText(
      `Puzzle de ${product.name} · ${isPortrait ? "Vertical" : "Horizontal"} (${formatDimensionsCm(effectiveDims)})`,
      padding + 76,
      padding + 50,
    );

    // Decodificar foto original orientada y dibujar recorte exacto
    decodedPhoto = await decodeOrientedSourceImage(image);

    ctx.save();
    drawRoundedRectPath(ctx, puzzleX, puzzleY, puzzleW, puzzleH, 18);
    ctx.clip();

    drawCroppedPhotoOntoCanvas(
      ctx,
      decodedPhoto,
      transform,
      aspectRatio,
      puzzleX,
      puzzleY,
      puzzleW,
      puzzleH,
    );

    // Troquel ilustrativo (solo en la vista previa descargable)
    if (product.overlaySvgPath) {
      try {
        const dieCutImg = await loadCanvasSafeSvgImage(product.overlaySvgPath);
        const shouldRotateOverlay =
          orientation !== (product.overlayNativeOrientation ?? "landscape");
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
        ctx.shadowBlur = 2;
        if (shouldRotateOverlay) {
          ctx.translate(puzzleX + puzzleW / 2, puzzleY + puzzleH / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.drawImage(dieCutImg, -puzzleH / 2, -puzzleW / 2, puzzleH, puzzleW);
        } else {
          ctx.drawImage(dieCutImg, puzzleX, puzzleY, puzzleW, puzzleH);
        }
        ctx.restore();
      } catch {
        // Si falla la carga del SVG ilustrativo, la vista previa sigue funcionando
      }
    }

    // Marca de agua diagonal sobre la foto del puzzle
    drawDiagonalWatermark(ctx, puzzleX, puzzleY, puzzleW, puzzleH, uiFontFamily);
    ctx.restore();

    // Borde sutil del puzzle
    ctx.strokeStyle = "#E5E5E5";
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, puzzleX, puzzleY, puzzleW, puzzleH, 18);
    ctx.stroke();

    // Etiqueta de la caja de madera
    ctx.fillStyle = "#111111";
    ctx.font = `700 22px ${uiFontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Tapa de caja de madera", canvasWidth / 2, boxLabelY);

    // Renderizar la caja de madera con fuente resuelta y multiply
    boxCanvas = await renderBoxLidCanvas(product, box, 800);

    ctx.save();
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 18);
    ctx.clip();
    ctx.drawImage(boxCanvas, boxX, boxY, boxW, boxH);
    ctx.restore();

    ctx.strokeStyle = "#E5E5E5";
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 18);
    ctx.stroke();

    // Pie de página con aclaración ilustrativa
    ctx.fillStyle = "#5C5C5C";
    ctx.font = `500 17px ${uiFontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "Vista previa ilustrativa · Diseñá el tuyo en Tu Puzzle",
      canvasWidth / 2,
      boxY + boxH + 46,
    );

    return await canvasToBlob(mainCanvas, "image/jpeg", 0.86);
  } finally {
    decodedPhoto?.release();
    if (boxCanvas) {
      releaseCanvas(boxCanvas);
    }
    releaseCanvas(mainCanvas);
  }
}

export interface PrintCanvasParams {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset;
  readonly transform: CropTransform;
  /** Techo de DPI opcional (por defecto `product.exportTargetDpi`, ej. 300 DPI) */
  readonly targetDpi?: number;
}

export interface RenderedPrintCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
}

/**
 * Dibuja un rectángulo de recorte con sangrado (`bleedCrop`) desde una fuente ya rotada,
 * completando por espejo (*mirror bleed*) cualquier borde faltante si el recorte toca
 * el límite exacto de la fotografía original.
 */
function drawBleedRectWithMirrorFallback(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  bleedCrop: PixelCropArea,
  outWidth: number,
  outHeight: number,
): void {
  const scaleX = outWidth / bleedCrop.width;
  const scaleY = outHeight / bleedCrop.height;

  // Intersección real entre bleedCrop y los límites [0..sourceWidth, 0..sourceHeight]
  const srcX0 = Math.max(0, bleedCrop.x);
  const srcY0 = Math.max(0, bleedCrop.y);
  const srcX1 = Math.min(sourceWidth, bleedCrop.x + bleedCrop.width);
  const srcY1 = Math.min(sourceHeight, bleedCrop.y + bleedCrop.height);

  const srcW = Math.max(1, srcX1 - srcX0);
  const srcH = Math.max(1, srcY1 - srcY0);

  const dstX0 = Math.max(0, Math.round((srcX0 - bleedCrop.x) * scaleX));
  const dstY0 = Math.max(0, Math.round((srcY0 - bleedCrop.y) * scaleY));
  const dstW = Math.min(outWidth - dstX0, Math.max(1, Math.round(srcW * scaleX)));
  const dstH = Math.min(outHeight - dstY0, Math.max(1, Math.round(srcH * scaleY)));

  // 1. Dibujar píxeles reales de la fotografía original
  ctx.drawImage(source, srcX0, srcY0, srcW, srcH, dstX0, dstY0, dstW, dstH);

  // 2. Mirror bleed horizontal (izquierda y derecha) solo si el bleed excedió la foto original
  if (dstX0 > 0) {
    const stripW = Math.min(dstX0, dstW);
    ctx.save();
    ctx.translate(dstX0, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, dstX0, dstY0, stripW, dstH, 0, dstY0, dstX0, dstH);
    ctx.restore();
  }

  const dstX1 = dstX0 + dstW;
  const rightGap = outWidth - dstX1;
  if (rightGap > 0) {
    const stripW = Math.min(rightGap, dstW);
    ctx.save();
    ctx.translate(dstX1, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(
      canvas,
      dstX1 - stripW,
      dstY0,
      stripW,
      dstH,
      -rightGap,
      dstY0,
      rightGap,
      dstH,
    );
    ctx.restore();
  }

  // 3. Mirror bleed vertical (arriba y abajo, cubriendo también esquinas ya espejadas)
  if (dstY0 > 0) {
    const stripH = Math.min(dstY0, dstH);
    ctx.save();
    ctx.translate(0, dstY0);
    ctx.scale(1, -1);
    ctx.drawImage(canvas, 0, dstY0, outWidth, stripH, 0, 0, outWidth, dstY0);
    ctx.restore();
  }

  const dstY1 = dstY0 + dstH;
  const bottomGap = outHeight - dstY1;
  if (bottomGap > 0) {
    const stripH = Math.min(bottomGap, dstH);
    ctx.save();
    ctx.translate(0, dstY1);
    ctx.scale(1, -1);
    ctx.drawImage(
      canvas,
      0,
      dstY1 - stripH,
      outWidth,
      stripH,
      0,
      -bottomGap,
      outWidth,
      bottomGap,
    );
    ctx.restore();
  }
}

/**
 * Renderiza el archivo final listo para impresión (Illustrator) directamente desde
 * la imagen original sin comprimir, aplicando encuadre, zoom, rotación y sangrado (`bleedMm`),
 * sin quemar jamás el troquel SVG ni marcas de agua.
 *
 * Quien invoque esta función es responsable de liberar el Canvas devuelto con `releaseCanvas`.
 */
export async function renderPrintReadyCanvas({
  product,
  orientation,
  image,
  transform,
  targetDpi = product.exportTargetDpi,
}: PrintCanvasParams): Promise<RenderedPrintCanvas> {
  const effectiveDimsMm = getEffectiveDimensionsMm(product, orientation);
  const bleedDimsMm = getDimensionsWithBleedMm(product, orientation);
  const aspectRatio = getEffectiveAspectRatio(product, orientation);

  const decoded = await decodeOrientedSourceImage(image);
  let rotatedCanvas: HTMLCanvasElement | null = null;

  try {
    const normalizedRotation = ((transform.rotation % 360) + 360) % 360;
    const rotatedBounds = getRotatedBoundingBox(
      decoded.width,
      decoded.height,
      normalizedRotation,
    );

    const trimCrop: PixelCropArea =
      transform.croppedAreaPixels ??
      computeFallbackCoverCrop(
        rotatedBounds.width,
        rotatedBounds.height,
        aspectRatio,
      );

    const bleedCrop = computeBleedExpandedCrop(
      trimCrop,
      effectiveDimsMm,
      product.bleedMm,
    );

    const outputDims = computePrintOutputDimensions(
      bleedCrop,
      bleedDimsMm,
      targetDpi,
      SITE_CONFIG.maxCanvasAreaPx,
    );

    const printCanvas = document.createElement("canvas");
    printCanvas.width = outputDims.width;
    printCanvas.height = outputDims.height;

    const ctx = printCanvas.getContext("2d");
    if (!ctx) {
      releaseCanvas(printCanvas);
      throw new Error("No se pudo crear el Canvas de exportación para impresión.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outputDims.width, outputDims.height);

    if (normalizedRotation === 0) {
      drawBleedRectWithMirrorFallback(
        ctx,
        printCanvas,
        decoded.source,
        decoded.width,
        decoded.height,
        bleedCrop,
        outputDims.width,
        outputDims.height,
      );
    } else {
      const rotScale = Math.min(
        1,
        Math.sqrt(
          SITE_CONFIG.maxCanvasAreaPx /
            Math.max(1, rotatedBounds.width * rotatedBounds.height),
        ),
      );
      const rotW = Math.max(1, Math.round(rotatedBounds.width * rotScale));
      const rotH = Math.max(1, Math.round(rotatedBounds.height * rotScale));

      rotatedCanvas = document.createElement("canvas");
      rotatedCanvas.width = rotW;
      rotatedCanvas.height = rotH;

      const rCtx = rotatedCanvas.getContext("2d");
      if (!rCtx) {
        releaseCanvas(printCanvas);
        throw new Error("No se pudo rotar la imagen original para impresión.");
      }

      rCtx.imageSmoothingEnabled = true;
      rCtx.imageSmoothingQuality = "high";
      rCtx.translate(rotW / 2, rotH / 2);
      rCtx.rotate((normalizedRotation * Math.PI) / 180);
      rCtx.drawImage(
        decoded.source,
        (-decoded.width * rotScale) / 2,
        (-decoded.height * rotScale) / 2,
        decoded.width * rotScale,
        decoded.height * rotScale,
      );

      const scaledBleedCrop: PixelCropArea = {
        x: bleedCrop.x * rotScale,
        y: bleedCrop.y * rotScale,
        width: bleedCrop.width * rotScale,
        height: bleedCrop.height * rotScale,
      };

      drawBleedRectWithMirrorFallback(
        ctx,
        printCanvas,
        rotatedCanvas,
        rotW,
        rotH,
        scaledBleedCrop,
        outputDims.width,
        outputDims.height,
      );
    }

    return {
      canvas: printCanvas,
      width: outputDims.width,
      height: outputDims.height,
    };
  } finally {
    decoded.release();
    if (rotatedCanvas) {
      releaseCanvas(rotatedCanvas);
    }
  }
}

export class PayloadBudgetExceededError extends Error {
  readonly totalBytes: number;
  readonly maxBytes: number;

  constructor(totalBytes: number, maxBytes: number) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1);
    super(
      `La imagen final superó el límite máximo de envío (${maxMb} MB). Probá con otra foto o un recorte menos complejo.`,
    );
    this.name = "PayloadBudgetExceededError";
    this.totalBytes = totalBytes;
    this.maxBytes = maxBytes;
  }
}

/**
 * Exporta una captura ligera en JPEG de la tapa de la caja de madera (~60–150 KB)
 * para adjuntar en el email al taller junto con el archivo de impresión.
 */
export async function exportBoxLidPreviewBlob(
  product: ProductTemplate,
  box: BoxCustomization,
): Promise<Blob> {
  const canvas = await renderBoxLidCanvas(product, box, 800);
  try {
    return await canvasToBlob(canvas, "image/jpeg", 0.78);
  } finally {
    releaseCanvas(canvas);
  }
}

export interface ExportOrderAssetsParams {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
  /** Límite máximo del payload total en cliente (por defecto 3.8 MB < 4.5 MB de Vercel) */
  readonly maxPayloadBytes?: number;
}

export interface ExportedOrderAssets {
  readonly printImage: Blob;
  readonly boxPreviewImage: Blob;
  readonly exportQuality: number;
  readonly exportPixelDimensions: {
    readonly width: number;
    readonly height: number;
  };
  readonly totalPayloadBytes: number;
}

/**
 * Genera los binarios listos para enviar por `multipart/form-data` a `/api/orders`:
 * 1. Captura ligera JPEG de la tapa de la caja (`boxPreviewImage`).
 * 2. Foto final con sangrado y sin troquel en JPEG de alta calidad (`0.95` -> `0.92`)
 *    con validación estricta de peso total (< 3.8 MB, margen seguro bajo los 4.5 MB de Vercel).
 */
export async function exportOrderAssets({
  product,
  orientation,
  image,
  transform,
  box,
  maxPayloadBytes = SITE_CONFIG.maxClientPayloadBytes,
}: ExportOrderAssetsParams): Promise<ExportedOrderAssets> {
  const boxPreviewImage = await exportBoxLidPreviewBlob(product, box);
  const attempts = buildPrintExportAttempts(product.exportTargetDpi);

  let currentCanvas: RenderedPrintCanvas | null = null;
  let currentDpi: number | null = null;
  let lastTotalBytes = boxPreviewImage.size;

  try {
    for (const attempt of attempts) {
      // Reutilizamos el mismo Canvas cuando dos intentos consecutivos comparten DPI (ej. 0.95 -> 0.92 a 300 DPI)
      if (!currentCanvas || currentDpi !== attempt.targetDpi) {
        if (currentCanvas) {
          releaseCanvas(currentCanvas.canvas);
          currentCanvas = null;
        }
        currentCanvas = await renderPrintReadyCanvas({
          product,
          orientation,
          image,
          transform,
          targetDpi: attempt.targetDpi,
        });
        currentDpi = attempt.targetDpi;
      }

      const printImage = await canvasToBlob(
        currentCanvas.canvas,
        "image/jpeg",
        attempt.quality,
      );

      const budget = evaluatePayloadBudget(
        printImage.size,
        boxPreviewImage.size,
        maxPayloadBytes,
      );
      lastTotalBytes = budget.totalBytes;

      if (budget.fits) {
        return {
          printImage,
          boxPreviewImage,
          exportQuality: attempt.quality,
          exportPixelDimensions: {
            width: currentCanvas.width,
            height: currentCanvas.height,
          },
          totalPayloadBytes: budget.totalBytes,
        };
      }
    }

    throw new PayloadBudgetExceededError(lastTotalBytes, maxPayloadBytes);
  } finally {
    if (currentCanvas) {
      releaseCanvas(currentCanvas.canvas);
    }
  }
}
