"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDefaultProduct, getProductById } from "@/config/products";
import {
  calculateResolutionStatus,
  estimateInitialResolutionStatus,
} from "@/lib/dpi";
import {
  clearDraftPhoto,
  clearSavedDraft,
  loadDraftMetadata,
  loadDraftPhoto,
  type PersistedDesignerDraft,
  saveDraftMetadata,
  saveDraftPhoto,
} from "@/lib/draft-storage";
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

const AUTOSAVE_DEBOUNCE_MS = 220;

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
      textPosition: initialProduct.customFields.defaultTextPosition,
      iconCoords: initialProduct.customFields.defaultIconPosition,
    },
    activeStep: "product",
  };
}

function isUntouchedDefaultState(
  state: EditorState,
  defaultProduct: ProductTemplate,
): boolean {
  const defaultFontId = defaultProduct.customFields.allowedFonts[0]?.id ?? "";
  const defaultIconPos =
    defaultProduct.customFields.allowedIconPositions[0] ?? "top";
  const defTextPos = defaultProduct.customFields.defaultTextPosition;
  const defIconCoords = defaultProduct.customFields.defaultIconPosition;

  return (
    state.selectedProductId === defaultProduct.id &&
    state.orientation === "landscape" &&
    state.activeStep === "product" &&
    state.image === null &&
    state.box.text === "" &&
    state.box.fontId === defaultFontId &&
    state.box.iconId === null &&
    state.box.iconPosition === defaultIconPos &&
    Math.abs(state.box.textPosition.x - defTextPos.x) < 0.1 &&
    Math.abs(state.box.textPosition.y - defTextPos.y) < 0.1 &&
    Math.abs(state.box.iconCoords.x - defIconCoords.x) < 0.1 &&
    Math.abs(state.box.iconCoords.y - defIconCoords.y) < 0.1
  );
}

function buildDraftMetadata(state: EditorState): PersistedDesignerDraft {
  return {
    version: 1,
    savedAt: Date.now(),
    selectedProductId: state.selectedProductId,
    orientation: state.orientation,
    activeStep: state.activeStep,
    transform: state.transform,
    box: state.box,
    hasPhoto: state.image !== null,
  };
}

export interface UsePuzzleDesignerOptions {
  /** Pausa el autoguardado (ej. cuando el pedido ya fue confirmado y se limpió el borrador) */
  readonly pauseAutosave?: boolean;
}

export interface UsePuzzleDesignerResult {
  readonly state: EditorState;
  readonly selectedProduct: ProductTemplate;
  readonly effectiveDimensionsMm: DimensionsMm;
  readonly dimensionsWithBleedMm: DimensionsMm;
  readonly effectiveAspectRatio: number;
  readonly resolutionStatus: ResolutionStatus | null;
  readonly hasRestoredDraft: boolean;
  readonly selectProduct: (productId: string) => void;
  readonly setOrientation: (orientation: Orientation) => void;
  readonly setActiveStep: (step: DesignerStep) => void;
  readonly setImage: (image: LoadedImageAsset | null) => void;
  readonly updateTransform: (partial: Partial<CropTransform>) => void;
  readonly updateBox: (partial: Partial<BoxCustomization>) => void;
  readonly dismissRestoredDraftNotice: () => void;
  readonly resetDesigner: () => Promise<void>;
}

