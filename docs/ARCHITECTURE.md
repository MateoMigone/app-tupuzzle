# Arquitectura Técnica — Tu Puzzle (V1)

> Documento rector de arquitectura para la V1 de **Tu Puzzle** (`disena.tupuzzle.com.ar`): Web App *mobile-first*, sin base de datos, costo operativo **$0/mes** (Vercel Free + Resend Free) y diseño 100% *config-driven*.

---

## 1. Estructura de carpetas y responsabilidades (`src/`)

> **Migración inicial (Fase 1):** El boilerplate inicial de Next.js se migra de `app/` a `src/app/` y `tsconfig.json` actualiza el alias a `"@/*": ["./src/*"]`.

```text
tu-puzzle/
├── public/
│   └── assets/
│       ├── box/                  # Foto/imagen frontal limpia de la tapa de caja de madera (placeholder en V1 inicial)
│       ├── die-cuts/             # SVGs de troquel ilustrativo por variante de puzzle
│       └── icons/                # Galería cerrada de íconos SVG monocromáticos para la caja
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Server Component: metadata SEO, lang="es", fuentes next/font, min-h-dvh
│   │   ├── globals.css           # Tailwind v4 (@import "tailwindcss"), tokens de diseño y clases utilitarias
│   │   ├── page.tsx              # Server Component: shell principal que monta el flujo del diseñador
│   │   └── api/
│   │       └── orders/
│   │           └── route.ts      # Route Handler POST: valida FormData/tamaño, genera TP-DDMM-XXXX y envía mail
│   ├── config/
│   │   ├── fonts.ts              # Instancias next/font y resolución de fontFamily real para DOM y Canvas
│   │   ├── products.ts           # Catálogo tipado (ProductTemplate[]): tamaños, bleedMm, minDpi, URLs Tiendanube, caja
│   │   └── site.ts               # Constantes de marca (WhatsApp del taller, límites globales de payload, textos legales)
│   ├── types/
│   │   ├── product.ts            # ProductTemplate, BoxCustomization, CustomerInfo, OrderPayload, OrderResponse, etc.
│   │   └── editor.ts             # EditorState, LoadedImageAsset, CropTransform, PixelCropArea, ResolutionStatus
│   ├── components/               # UI pura y presentacional (sin llamadas directas a SDKs externos)
│   │   ├── layout/               # Header compacto, barra de pasos móvil, contenedor seguro (dvh)
│   │   ├── product/              # ProductSelector (tamaño/piezas + orientación horizontal/vertical)
│   │   ├── editor/               # PhotoUpload, PuzzleCropper (lazy via next/dynamic ssr:false), DieCutOverlay,
│   │   │                         # EditorControls (botones >= 44x44px), ResolutionWarning
│   │   ├── box/                  # BoxLidPreview (mix-blend-mode: multiply), BoxCustomizationForm (input >= 16px,
│   │   │                         # contador, selector de tipografía, galería de íconos + posición top/bottom)
│   │   └── checkout/             # OrderCheckoutForm, OrderConfirmation (código TP-DDMM-XXXX + redirect Tiendanube +
│   │                             # fallback WhatsApp), DownloadPreviewButton (preview con marca de agua)
│   ├── hooks/                    # Estado del editor, ciclo de vida de archivos y orquestación de envío
│   │   ├── usePuzzleDesigner.ts  # Estado central del flujo + cálculos derivados con useMemo (sin useEffect innecesarios)
│   │   ├── useImageUpload.ts     # Validación de archivo, decodificación EXIF, gestión y limpieza de ObjectURL
│   │   └── useOrderSubmission.ts # Orquesta export Canvas + preview caja + guard de peso + POST /api/orders + redirect
│   ├── lib/                      # Utilidades puras, deterministas y sin dependencia de React
│   │   ├── geometry.ts           # Dimensiones efectivas según orientación, aspectRatio y expansión de recorte con sangrado
│   │   ├── dpi.ts                # Cálculo de DPI efectivo sobre píxeles recortados reales vs. pulgadas físicas
│   │   ├── exif.ts               # Normalización de orientación EXIF en fotos de celulares
│   │   ├── canvas-export.ts      # Motor HTML5 Canvas: foto final con bleed (sin troquel), captura tapa caja y preview con marca de agua
│   │   ├── reference-code.ts     # Generador de TP-DDMM-XXXX (alfabeto seguro sin O, 0, I, 1, L; TZ Argentina)
│   │   ├── validation.ts         # Filtro de emojis nativos, validación de formulario (es-AR), magic bytes JPEG y límites
│   │   └── whatsapp.ts           # Construcción de link https://wa.me/... con mensaje prearmado y código TP-DDMM-XXXX
│   └── services/                 # Integraciones externas desacopladas detrás de interfaces
│       └── email/
│           ├── email-service.interface.ts  # Contrato OrderEmailService
│           ├── resend-email.service.ts     # Implementación con Resend + plantilla HTML del pedido para el taller
│           └── index.ts                    # Instancia/factory consumida únicamente por /api/orders
```

