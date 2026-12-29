"use client";

import { useCallback, useMemo, useState } from "react";
import { getDefaultProduct, getProductById } from "@/config/products";
import {
  calculateResolutionStatus,
  estimateInitialResolutionStatus,
} from "@/lib/dpi";
import {
  getDimensionsWithBleedMm,
  getEffectiveAspectRatio,
  getEffectiveDimensionsMm,
} from "@/lib/geometry";
import type {
  CropTransform,
  DesignerStep,
  EditorState,
  LoadedImageAsset,
  ResolutionStatus,
} from "@/types/editor";
import type {
  BoxCustomization,
  DimensionsMm,
  Orientation,
  ProductTemplate,
} from "@/types/product";

const INITIAL_TRANSFORM: CropTransform = {
  x: 0,
  y: 0,
  zoom: 1,
  rotation: 0,
  croppedAreaPixels: null,
};

function createInitialState(initialProduct: ProductTemplate): EditorState {
  const defaultFontId = initialProduct.customFields.allowedFonts[0]?.id ?? "";
  const defaultIconPosition =
    initialProduct.customFields.allowedIconPositions[0] ?? "top";

  return {
    selectedProductId: initialProduct.id,
    orientation: "landscape",
    image: null,
    transform: INITIAL_TRANSFORM,
    box: {
      text: "",
      fontId: defaultFontId,
      iconId: null,
      iconPosition: defaultIconPosition,
    },
    activeStep: "product",
  };
}

export interface UsePuzzleDesignerResult {
  readonly state: EditorState;
  readonly selectedProduct: ProductTemplate;
  readonly effectiveDimensionsMm: DimensionsMm;
  readonly dimensionsWithBleedMm: DimensionsMm;
  readonly effectiveAspectRatio: number;
  readonly resolutionStatus: ResolutionStatus | null;
  readonly selectProduct: (productId: string) => void;
  readonly setOrientation: (orientation: Orientation) => void;
  readonly setActiveStep: (step: DesignerStep) => void;
  readonly setImage: (image: LoadedImageAsset | null) => void;
  readonly updateTransform: (partial: Partial<CropTransform>) => void;
  readonly updateBox: (partial: Partial<BoxCustomization>) => void;
}

export function usePuzzleDesigner(
  products: readonly ProductTemplate[],
): UsePuzzleDesignerResult {
  const fallbackProduct = products[0] ?? getDefaultProduct();
  const [state, setState] = useState<EditorState>(() =>
    createInitialState(getDefaultProduct()),
  );

  const selectedProduct = useMemo<ProductTemplate>(() => {
    return (
      products.find((item) => item.id === state.selectedProductId) ??
      getProductById(state.selectedProductId) ??
      fallbackProduct
    );
  }, [products, state.selectedProductId, fallbackProduct]);

  const effectiveDimensionsMm = useMemo(
    () => getEffectiveDimensionsMm(selectedProduct, state.orientation),
    [selectedProduct, state.orientation],
  );

  const dimensionsWithBleedMm = useMemo(
    () => getDimensionsWithBleedMm(selectedProduct, state.orientation),
    [selectedProduct, state.orientation],
  );

  const effectiveAspectRatio = useMemo(
    () => getEffectiveAspectRatio(selectedProduct, state.orientation),
    [selectedProduct, state.orientation],
  );

  const resolutionStatus = useMemo<ResolutionStatus | null>(() => {
    if (!state.image) {
      return null;
    }
    if (state.transform.croppedAreaPixels) {
      return calculateResolutionStatus(
        state.transform.croppedAreaPixels,
        effectiveDimensionsMm,
        selectedProduct.minDpi,
      );
    }
    return estimateInitialResolutionStatus(
      state.image.naturalWidth,
      state.image.naturalHeight,
      effectiveDimensionsMm,
      selectedProduct.minDpi,
    );
  }, [
    state.image,
    state.transform.croppedAreaPixels,
    effectiveDimensionsMm,
    selectedProduct.minDpi,
  ]);

  const selectProduct = useCallback(
    (productId: string) => {
      const nextProduct =
        products.find((item) => item.id === productId) ??
        getProductById(productId);
      if (!nextProduct) {
        return;
      }

      setState((prev) => {
        const fontStillAllowed = nextProduct.customFields.allowedFonts.some(
          (font) => font.id === prev.box.fontId,
        );
        const iconStillAllowed =
          prev.box.iconId === null ||
          nextProduct.customFields.allowedIcons.some(
            (icon) => icon.id === prev.box.iconId,
          );
        const nextOrientation: Orientation = nextProduct.allowOrientationToggle
          ? prev.orientation
          : "landscape";

        return {
          ...prev,
          selectedProductId: nextProduct.id,
          orientation: nextOrientation,
          transform: {
            ...prev.transform,
            x: 0,
            y: 0,
            zoom: 1,
            croppedAreaPixels: null,
          },
          box: {
            ...prev.box,
            text: prev.box.text.slice(0, nextProduct.customFields.maxLength),
            fontId: fontStillAllowed
              ? prev.box.fontId
              : (nextProduct.customFields.allowedFonts[0]?.id ?? ""),
            iconId: iconStillAllowed ? prev.box.iconId : null,
          },
        };
      });
    },
    [products],
  );

  const setOrientation = useCallback(
    (orientation: Orientation) => {
      if (!selectedProduct.allowOrientationToggle) {
        return;
      }
      setState((prev) => {
        if (prev.orientation === orientation) {
          return prev;
        }
        return {
          ...prev,
          orientation,
          transform: {
            ...prev.transform,
            x: 0,
            y: 0,
            zoom: 1,
            croppedAreaPixels: null,
          },
        };
      });
    },
    [selectedProduct.allowOrientationToggle],
  );

  const setActiveStep = useCallback((activeStep: DesignerStep) => {
    setState((prev) => ({ ...prev, activeStep }));
  }, []);

  const setImage = useCallback((image: LoadedImageAsset | null) => {
    setState((prev) => ({
      ...prev,
      image,
      transform: INITIAL_TRANSFORM,
    }));
  }, []);

  const updateTransform = useCallback((partial: Partial<CropTransform>) => {
    setState((prev) => ({
      ...prev,
      transform: {
        ...prev.transform,
        ...partial,
      },
    }));
  }, []);

  const updateBox = useCallback((partial: Partial<BoxCustomization>) => {
    setState((prev) => ({
      ...prev,
      box: {
        ...prev.box,
        ...partial,
      },
    }));
  }, []);

  return {
    state,
    selectedProduct,
    effectiveDimensionsMm,
    dimensionsWithBleedMm,
    effectiveAspectRatio,
    resolutionStatus,
    selectProduct,
    setOrientation,
    setActiveStep,
    setImage,
    updateTransform,
    updateBox,
  };
}