export function usePuzzleDesigner(
  products: readonly ProductTemplate[],
  options?: UsePuzzleDesignerOptions,
): UsePuzzleDesignerResult {
  const pauseAutosave = options?.pauseAutosave === true;
  const defaultProduct = useMemo(() => getDefaultProduct(), []);
  const fallbackProduct = products[0] ?? defaultProduct;

  const [state, setState] = useState<EditorState>(() =>
    createInitialState(defaultProduct),
  );
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  const isHydratedRef = useRef(false);
  const hasPersistedOnceRef = useRef(false);
  const hydratedObjectUrlRef = useRef<string | null>(null);
  const lastSavedPhotoFileRef = useRef<File | null>(null);
  const pendingDraftRef = useRef<PersistedDesignerDraft | null>(null);
  const pauseAutosaveRef = useRef(pauseAutosave);

  useEffect(() => {
    pauseAutosaveRef.current = pauseAutosave;
    if (pauseAutosave) {
      pendingDraftRef.current = null;
      hasPersistedOnceRef.current = false;
      lastSavedPhotoFileRef.current = null;
    }
  }, [pauseAutosave]);

  const revokeHydratedUrl = useCallback(() => {
    if (hydratedObjectUrlRef.current) {
      URL.revokeObjectURL(hydratedObjectUrlRef.current);
      hydratedObjectUrlRef.current = null;
    }
  }, []);

  // 1. Hidratación segura al montar en cliente (localStorage + IndexedDB)
  useEffect(() => {
    let cancelled = false;

    const resolveProduct = (productId: string) =>
      products.find((item) => item.id === productId) ?? getProductById(productId);

    async function hydrate() {
      const savedDraft = loadDraftMetadata(resolveProduct, defaultProduct);
      if (!savedDraft) {
        isHydratedRef.current = true;
        return;
      }

      let restoredImage: LoadedImageAsset | null = null;
      if (savedDraft.hasPhoto) {
        restoredImage = await loadDraftPhoto();
      }

      if (cancelled) {
        if (restoredImage) {
          URL.revokeObjectURL(restoredImage.objectUrl);
        }
        return;
      }

      if (restoredImage) {
        hydratedObjectUrlRef.current = restoredImage.objectUrl;
        lastSavedPhotoFileRef.current = restoredImage.originalFile;
      }

      // Si el paso guardado requería foto pero el navegador purgó IndexedDB, volvemos al Paso 2
      const safeStep: DesignerStep =
        restoredImage === null &&
        (savedDraft.activeStep === "box" || savedDraft.activeStep === "checkout")
          ? "photo"
          : savedDraft.activeStep;

      hasPersistedOnceRef.current = true;
      isHydratedRef.current = true;

      setState({
        selectedProductId: savedDraft.selectedProductId,
        orientation: savedDraft.orientation,
        image: restoredImage,
        transform: restoredImage ? savedDraft.transform : INITIAL_TRANSFORM,
        box: savedDraft.box,
        activeStep: safeStep,
      });
      setHasRestoredDraft(true);
    }

    void hydrate();

    return () => {
      cancelled = true;
      revokeHydratedUrl();
    };
  }, [defaultProduct, products, revokeHydratedUrl]);

  // 2. Autoguardado reactivo con debounce en localStorage + foto original en IndexedDB
  useEffect(() => {
    if (!isHydratedRef.current || pauseAutosave) {
      return;
    }

    // Sincronizar foto original en IndexedDB solo cuando cambia el archivo real
    const currentFile = state.image?.originalFile ?? null;
    if (currentFile !== lastSavedPhotoFileRef.current) {
      lastSavedPhotoFileRef.current = currentFile;
      if (state.image) {
        void saveDraftPhoto(state.image);
      } else {
        void clearDraftPhoto();
      }
    }

    if (
      !hasPersistedOnceRef.current &&
      isUntouchedDefaultState(state, defaultProduct)
    ) {
      return;
    }

    const draft = buildDraftMetadata(state);
    pendingDraftRef.current = draft;

    const timerId = window.setTimeout(() => {
      if (!pauseAutosaveRef.current && pendingDraftRef.current) {
        saveDraftMetadata(pendingDraftRef.current);
        hasPersistedOnceRef.current = true;
        pendingDraftRef.current = null;
      }
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [state, defaultProduct, pauseAutosave]);

  // 3. Flush síncrono inmediato si el cliente cierra la pestaña o bloquea el celular
  useEffect(() => {
    const flushPendingDraft = () => {
      if (
        !isHydratedRef.current ||
        pauseAutosaveRef.current ||
        !pendingDraftRef.current
      ) {
        return;
      }
      saveDraftMetadata(pendingDraftRef.current);
      hasPersistedOnceRef.current = true;
      pendingDraftRef.current = null;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingDraft();
      }
    };

    window.addEventListener("pagehide", flushPendingDraft);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushPendingDraft);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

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

  const setImage = useCallback(
    (image: LoadedImageAsset | null) => {
      if (
        hydratedObjectUrlRef.current &&
        hydratedObjectUrlRef.current !== image?.objectUrl
      ) {
        revokeHydratedUrl();
      }
      setState((prev) => ({
        ...prev,
        image,
        transform: INITIAL_TRANSFORM,
      }));
    },
    [revokeHydratedUrl],
  );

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

  const dismissRestoredDraftNotice = useCallback(() => {
    setHasRestoredDraft(false);
  }, []);

  const resetDesigner = useCallback(async () => {
    pendingDraftRef.current = null;
    hasPersistedOnceRef.current = false;
    lastSavedPhotoFileRef.current = null;
    revokeHydratedUrl();
    setHasRestoredDraft(false);
    setState(createInitialState(defaultProduct));
    await clearSavedDraft();
  }, [defaultProduct, revokeHydratedUrl]);

  return {
    state,
    selectedProduct,
    effectiveDimensionsMm,
    dimensionsWithBleedMm,
    effectiveAspectRatio,
    resolutionStatus,
    hasRestoredDraft,
    selectProduct,
    setOrientation,
    setActiveStep,
    setImage,
    updateTransform,
    updateBox,
    dismissRestoredDraftNotice,
    resetDesigner,
  };
}
