export const ACCEPTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const ACCEPTED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;

export type FileValidationResult =
  | { readonly ok: true; readonly resolvedMimeType: string }
  | { readonly ok: false; readonly message: string };

function inferMimeTypeFromName(fileName: string): string | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (lower.endsWith(".png")) {
    return "image/png";
  }
  if (lower.endsWith(".webp")) {
    return "image/webp";
  }
  return null;
}

export function validateImageFile(
  file: Pick<File, "name" | "type" | "size">,
  maxSizeBytes: number,
): FileValidationResult {
  if (file.size <= 0) {
    return {
      ok: false,
      message: "El archivo seleccionado está vacío. Elegí otra foto.",
    };
  }

  const lowerName = file.name.toLowerCase();
  const normalizedType = file.type.toLowerCase().trim();

  if (
    normalizedType === "image/heic" ||
    normalizedType === "image/heif" ||
    lowerName.endsWith(".heic") ||
    lowerName.endsWith(".heif")
  ) {
    return {
      ok: false,
      message:
        "El formato HEIC no es compatible directamente. Guardá la foto como JPG o PNG e intentá nuevamente.",
    };
  }

  const isAcceptedMime = (
    ACCEPTED_IMAGE_MIME_TYPES as readonly string[]
  ).includes(normalizedType);

  const inferredMime =
    normalizedType === "" ? inferMimeTypeFromName(file.name) : null;

  const hasAcceptedExtension = ACCEPTED_IMAGE_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );

  if (!isAcceptedMime && !(normalizedType === "" && hasAcceptedExtension)) {
    return {
      ok: false,
      message: "Formato no compatible. Subí una imagen en JPG, PNG o WebP.",
    };
  }

  if (file.size > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    return {
      ok: false,
      message: `La imagen supera el máximo permitido de ${maxMb} MB. Probá con otra foto.`,
    };
  }

  return {
    ok: true,
    resolvedMimeType: isAcceptedMime
      ? normalizedType
      : (inferredMime ?? "image/jpeg"),
  };
}

/**
 * Lee el tag EXIF Orientation (0x0112) de un JPEG en memoria.
 * Devuelve un valor entre 1 y 8 (1 = orientación normal / sin tag EXIF).
 */
export function parseJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return 1;
  }

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === 0xffe1) {
      const segmentLength = view.getUint16(offset, false);
      if (offset + segmentLength > view.byteLength) {
        return 1;
      }
      // Header "Exif\0\0" (0x45786966 0x0000)
      if (
        offset + 14 > view.byteLength ||
        view.getUint32(offset + 2, false) !== 0x45786966
      ) {
        return 1;
      }

      const tiffStart = offset + 8;
      const byteOrder = view.getUint16(tiffStart, false);
      const littleEndian = byteOrder === 0x4949;
      if (!littleEndian && byteOrder !== 0x4d4d) {
        return 1;
      }

      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
      const ifdStart = tiffStart + firstIfdOffset;
      if (ifdStart + 2 > view.byteLength) {
        return 1;
      }

      const entries = view.getUint16(ifdStart, littleEndian);
      for (let i = 0; i < entries; i += 1) {
        const entryOffset = ifdStart + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) {
          break;
        }
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x0112) {
          const orientation = view.getUint16(entryOffset + 8, littleEndian);
          return orientation >= 1 && orientation <= 8 ? orientation : 1;
        }
      }
      return 1;
    }

    // Marcadores sin longitud fija (SOS / EOI)
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda || marker === 0xffd9) {
      break;
    }

    const segmentLength = view.getUint16(offset, false);
    if (segmentLength < 2) {
      break;
    }
    offset += segmentLength;
  }

  return 1;
}

export interface OrientedImageDimensions {
  readonly width: number;
  readonly height: number;
}

function loadDimensionsViaImageElement(
  objectUrl: string,
): Promise<OrientedImageDimensions> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      img.src = "";
    };

    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      cleanup();
      if (width > 0 && height > 0) {
        resolve({ width, height });
      } else {
        reject(new Error("No se pudieron leer las dimensiones de la imagen."));
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error("No se pudo abrir la imagen seleccionada."));
    };

    img.src = objectUrl;
  });
}

/**
 * Obtiene las dimensiones reales ya orientadas según EXIF de la imagen sin recomprimir el archivo.
 * Prioriza `createImageBitmap(..., { imageOrientation: "from-image" })` y libera el bitmap de inmediato.
 */
export async function readOrientedImageDimensions(
  file: File,
  objectUrl: string,
): Promise<OrientedImageDimensions> {
  if (typeof createImageBitmap === "function") {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return { width: bitmap.width, height: bitmap.height };
      }
    } catch {
      // Fallback a HTMLImageElement para WebViews antiguos que no acepten opciones en createImageBitmap
    } finally {
      bitmap?.close();
    }
  }

  return loadDimensionsViaImageElement(objectUrl);
}
