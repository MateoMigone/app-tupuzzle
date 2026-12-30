"use client";

import { useCallback, useState } from "react";
import Cropper, { type Area, type Point, type Size } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { DieCutOverlay } from "@/components/editor/DieCutOverlay";
import type { CropTransform } from "@/types/editor";
import type { Orientation } from "@/types/product";

export interface PuzzleCropperCanvasProps {
  readonly imageUrl: string;
  readonly aspectRatio: number;
  readonly orientation: Orientation;
  readonly overlaySvgPath?: string;
  readonly overlayNativeOrientation?: Orientation;
  readonly showDieCut?: boolean;
  readonly transform: CropTransform;
  readonly minZoom?: number;
  readonly maxZoom?: number;
  readonly onTransformChange: (partial: Partial<CropTransform>) => void;
  readonly onCropSizeChange?: (size: Size) => void;
}

export default function PuzzleCropperCanvas({
  imageUrl,
  aspectRatio,
  orientation,
  overlaySvgPath,
  overlayNativeOrientation,
  showDieCut = true,
  transform,
  minZoom = 1,
  maxZoom = 4,
  onTransformChange,
  onCropSizeChange,
}: PuzzleCropperCanvasProps) {
  const [cropSize, setCropSize] = useState<Size | null>(null);

  const handleCropChange = useCallback(
    (location: Point) => {
      onTransformChange({ x: location.x, y: location.y });
    },
    [onTransformChange],
  );

  const handleZoomChange = useCallback(
    (zoom: number) => {
      onTransformChange({ zoom });
    },
    [onTransformChange],
  );

  const handleRotationChange = useCallback(
    (rotation: number) => {
      onTransformChange({ rotation });
    },
    [onTransformChange],
  );

  const handleCropAreaUpdate = useCallback(
    (_croppedArea: Area, croppedAreaPixels: Area) => {
      onTransformChange({
        croppedAreaPixels: {
          x: croppedAreaPixels.x,
          y: croppedAreaPixels.y,
          width: croppedAreaPixels.width,
          height: croppedAreaPixels.height,
        },
      });
    },
    [onTransformChange],
  );

  const handleCropSizeChange = useCallback(
    (nextSize: Size) => {
      setCropSize((prev) => {
        if (
          prev &&
          Math.abs(prev.width - nextSize.width) < 0.5 &&
          Math.abs(prev.height - nextSize.height) < 0.5
        ) {
          return prev;
        }
        return nextSize;
      });
      onCropSizeChange?.(nextSize);
    },
    [onCropSizeChange],
  );

  return (
    <div
      className="relative h-[min(58dvh,440px)] min-h-[280px] w-full overflow-hidden rounded-2xl bg-[#181411] touch-none select-none"
      aria-label="Área interactiva de recorte de foto"
    >
      <Cropper
        image={imageUrl}
        crop={{ x: transform.x, y: transform.y }}
        zoom={transform.zoom}
        rotation={transform.rotation}
        aspect={aspectRatio}
        minZoom={minZoom}
        maxZoom={maxZoom}
        cropShape="rect"
        objectFit="contain"
        showGrid={false}
        restrictPosition
        disableAutomaticStylesInjection
        onCropChange={handleCropChange}
        onZoomChange={handleZoomChange}
        onRotationChange={handleRotationChange}
        onCropAreaChange={handleCropAreaUpdate}
        onCropComplete={handleCropAreaUpdate}
        onCropSizeChange={handleCropSizeChange}
        mediaProps={{
          draggable: false,
        }}
        cropperProps={{
          "aria-label": "Encuadre de foto con gestos táctiles",
        }}
        style={{
          containerStyle: {
            touchAction: "none",
            userSelect: "none",
            WebkitUserSelect: "none",
          },
          cropAreaStyle: {
            touchAction: "none",
            userSelect: "none",
            WebkitUserSelect: "none",
          },
        }}
        classes={{
          containerClassName: "touch-none select-none",
          mediaClassName: "select-none",
          cropAreaClassName:
            "!border-2 !border-white/95 !shadow-[0_0_0_9999px_rgba(24,20,17,0.58)]",
        }}
      />

      {showDieCut && overlaySvgPath && cropSize && (
        <DieCutOverlay
          svgPath={overlaySvgPath}
          orientation={orientation}
          nativeOrientation={overlayNativeOrientation}
          cropWidth={cropSize.width}
          cropHeight={cropSize.height}
        />
      )}
    </div>
  );
}
