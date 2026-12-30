import type {
  CropTransform,
  DesignerStep,
  LoadedImageAsset,
  PixelCropArea,
} from "@/types/editor";
import type {
  BoxCustomization,
  BoxElementPosition,
  BoxIconPosition,
  OrderSuccessResponse,
  Orientation,
  ProductTemplate,
} from "@/types/product";

const DRAFT_STORAGE_KEY = "tu-puzzle:designer-draft:v1";
const CONFIRMED_ORDER_STORAGE_KEY = "tu-puzzle:last-confirmed-order:v1";
const CONFIRMED_ORDER_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
const DRAFT_VERSION = 1;

const IDB_NAME = "tu-puzzle-drafts";
const IDB_VERSION = 1;
const IDB_STORE_NAME = "photos";
const IDB_PHOTO_KEY = "current";

export interface PersistedDesignerDraft {
  readonly version: typeof DRAFT_VERSION;
  readonly savedAt: number;
  readonly selectedProductId: string;
  readonly orientation: Orientation;
  readonly activeStep: DesignerStep;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
  readonly hasPhoto: boolean;
}

interface StoredPhotoRecord {
  readonly blob: Blob;
  readonly name: string;
  readonly type: string;
  readonly lastModified: number;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
  readonly fileSizeBytes: number;
  readonly savedAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseStep(value: unknown): DesignerStep {
  if (
    value === "product" ||
    value === "photo" ||
    value === "box" ||
    value === "checkout"
  ) {
    return value;
  }
  return "product";
}

function parseOrientation(value: unknown): Orientation {
  return value === "portrait" ? "portrait" : "landscape";
}

function parseIconPosition(value: unknown): BoxIconPosition {
  return value === "bottom" ? "bottom" : "top";
}

function parseBoxElementPosition(
  value: unknown,
  fallback: BoxElementPosition,
): BoxElementPosition {
  if (!isRecord(value)) {
    return fallback;
  }
  const x = isFiniteNumber(value.x) ? Math.min(100, Math.max(0, value.x)) : fallback.x;
  const y = isFiniteNumber(value.y) ? Math.min(100, Math.max(0, value.y)) : fallback.y;
  return { x, y };
}

function parsePixelCropArea(value: unknown): PixelCropArea | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.width) &&
    isFiniteNumber(value.height) &&
    value.width > 0 &&
    value.height > 0
  ) {
    return {
      x: value.x,
      y: value.y,
      width: value.width,
      height: value.height,
    };
  }
  return null;
}

/**
 * Guarda de forma síncrona el estado liviano del diseñador en `localStorage`.
 * No guarda datos personales del Paso 4 ni la foto binaria (esa va en IndexedDB).
 */
export function saveDraftMetadata(draft: PersistedDesignerDraft): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Modo incógnito estricto, cuota agotada o WebView restringido: degradar en silencio
  }
}

/**
 * Lee y valida el borrador guardado en `localStorage` contra el catálogo actual de productos.
 */
export function loadDraftMetadata(
  resolveProduct: (productId: string) => ProductTemplate | undefined,
  fallbackProduct: ProductTemplate,
): PersistedDesignerDraft | null {
  if (typeof window === "undefined") {
    return null;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || parsed.version !== DRAFT_VERSION) {
    return null;
  }

  const requestedProductId =
    typeof parsed.selectedProductId === "string"
      ? parsed.selectedProductId
      : fallbackProduct.id;
  const product = resolveProduct(requestedProductId) ?? fallbackProduct;

  const orientation: Orientation = product.allowOrientationToggle
    ? parseOrientation(parsed.orientation)
    : "landscape";

  const activeStep = parseStep(parsed.activeStep);

  const rawTransform = isRecord(parsed.transform) ? parsed.transform : {};
  const transform: CropTransform = {
    x: isFiniteNumber(rawTransform.x) ? rawTransform.x : 0,
    y: isFiniteNumber(rawTransform.y) ? rawTransform.y : 0,
    zoom: isFiniteNumber(rawTransform.zoom)
      ? Math.min(4, Math.max(1, rawTransform.zoom))
      : 1,
    rotation: isFiniteNumber(rawTransform.rotation) ? rawTransform.rotation : 0,
    croppedAreaPixels: parsePixelCropArea(rawTransform.croppedAreaPixels),
  };

  const rawBox = isRecord(parsed.box) ? parsed.box : {};
  const rawText = typeof rawBox.text === "string" ? rawBox.text : "";
  const rawFontId = typeof rawBox.fontId === "string" ? rawBox.fontId : "";
  const validFont =
    product.customFields.allowedFonts.find((f) => f.id === rawFontId) ??
    product.customFields.allowedFonts[0];

  const rawIconId = typeof rawBox.iconId === "string" ? rawBox.iconId : null;
  const validIconId =
    rawIconId !== null &&
    product.customFields.allowedIcons.some((i) => i.id === rawIconId)
      ? rawIconId
      : null;

  const box: BoxCustomization = {
    text: rawText.slice(0, product.customFields.maxLength),
    fontId: validFont?.id ?? "",
    iconId: validIconId,
    iconPosition: parseIconPosition(rawBox.iconPosition),
    textPosition: parseBoxElementPosition(
      rawBox.textPosition,
      product.customFields.defaultTextPosition,
    ),
    iconCoords: parseBoxElementPosition(
      rawBox.iconCoords,
      product.customFields.defaultIconPosition,
    ),
  };

  return {
    version: DRAFT_VERSION,
    savedAt: isFiniteNumber(parsed.savedAt) ? parsed.savedAt : Date.now(),
    selectedProductId: product.id,
    orientation,
    activeStep,
    transform,
    box,
    hasPhoto: parsed.hasPhoto === true,
  };
}

function openDraftDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persiste la foto original sin comprimir en IndexedDB (binario nativo sin inflación base64).
 */
export async function saveDraftPhoto(asset: LoadedImageAsset): Promise<void> {
  const db = await openDraftDatabase();
  if (!db) {
    return;
  }

  const record: StoredPhotoRecord = {
    blob: asset.originalFile,
    name: asset.originalFile.name || "foto-puzzle.jpg",
    type: asset.mimeType || asset.originalFile.type || "image/jpeg",
    lastModified: asset.originalFile.lastModified || Date.now(),
    naturalWidth: asset.naturalWidth,
    naturalHeight: asset.naturalHeight,
    fileSizeBytes: asset.fileSizeBytes,
    savedAt: Date.now(),
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(record, IDB_PHOTO_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Recupera la foto original guardada desde IndexedDB y crea un `ObjectURL` fresco.
 * Quien la recibe es responsable de liberar `objectUrl` con `URL.revokeObjectURL`.
 */
export async function loadDraftPhoto(): Promise<LoadedImageAsset | null> {
  const db = await openDraftDatabase();
  if (!db) {
    return null;
  }

  const record = await new Promise<StoredPhotoRecord | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, "readonly");
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(IDB_PHOTO_KEY);
      req.onsuccess = () => {
        const result = req.result;
        if (
          isRecord(result) &&
          result.blob instanceof Blob &&
          isFiniteNumber(result.naturalWidth) &&
          isFiniteNumber(result.naturalHeight) &&
          result.naturalWidth > 0 &&
          result.naturalHeight > 0
        ) {
          resolve(result as unknown as StoredPhotoRecord);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });

  if (!record) {
    return null;
  }

  try {
    const restoredFile =
      record.blob instanceof File
        ? record.blob
        : new File([record.blob], record.name || "foto-puzzle.jpg", {
            type: record.type || record.blob.type || "image/jpeg",
            lastModified: record.lastModified || Date.now(),
          });

    const objectUrl = URL.createObjectURL(restoredFile);
    return {
      objectUrl,
      originalFile: restoredFile,
      naturalWidth: record.naturalWidth,
      naturalHeight: record.naturalHeight,
      fileSizeBytes: record.fileSizeBytes || restoredFile.size,
      mimeType: record.type || restoredFile.type || "image/jpeg",
    };
  } catch {
    return null;
  }
}

export async function clearDraftPhoto(): Promise<void> {
  const db = await openDraftDatabase();
  if (!db) {
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      tx.objectStore(IDB_STORE_NAME).delete(IDB_PHOTO_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Limpia completamente el borrador guardado (`localStorage` + `IndexedDB`).
 * Se ejecuta al confirmar el pedido para ir a pagar o cuando el cliente elige empezar de cero.
 */
export async function clearSavedDraft(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }
  await clearDraftPhoto();
}

export interface PersistedConfirmedOrder {
  readonly order: OrderSuccessResponse;
  readonly productName: string;
  readonly savedAt: number;
}

/**
 * Guarda únicamente el comprobante liviano del último pedido confirmado (código TP-DDMM-XXXX,
 * links de Tiendanube y WhatsApp) por 24 h para que el cliente no pierda su código si fue a
 * Tiendanube en la misma pestaña y vuelve hacia atrás.
 */
export function saveLastConfirmedOrder(
  order: OrderSuccessResponse,
  productName: string,
): void {
  if (typeof window === "undefined") {
    return;
  }
  const payload: PersistedConfirmedOrder = {
    order,
    productName,
    savedAt: Date.now(),
  };
  try {
    window.localStorage.setItem(
      CONFIRMED_ORDER_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch {
    // Degradar en silencio en modo incógnito estricto
  }
}

export function loadLastConfirmedOrder(): PersistedConfirmedOrder | null {
  if (typeof window === "undefined") {
    return null;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CONFIRMED_ORDER_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed.order)) {
      return null;
    }

    const savedAt = isFiniteNumber(parsed.savedAt) ? parsed.savedAt : 0;
    if (Date.now() - savedAt > CONFIRMED_ORDER_TTL_MS) {
      clearLastConfirmedOrder();
      return null;
    }

    const { order } = parsed;
    if (
      order.ok !== true ||
      typeof order.referenceCode !== "string" ||
      typeof order.tiendanubeCartUrl !== "string" ||
      typeof order.whatsappFallbackUrl !== "string" ||
      typeof order.createdAtIso !== "string" ||
      typeof parsed.productName !== "string"
    ) {
      return null;
    }

    return {
      order: {
        ok: true,
        referenceCode: order.referenceCode as OrderSuccessResponse["referenceCode"],
        tiendanubeCartUrl: order.tiendanubeCartUrl,
        whatsappFallbackUrl: order.whatsappFallbackUrl,
        createdAtIso: order.createdAtIso,
      },
      productName: parsed.productName,
      savedAt,
    };
  } catch {
    return null;
  }
}

export function clearLastConfirmedOrder(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(CONFIRMED_ORDER_STORAGE_KEY);
  } catch {
    // Ignorar
  }
}