### Reglas de dependencia entre capas
- `src/components/` solo importa de `src/types/`, `src/config/`, `src/hooks/` y `src/lib/` (nunca de `src/services/`).
- `src/lib/` es 100% puro (no importa React ni SDKs de terceros).
- `src/app/api/orders/route.ts` depende de la interfaz `OrderEmailService`, no directamente del SDK de Resend.
- Las páginas (`page.tsx`, `layout.tsx`) permanecen como **Server Components**; `"use client"` se limita al árbol interactivo del diseñador y sus componentes hoja.

---

## 2. Definición de los tipos principales

Todos los tipos respetan `strict: true` y **prohíben `any`**.

### 2.1. Plantilla de producto y personalización de caja (`src/types/product.ts`)

```ts
export type ProductCategory = "puzzle";

export type Orientation = "landscape" | "portrait";

export type BoxIconPosition = "top" | "bottom";

export interface DimensionsMm {
  readonly width: number;
  readonly height: number;
}

export interface BoxFontOption {
  readonly id: string;
  readonly label: string;
  /** Variable CSS expuesta por next/font para uso en DOM/Tailwind (ej. "--font-playfair") */
  readonly cssVariable: string;
  /**
   * Familia tipográfica resuelta para HTML5 Canvas (`ctx.font`), proveniente de
   * `next/font` (`.style.fontFamily`) o resuelta vía `getComputedStyle`.
   * Nunca debe pasar `var(--font-...)` directamente a `ctx.font`.
   */
  readonly canvasFontFamily: string;
  /** Peso por defecto usado tanto en la vista previa DOM como en Canvas */
  readonly fontWeight: number;
}

export interface BoxIconOption {
  readonly id: string;
  readonly label: string;
  /** Ruta pública al SVG monocromático (ej. "/assets/icons/heart.svg") */
  readonly svgPath: string;
}

export interface BoxCustomFieldsConfig {
  readonly maxLength: number;
  readonly placeholder: string;
  readonly boxBackgroundImagePath: string;
  readonly allowedFonts: readonly BoxFontOption[];
  readonly allowedIcons: readonly BoxIconOption[];
  readonly allowedIconPositions: readonly BoxIconPosition[];
}

export interface ProductTemplate {
  readonly id: string;
  readonly name: string;
  readonly pieceCount: number;
  readonly category: ProductCategory;
  /** Medidas físicas de corte final (sin sangrado) en orientación base (landscape) */
  readonly dimensionsMm: DimensionsMm;
  /** Margen de sangrado uniforme por lado en milímetros */
  readonly bleedMm: number;
  /** Resolución mínima recomendada para activar alerta reactiva */
  readonly minDpi: number;
  /** Resolución objetivo máxima al exportar (por defecto 300 DPI) */
  readonly exportTargetDpi: number;
  /** Proporción base width / height (se invierte dinámicamente en portrait) */
  readonly aspectRatio: number;
  readonly allowOrientationToggle: boolean;
  /** Ruta opcional al SVG ilustrativo del troquel (nunca se exporta en la imagen final) */
  readonly overlaySvgPath?: string;
  /** URL directa al carrito de Tiendanube para esta variante */
  readonly tiendanubeCartUrl: string;
  readonly customFields: BoxCustomFieldsConfig;
}

export interface BoxCustomization {
  readonly text: string;
  readonly fontId: string;
  readonly iconId: string | null;
  readonly iconPosition: BoxIconPosition;
}
```

