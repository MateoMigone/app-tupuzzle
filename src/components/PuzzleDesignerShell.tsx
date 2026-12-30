"use client";

import { useEffect, useRef, useState } from "react";
import { BoxCustomizationForm } from "@/components/box/BoxCustomizationForm";
import { BoxLidPreview } from "@/components/box/BoxLidPreview";
import { DownloadPreviewButton } from "@/components/checkout/DownloadPreviewButton";
import { OrderCheckoutForm } from "@/components/checkout/OrderCheckoutForm";
import { OrderConfirmation } from "@/components/checkout/OrderConfirmation";
import { EditorControls } from "@/components/editor/EditorControls";
import { PhotoUpload } from "@/components/editor/PhotoUpload";
import { PuzzleCropper } from "@/components/editor/PuzzleCropper";
import { ResolutionWarning } from "@/components/editor/ResolutionWarning";
import { ProductSelector } from "@/components/product/ProductSelector";
import { useImageUpload } from "@/hooks/useImageUpload";
import { useOrderSubmission } from "@/hooks/useOrderSubmission";
import { usePuzzleDesigner } from "@/hooks/usePuzzleDesigner";
import {
  clearLastConfirmedOrder,
  clearSavedDraft,
  loadLastConfirmedOrder,
  saveLastConfirmedOrder,
} from "@/lib/draft-storage";
import { formatDimensionsCm } from "@/lib/geometry";
import { buildWhatsappOrderUrl } from "@/lib/whatsapp";
import type { DesignerStep } from "@/types/editor";
import type { ProductTemplate } from "@/types/product";

interface PuzzleDesignerShellProps {
  readonly products: readonly ProductTemplate[];
}

const STEPS: readonly {
  readonly id: DesignerStep;
  readonly number: number;
  readonly label: string;
}[] = [
  { id: "product", number: 1, label: "Tamaño" },
  { id: "photo", number: 2, label: "Foto" },
  { id: "box", number: 3, label: "Caja" },
  { id: "checkout", number: 4, label: "Pedido" },
] as const;

