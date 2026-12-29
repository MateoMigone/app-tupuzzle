"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SITE_CONFIG } from "@/config/site";
import {
  readOrientedImageDimensions,
  validateImageFile,
} from "@/lib/exif";
import type { LoadedImageAsset } from "@/types/editor";

export interface UseImageUploadOptions {
  readonly onImageLoaded: (asset: LoadedImageAsset | null) => void;
}

export interface UseImageUploadResult {
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly clearError: () => void;
  readonly handleFileSelect: (file: File | null) => Promise<void>;
  readonly clearImage: () => void;
}

export function useImageUpload({
  onImageLoaded,
}: UseImageUploadOptions): UseImageUploadResult {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeObjectUrlRef = useRef<string | null>(null);
  const requestCounterRef = useRef(0);

  const revokeActiveUrl = useCallback(() => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  }, []);

  // Limpieza obligatoria de memoria al desmontar el componente
  useEffect(() => {
    return () => {
      requestCounterRef.current += 1;
      revokeActiveUrl();
    };
  }, [revokeActiveUrl]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearImage = useCallback(() => {
    requestCounterRef.current += 1;
    revokeActiveUrl();
    setError(null);
    setIsLoading(false);
    onImageLoaded(null);
  }, [onImageLoaded, revokeActiveUrl]);

  const handleFileSelect = useCallback(
    async (file: File | null) => {
      if (!file) {
        return;
      }

      const validation = validateImageFile(file, SITE_CONFIG.maxUploadFileBytes);
      if (!validation.ok) {
        setError(validation.message);
        return;
      }

      const requestId = requestCounterRef.current + 1;
      requestCounterRef.current = requestId;
      setError(null);
      setIsLoading(true);

      const candidateUrl = URL.createObjectURL(file);

      try {
        const dimensions = await readOrientedImageDimensions(file, candidateUrl);

        // Si el usuario eligió otra imagen o desmontó mientras decodificaba, liberar el URL obsoleto
        if (requestCounterRef.current !== requestId) {
          URL.revokeObjectURL(candidateUrl);
          return;
        }

        revokeActiveUrl();
        activeObjectUrlRef.current = candidateUrl;

        onImageLoaded({
          objectUrl: candidateUrl,
          originalFile: file,
          naturalWidth: dimensions.width,
          naturalHeight: dimensions.height,
          fileSizeBytes: file.size,
          mimeType: validation.resolvedMimeType,
        });
      } catch {
        URL.revokeObjectURL(candidateUrl);
        if (requestCounterRef.current === requestId) {
          setError(
            "No pudimos leer esa imagen. Verificá que el archivo no esté dañado e intentá con otra foto.",
          );
        }
      } finally {
        if (requestCounterRef.current === requestId) {
          setIsLoading(false);
        }
      }
    },
    [onImageLoaded, revokeActiveUrl],
  );

  return {
    isLoading,
    error,
    clearError,
    handleFileSelect,
    clearImage,
  };
}