### 2.2. Estado del editor y resolución (`src/types/editor.ts`)

```ts
import type { BoxCustomization, Orientation } from "./product";

export interface LoadedImageAsset {
  readonly objectUrl: string;
  readonly originalFile: File;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
  readonly fileSizeBytes: number;
  readonly mimeType: string;
}

export interface PixelCropArea {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CropTransform {
  /** Desplazamiento visual del cropper */
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  /** Rotación en grados (0, 90, 180, 270 o ángulo libre controlado) */
  readonly rotation: number;
  /** Coordenadas exactas del área de corte (sin bleed) en píxeles de la imagen original */
  readonly croppedAreaPixels: PixelCropArea | null;
}

export type ResolutionSeverity = "ok" | "warning" | "critical";

export interface ResolutionStatus {
  readonly effectiveDpi: number;
  readonly minDpi: number;
  readonly isBelowMinDpi: boolean;
  readonly severity: ResolutionSeverity;
}

export type DesignerStep = "product" | "photo" | "box" | "checkout";

export interface EditorState {
  readonly selectedProductId: string;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset | null;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
  readonly activeStep: DesignerStep;
}
```

### 2.3. Contrato de pedido (`OrderPayload` y `OrderResponse` en `src/types/product.ts`)

> El envío HTTP a `POST /api/orders` usa **`multipart/form-data`** para evitar el sobrecosto de +33% de Base64. `OrderMetadata` viaja serializado en el campo `metadata`, acompañado de los binarios `printImage` y `boxPreviewImage`.

```ts
/** Código de referencia único generado en el servidor: TP-DDMM-XXXX */
export type ReferenceCode = `TP-${string}-${string}`;

export interface CustomerInfo {
  readonly fullName: string;
  readonly email: string;
  readonly whatsapp: string;
  readonly instagramHandle?: string;
}

export interface OrderMetadata {
  readonly productId: string;
  readonly orientation: Orientation;
  readonly effectiveDpi: number;
  readonly lowResolutionAccepted: boolean;
  readonly exportQuality: number;
  readonly exportPixelDimensions: {
    readonly width: number;
    readonly height: number;
  };
  readonly box: BoxCustomization;
  readonly customer: CustomerInfo;
}

/** Representación tipada del payload completo (cliente -> FormData -> servidor) */
export interface OrderPayload {
  readonly metadata: OrderMetadata;
  /** JPEG de alta calidad recortado desde la imagen original con bleedMm y sin troquel */
  readonly printImage: Blob;
  /** Captura ligera (JPEG) de la vista previa de la tapa de la caja */
  readonly boxPreviewImage: Blob;
}

export type OrderErrorCode =
  | "VALIDATION_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "EMAIL_DELIVERY_ERROR"
  | "INTERNAL_ERROR";

export interface OrderSuccessResponse {
  readonly ok: true;
  readonly referenceCode: ReferenceCode;
  readonly tiendanubeCartUrl: string;
  readonly whatsappFallbackUrl: string;
  readonly createdAtIso: string;
}

export interface OrderErrorResponse {
  readonly ok: false;
  readonly code: OrderErrorCode;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

export type OrderResponse = OrderSuccessResponse | OrderErrorResponse;
```

---

## 3. Elección técnica: Editor de imágenes y exportación en Canvas

### Recomendación: **`react-easy-crop` (interacción táctil) + motor propio en HTML5 Canvas (`src/lib/canvas-export.ts`)**