export function PuzzleDesignerShell({ products }: PuzzleDesignerShellProps) {
  const [confirmedProductName, setConfirmedProductName] = useState<
    string | null
  >(null);
  const pendingProductNameRef = useRef<string>("");

  const {
    isSubmitting,
    submitError,
    serverFieldErrors,
    confirmedOrder,
    redirectCountdownSeconds,
    autoOpenBlocked,
    submitOrder,
    cancelAutoRedirect,
    restoreConfirmedOrder,
    resetConfirmation,
  } = useOrderSubmission({
    onOrderConfirmed: (order) => {
      const productLabel = pendingProductNameRef.current || "personalizado";
      setConfirmedProductName(productLabel);
      saveLastConfirmedOrder(order, productLabel);
      void clearSavedDraft();
    },
  });

  // Restaurar el comprobante del último pedido confirmado si el usuario fue a Tiendanube
  // en la misma pestaña y volvió hacia atrás para consultar/copiar su código (sin re-disparar redirect).
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) {
        return;
      }
      const saved = loadLastConfirmedOrder();
      if (!saved) {
        return;
      }
      setConfirmedProductName(saved.productName);
      restoreConfirmedOrder(saved.order);
    });
    return () => {
      cancelled = true;
    };
  }, [restoreConfirmedOrder]);

  const {
    state,
    selectedProduct,
    effectiveDimensionsMm,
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
  } = usePuzzleDesigner(products, {
    pauseAutosave: confirmedOrder !== null,
  });

  const {
    isLoading: isUploadingImage,
    error: uploadError,
    handleFileSelect,
    clearImage,
  } = useImageUpload({
    onImageLoaded: setImage,
  });

  // Al confirmar el pedido, limpiamos de inmediato la foto, el estado del editor y el almacenamiento
  // mientras el cliente mantiene visible su código y el botón para ir a pagar en Tiendanube.
  useEffect(() => {
    if (!confirmedOrder) {
      return;
    }
    clearImage();
    void resetDesigner();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [confirmedOrder, clearImage, resetDesigner]);

  const handleStartOver = () => {
    clearImage();
    void resetDesigner();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleStartNewDesign = () => {
    clearLastConfirmedOrder();
    setConfirmedProductName(null);
    resetConfirmation();
    clearImage();
    void resetDesigner();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const whatsappDirectUrl = buildWhatsappOrderUrl({
    referenceCode: confirmedOrder?.referenceCode ?? null,
    product: selectedProduct,
    orientation: state.orientation,
  });

  const handleStepChange = (nextStep: DesignerStep) => {
    setActiveStep(nextStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6">
      {/* Aviso discreto cuando se recupera un diseño guardado previamente */}
      {hasRestoredDraft && !confirmedOrder && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-xs text-ink sm:text-sm"
        >
          <p className="font-medium">
            Retomamos tu último diseño guardado automáticamente.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStartOver}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-ink/45"
            >
              Empezar de cero
            </button>
            <button
              type="button"
              onClick={dismissRestoredDraftNotice}
              aria-label="Cerrar aviso de diseño recuperado"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface hover:text-ink"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Navegación de pasos (bloqueada como completada una vez confirmado el pedido) */}
      <nav aria-label="Pasos del diseñador" className="mb-6">
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((step) => {
            if (confirmedOrder) {
              return (
                <li key={step.id}>
                  <div className="flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-1.5 py-1.5 text-[11px] font-semibold text-emerald-900 sm:flex-row sm:gap-1.5 sm:px-2 sm:text-sm">
                    <span
                      aria-hidden="true"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white"
                    >
                      ✓
                    </span>
                    <span className="leading-tight">{step.label}</span>
                  </div>
                </li>
              );
            }

            const isCurrent = state.activeStep === step.id;
            const isUnlocked =
              step.id === "product" ||
              step.id === "photo" ||
              ((step.id === "box" || step.id === "checkout") &&
                state.image !== null);

            return (
              <li key={step.id}>
                <button
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => handleStepChange(step.id)}
                  className={`flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-sm ${
                    isCurrent
                      ? "border-ink bg-ink text-white"
                      : isUnlocked
                        ? "border-line bg-surface text-ink hover:border-ink/40"
                        : "cursor-not-allowed border-line/70 bg-surface-muted text-ink-muted/70"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCurrent
                        ? "bg-cta text-ink"
                        : "bg-surface-muted text-ink-muted"
                    }`}
                  >
                    {step.number}
                  </span>
                  <span className="leading-tight">{step.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Pantalla final de confirmación (bloquea el retorno a pasos previos ya enviados) */}
      {confirmedOrder ? (
        <section aria-label="Confirmación de pedido" className="py-2">
          <OrderConfirmation
            order={confirmedOrder}
            productName={confirmedProductName ?? selectedProduct.name}
            redirectCountdownSeconds={redirectCountdownSeconds}
            autoOpenBlocked={autoOpenBlocked}
            onCancelAutoRedirect={cancelAutoRedirect}
            onStartNewDesign={handleStartNewDesign}
          />
        </section>
      ) : (
        <>
          {/* Paso 1: Selector de tamaño y orientación */}
          {state.activeStep === "product" && (
        <>
          <ProductSelector
            products={products}
            selectedProduct={selectedProduct}
            orientation={state.orientation}
            effectiveDimensionsMm={effectiveDimensionsMm}
            effectiveAspectRatio={effectiveAspectRatio}
            onSelectProduct={selectProduct}
            onChangeOrientation={setOrientation}
          />

          <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Configuración seleccionada
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                Puzzle de {selectedProduct.name} ·{" "}
                {state.orientation === "landscape" ? "Horizontal" : "Vertical"}{" "}
                ({formatDimensionsCm(effectiveDimensionsMm)})
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleStepChange("photo")}
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-cta px-6 text-sm font-bold text-ink transition-colors hover:bg-cta-hover"
            >
              {state.image ? "Volver a editar mi foto" : "Continuar a subir foto"}
            </button>
          </div>
        </>
      )}

      {/* Paso 2: Carga de foto y encuadre */}
      {state.activeStep === "photo" && (
        <section
          aria-labelledby="photo-editor-heading"
          className="space-y-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                Paso 2 de 4
              </span>
              <h1
                id="photo-editor-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                Subí y encuadrá tu foto
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Puzzle de {selectedProduct.name} ·{" "}
                {state.orientation === "landscape" ? "Horizontal" : "Vertical"}{" "}
                ({formatDimensionsCm(effectiveDimensionsMm)})
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleStepChange("product")}
              className="inline-flex min-h-11 items-center justify-center self-start rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink/45 sm:self-auto"
            >
              Cambiar tamaño
            </button>
          </div>

          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-xs sm:p-5">
            <PhotoUpload
              image={state.image}
              isLoading={isUploadingImage}
              error={uploadError}
              onFileSelect={handleFileSelect}
              onClearImage={clearImage}
            />

            {state.image && (
              <>
                <ResolutionWarning
                  status={resolutionStatus}
                  currentZoom={state.transform.zoom}
                />
                <PuzzleCropper
                  imageUrl={state.image.objectUrl}
                  aspectRatio={effectiveAspectRatio}
                  orientation={state.orientation}
                  overlaySvgPath={selectedProduct.overlaySvgPath}
                  overlayNativeOrientation={
                    selectedProduct.overlayNativeOrientation
                  }
                  transform={state.transform}
                  onTransformChange={updateTransform}
                />
                <EditorControls
                  transform={state.transform}
                  onTransformChange={updateTransform}
                />

                <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-ink-muted sm:text-sm">
                    ¿Conforme con el encuadre? Seguí para personalizar la tapa
                    de tu caja de madera.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleStepChange("box")}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-cta px-6 text-sm font-bold text-ink transition-colors hover:bg-cta-hover"
                  >
                    Personalizar caja de madera
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Paso 3: Personalización de la caja de madera */}
      {state.activeStep === "box" && (
        <section
          aria-labelledby="box-customization-heading"
          className="space-y-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                Paso 3 de 4
              </span>
              <h1
                id="box-customization-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                Personalizá la tapa de tu caja
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Puzzle de {selectedProduct.name} ·{" "}
                {state.orientation === "landscape" ? "Horizontal" : "Vertical"}{" "}
                ({formatDimensionsCm(effectiveDimensionsMm)})
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleStepChange("photo")}
              className="inline-flex min-h-11 items-center justify-center self-start rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink/45 sm:self-auto"
            >
              Volver a la foto
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-xs sm:p-5">
              <BoxLidPreview
                config={selectedProduct.customFields}
                customization={state.box}
                onChange={updateBox}
              />
            </div>

            <BoxCustomizationForm
              config={selectedProduct.customFields}
              customization={state.box}
              onChange={updateBox}
            />
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <DownloadPreviewButton
              product={selectedProduct}
              orientation={state.orientation}
              image={state.image}
              transform={state.transform}
              box={state.box}
            />

            <button
              type="button"
              onClick={() => handleStepChange("checkout")}
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-cta px-6 text-sm font-bold text-ink transition-colors hover:bg-cta-hover"
            >
              Continuar a mis datos
            </button>
          </div>
        </section>
      )}

      {/* Paso 4: Datos del cliente y confirmación */}
      {state.activeStep === "checkout" && (
        <section
          aria-labelledby="checkout-form-heading"
          className="space-y-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                Paso 4 de 4
              </span>
              <h1
                id="checkout-form-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                Confirmá tu diseño
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Completá tus datos para generar tu código de diseño y pasar al
                pago.
              </p>
            </div>

            {!confirmedOrder && (
              <button
                type="button"
                onClick={() => handleStepChange("box")}
                className="inline-flex min-h-11 items-center justify-center self-start rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink/45 sm:self-auto"
              >
                Volver a la caja
              </button>
            )}
          </div>

          <OrderCheckoutForm
            product={selectedProduct}
            orientation={state.orientation}
            effectiveDimensionsMm={effectiveDimensionsMm}
            image={state.image}
            transform={state.transform}
            box={state.box}
            resolutionStatus={resolutionStatus}
            isSubmitting={isSubmitting}
            submitError={submitError}
            serverFieldErrors={serverFieldErrors}
            onSubmit={async (customer) => {
              if (!state.image) {
                return;
              }
              pendingProductNameRef.current = selectedProduct.name;
              setConfirmedProductName(selectedProduct.name);
              await submitOrder({
                product: selectedProduct,
                orientation: state.orientation,
                image: state.image,
                transform: state.transform,
                box: state.box,
                resolutionStatus,
                customer,
              });
            }}
          />

          <div className="rounded-2xl border border-line/80 bg-surface-muted/45 px-4 py-3 text-center">
            <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
              ¿Preferís pagar por transferencia o tenés alguna duda?{" "}
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-semibold text-brand underline decoration-brand/40 underline-offset-4 hover:text-brand-hover"
              >
                Escribinos por WhatsApp
              </a>
            </p>
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
