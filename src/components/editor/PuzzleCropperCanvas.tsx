"use client";

import { useCallback } from "react";
import Cropper, { type Area, type Point, type Size } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import type { CropTransform } from "@/types/editor";

export interface PuzzleCropperCanvasProps {
  readonly imageUrl: string;
  readonly aspectRatio: number;
  readonly transform: CropTransform;
  readonly minZoom?: number;
  readonly maxZoom?: number;
  readonly onTransformChange: (partial: Partial<CropTransform>) => void;
  readonly onCropSizeChange?: (size: Size) => void;
}

export default function PuzzleCropperCanvas({
  imageUrl,
  aspectRatio,
  transform,
  minZoom = 1,
  maxZoom = 4,
  onTransformChange,
  onCropSizeChange,
}: PuzzleCropperCanvasProps) {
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
        objectFit="cover"
        showGrid={false}
        restrictPosition
        disableAutomaticStylesInjection
        onCropChange={handleCropChange}
        onZoomChange={handleZoomChange}
        onRotationChange={handleRotationChange}
        onCropAreaChange={handleCropAreaUpdate}
        onCropComplete={handleCropAreaUpdate}
        onCropSizeChange={onCropSizeChange}
        mediaProps={{
          draggable: false,
        }}
        cropperProps={{
          "aria-label": "Encuadre de foto con gestos táctiles",
          style: {
            touchAction: "none",
            userSelect: "none",
            WebkitUserSelect: "none",
          },
        }}
        classes={{
          containerClassName: "touch-none select-none",
          mediaClassName: "select-none",
          cropAreaClassName: "!border-2 !border-white/90 !shadow-[0_0_0_9999px_rgba(24,20,17,0.58)]",
        }}
      />
    </div>
  );
}