| Criterio | `react-easy-crop` + Canvas nativo *(Recomendada)* | `cropperjs` / `react-cropper` | `react-konva` / `fabric` | Gestos 100% custom desde cero |
| :--- | :--- | :--- | :--- | :--- |
| **Peso del bundle (gzip)** | **~7–8 KB** (cargado vía `next/dynamic`, `ssr: false`) | ~25–35 KB | ~120–250+ KB | 0 KB |
| **Táctil en Instagram / WhatsApp WebViews** | Excelente: pan 1 dedo, pinch-to-zoom 2 dedos, `touch-action: none` nativo y render CSS GPU a 60fps | Irregular en iOS WKWebView; manipulación DOM imperativa | Pesado en RAM/CPU para celulares de gama baja | Alto riesgo de bugs de pinch/rotación en Safari iOS |
| **Separación Preview vs. Exportación** | **Total**: el preview usa `<img>` acelerado por GPU; la exportación procesa en Canvas desde el archivo original | Mezcla DOM y Canvas; requiere re-render frecuente | Mantiene escena completa en memoria | Total, pero mayor costo de desarrollo y QA |
| **Sangrado (`bleedMm`) y sin troquel quemado** | **Exacto**: recibe `croppedAreaPixels` del área de corte y nuestro Canvas expande el rectángulo en `bleedMm` sin dibujar el SVG | Posible, pero menos transparente con rotación + bleed | Posible, pero sobredimensionado para V1 | Exacto |
| **Mantenimiento y React 19** | Liviana, enfocada y estable | Wrappers de React desactualizados | Sobredimensionada para V1 | Mantenimiento propio continuo |

### Detalles técnicos clave del motor de imagen y Canvas

1. **Orientación EXIF garantizada (iOS / Android):**
   - Al cargar la imagen en `useImageUpload.ts`, se decodifica con `createImageBitmap(file, { imageOrientation: "from-image" })` (con fallback seguro a `HTMLImageElement.decode()`), garantizando que `naturalWidth`, `naturalHeight` y la orientación coincidan entre el preview DOM y `ctx.drawImage()` incluso en navegadores integrados de Instagram y WhatsApp.

2. **Fuentes tipográficas reales en HTML5 Canvas (tapa de caja y vista previa descargable):**
   - HTML5 Canvas **no resuelve variables CSS** como `var(--font-playfair)` en `ctx.font`, provocando fallbacks silenciosos a `sans-serif` en Safari iOS y Chrome móvil.
   - Regla obligatoria para `canvas-export.ts`:
     1. Esperar explícitamente `await document.fonts.ready` (y opcionalmente `document.fonts.load(...)` para la fuente elegida) antes de dibujar texto en Canvas.
     2. Pasar a `ctx.font` el valor resuelto en `BoxFontOption.canvasFontFamily` (obtenido desde `next/font` `.style.fontFamily` o vía `getComputedStyle(document.documentElement).getPropertyValue(cssVariable)`), nunca `var(--...)`.

3. **Cálculo de sangrado (`bleedMm`) sin alterar el encuadre del usuario:**
   - El área visible del cropper representa el **tamaño final de corte** (`widthMm × heightMm`).
   - Al exportar, `geometry.ts` expande `croppedAreaPixels` proporcionalmente en `bleedPxX = (croppedAreaPixels.width / effectiveWidthMm) * bleedMm` y `bleedPxY = (croppedAreaPixels.height / effectiveHeightMm) * bleedMm` sobre la imagen original rotada.
   - Si el recorte toca el borde exacto de la foto original (sin píxeles extra disponibles), el motor aplica **extensión por espejo (*mirror bleed*)** en la franja de sangrado faltante para evitar bordes blancos en el corte.

4. **Guía del troquel SVG y limpieza de memoria:**
   - El troquel SVG se superpone únicamente en el DOM (`pointer-events-none select-none`) y nunca se dibuja en el Canvas de impresión.
   - Todo `ObjectURL` se libera con `URL.revokeObjectURL()` al reemplazar la foto o desmontar el editor. Cada Canvas temporal se libera inmediatamente (`canvas.width = 0; canvas.height = 0` e `imageBitmap.close()`).

