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
  /** Rotación en grados (0, 90, 180, 270 o ángulo controlado) */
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
