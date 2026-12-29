import { getResolvedBoxFontFamily } from "@/config/fonts";
import { SITE_CONFIG } from "@/config/site";
import {
  formatDimensionsCm,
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

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("No se pudo generar la imagen desde el Canvas."));
        }
      },
      mimeType,
      quality,
    );
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";

    img.onload = () => {
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error(`No se pudo cargar la imagen: ${src}`));
    };
    img.src = src;
  });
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

  const img = await loadHtmlImage(asset.objectUrl);
  return {
    source: img,
    width: img.naturalWidth || asset.naturalWidth,
    height: img.naturalHeight || asset.naturalHeight,
    release: () => {
      img.src = "";
    },
  };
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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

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
      if (lines.length >= maxLines - 1) {
        const remainder = words.slice(i).join(" ");
        current = remainder;
        break;
      }
    }
  }
  lines.push(current);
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
 * Espera `document.fonts.ready` y usa el `fontFamily` resuelto (nunca `var(--...)`).
 */
export async function renderBoxLidCanvas(
  product: ProductTemplate,
  box: BoxCustomization,
  width = 800,
  height = 600,
): Promise<HTMLCanvasElement> {
  const config = product.customFields;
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

  const trimmedText = box.text.trim();
  const baseFontSize = Math.round(width * (trimmedText.length > 26 ? 0.044 : 0.056));

  await ensureCanvasFontReady(fontWeight, baseFontSize, resolvedFontFamily);

  const bgImage = await loadHtmlImage(config.boxBackgroundImagePath);
  const iconImage = selectedIcon
    ? await loadHtmlImage(selectedIcon.svgPath)
    : null;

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
  ctx.drawImage(bgImage, 0, 0, width, height);

  const safeWidth = width * 0.64;
  const iconSize = Math.round(width * 0.085);
  const gap = Math.round(height * 0.035);

  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(43, 28, 16, 0.90)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${fontWeight} ${baseFontSize}px ${resolvedFontFamily}`;

  const lines =
    trimmedText.length > 0 ? wrapTextLines(ctx, trimmedText, safeWidth, 3) : [];
  const lineHeight = Math.round(baseFontSize * 1.25);
  const textBlockHeight = lines.length * lineHeight;

  const hasText = lines.length > 0;
  const hasIcon = iconImage !== null;

  const totalContentHeight =
    (hasText ? textBlockHeight : 0) +
    (hasIcon ? iconSize : 0) +
    (hasText && hasIcon ? gap : 0);

  let cursorY = (height - totalContentHeight) / 2;

  const drawIcon = () => {
    if (!iconImage) {
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(
      iconImage,
      (width - iconSize) / 2,
      cursorY,
      iconSize,
      iconSize,
    );
    ctx.restore();
    cursorY += iconSize + (hasText ? gap : 0);
  };

  const drawLines = () => {
    if (!hasText) {
      return;
    }
    for (let i = 0; i < lines.length; i += 1) {
      const lineY = cursorY + lineHeight * (i + 0.5);
      ctx.fillText(lines[i] ?? "", width / 2, lineY);
    }
    cursorY += textBlockHeight + (hasIcon ? gap : 0);
  };

  if (box.iconPosition === "top") {
    drawIcon();
    drawLines();
  } else {
    drawLines();
    drawIcon();
  }

  ctx.restore();
  return canvas;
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

  // Tapa de la caja debajo del puzzle (proporción 4:3)
  const boxW = Math.min(contentWidth, 680);
  const boxH = Math.round((boxW * 3) / 4);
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

    // Fondo crema cálido de la marca
    ctx.fillStyle = "#FAF7F2";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Encabezado
    ctx.fillStyle = "#9A5B32";
    drawRoundedRectPath(ctx, padding, padding, 54, 54, 14);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 22px ${uiFontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TP", padding + 27, padding + 28);

    ctx.textAlign = "left";
    ctx.fillStyle = "#1F1A17";
    ctx.font = `700 32px ${uiFontFamily}`;
    ctx.fillText(SITE_CONFIG.brandName, padding + 70, padding + 18);

    ctx.fillStyle = "#665B52";
    ctx.font = `500 20px ${uiFontFamily}`;
    ctx.fillText(
      `Puzzle de ${product.name} · ${isPortrait ? "Vertical" : "Horizontal"} (${formatDimensionsCm(effectiveDims)})`,
      padding + 70,
      padding + 48,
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
        const dieCutImg = await loadHtmlImage(product.overlaySvgPath);
        ctx.save();
        ctx.globalAlpha = 0.78;
        if (isPortrait) {
          ctx.translate(puzzleX + puzzleW / 2, puzzleY + puzzleH / 2);
          ctx.rotate(Math.PI / 2);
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
    ctx.strokeStyle = "rgba(154, 91, 50, 0.28)";
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, puzzleX, puzzleY, puzzleW, puzzleH, 18);
    ctx.stroke();

    // Etiqueta de la caja de madera
    ctx.fillStyle = "#1F1A17";
    ctx.font = `700 22px ${uiFontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Tapa de caja de madera", canvasWidth / 2, boxLabelY);

    // Renderizar la caja de madera con fuente resuelta y multiply
    boxCanvas = await renderBoxLidCanvas(product, box, 800, 600);

    ctx.save();
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 18);
    ctx.clip();
    ctx.drawImage(boxCanvas, boxX, boxY, boxW, boxH);
    ctx.restore();

    ctx.strokeStyle = "#E6DDD1";
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 18);
    ctx.stroke();

    // Pie de página con aclaración ilustrativa
    ctx.fillStyle = "#665B52";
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