5. **Cálculo reactivo de DPI efectivo:**
   - Derivado con `useMemo` a partir de `croppedAreaPixels` y las dimensiones físicas según orientación (sin `useEffect`):
     - `dpiX = croppedAreaPixels.width / (effectiveWidthMm / 25.4)`
     - `dpiY = croppedAreaPixels.height / (effectiveHeightMm / 25.4)`
     - `effectiveDpi = Math.floor(Math.min(dpiX, dpiY))`

---

## 4. Estrategia para respetar el límite de 4.5 MB de Vercel en `/api/orders`

El límite duro del body en Vercel Serverless Functions es **4.5 MB**. Para garantizar cero errores `413 Payload Too Large` sin sacrificar calidad para Illustrator, aplicamos **cinco capas de control**:

### 1. Transporte binario con `multipart/form-data` (sin Base64)
- Evita el overhead del +33% de Base64 dentro de JSON. El overhead de los límites multipart es < 2 KB.

### 2. Presupuesto estricto de payload
| Componente | Presupuesto máximo | Especificación |
| :--- | :---: | :--- |
| `metadata` (JSON) | `< 5 KB` | Datos del cliente, producto, caja, DPI y dimensiones |
| `boxPreviewImage` (JPEG) | `~60–150 KB` | Captura ligera de la tapa (`max 800px`, calidad `0.78`) |
| `printImage` (JPEG) | **`<= 3.55 MB`** | Foto recortada con sangrado desde original, sin troquel |
| **Tope cliente (`MAX_CLIENT_PAYLOAD_BYTES`)** | **`3.8 MB`** | Margen de seguridad de ~700 KB respecto a 4.5 MB |
| **Tope servidor (`MAX_SERVER_PAYLOAD_BYTES`)** | **`4.2 MB`** | Validación defensiva en `/api/orders` |

### 3. Dimensionado inteligente a 300 DPI físicos (sin *upscaling* ni crashes en iOS)
- Se calcula el techo de píxeles a `product.exportTargetDpi` (300 DPI) incluyendo sangrado (`widthMm + 2 * bleedMm`), aplicando `Math.min(croppedBleedPx, maxTargetPx)` para nunca hacer *upscaling* artificial.
- Se respeta un techo seguro de área de Canvas (`<= 14 MP`) para evitar fallos de memoria en Safari iOS (~16.7 MP).

### 4. Compresión adaptativa escalonada dentro del rango de calidad (`0.95` → `0.92`)
1. **Intento 1 (óptimo):** Resolución objetivo (`<= 300 DPI`), JPEG calidad **`0.95`**.
2. **Intento 2:** Misma resolución, JPEG calidad **`0.92`** (dentro del rango `0.92`–`0.95` del PRD).
3. **Intento 3 (fotos de entropía extrema):** Techo a `250 DPI` con calidad **`0.92`**.
4. **Intento 4 (salvaguarda):** Calidad `0.88` a `220 DPI` (informado en `metadata.exportQuality` al taller).
5. **Bloqueo seguro:** Si aun así supera `3.8 MB`, el cliente bloquea el envío antes del `fetch` con mensaje claro en español.

### 5. Validación defensiva en `src/app/api/orders/route.ts` y entrega vía Resend
- Verifica `Content-Length`, tamaño real de cada `File`, magic bytes JPEG (`FF D8 FF`) y campos requeridos; responde `400`, `413`, `415` o `500` en JSON estructurado (`OrderErrorResponse`).
- Genera el código `TP-DDMM-XXXX` en servidor usando `crypto.randomInt` sobre el alfabeto seguro `23456789ABCDEFGHJKMNPQRSTUVWXYZ` y fecha en zona horaria `America/Argentina/Buenos_Aires`.
- Envía adjuntos binarios vía `OrderEmailService` (Resend soporta hasta 40 MB por email). Si falla la entrega, responde `500` sin redirigir a Tiendanube para que el usuario pueda reintentar o continuar por WhatsApp.
