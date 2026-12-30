"use client";

import { SITE_CONFIG } from "@/config/site";
import { formatDimensionsCm, getEffectiveDimensionsMm } from "@/lib/geometry";
import type {
  DimensionsMm,
  Orientation,
  ProductTemplate,
} from "@/types/product";

interface ProductSelectorProps {
  readonly products: readonly ProductTemplate[];
  readonly selectedProduct: ProductTemplate;
  readonly orientation: Orientation;
  readonly effectiveDimensionsMm: DimensionsMm;
  readonly effectiveAspectRatio: number;
  readonly onSelectProduct: (productId: string) => void;
  readonly onChangeOrientation: (orientation: Orientation) => void;
}

export function ProductSelector({
  products,
  selectedProduct,
  orientation,
  effectiveDimensionsMm,
  effectiveAspectRatio,
  onSelectProduct,
  onChangeOrientation,
}: ProductSelectorProps) {
  const isPortrait = orientation === "portrait";
  const nativeOverlayOrientation =
    selectedProduct.overlayNativeOrientation ?? "landscape";
  const shouldRotateOverlay = orientation !== nativeOverlayOrientation;

  // Si el contenedor es landscape y el SVG es portrait (o viceversa),
  // intercambiamos ancho/alto porcentuales para que al rotar 90° calce 1:1.
  const rotatedOverlayStyle = shouldRotateOverlay
    ? isPortrait
      ? {
          width: `calc(100% * ${selectedProduct.aspectRatio})`,
          height: `calc(100% / ${selectedProduct.aspectRatio})`,
          maxWidth: "none",
          maxHeight: "none",
        }
      : {
          width: `calc(100% / ${selectedProduct.aspectRatio})`,
          height: `calc(100% * ${selectedProduct.aspectRatio})`,
          maxWidth: "none",
          maxHeight: "none",
        }
    : undefined;

  return (
    <section
      aria-labelledby="product-selector-heading"
      className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start"
    >
      {/* Columna izquierda: selección de tamaño y orientación */}
      <div className="space-y-6">
        <div>
          <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
            Paso 1 de 4
          </span>
          <h1
            id="product-selector-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            Elegí el tamaño de tu rompecabezas
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Seleccioná la cantidad de piezas y si preferís armar tu foto en
            formato horizontal o vertical.
          </p>
        </div>

        {/* Grilla de variantes */}
        <div
          role="radiogroup"
          aria-label="Cantidad de piezas del rompecabezas"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {products.map((product) => {
            const isSelected = product.id === selectedProduct.id;
            const dims = getEffectiveDimensionsMm(product, orientation);

            return (
              <button
                key={product.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectProduct(product.id)}
                className={`group flex min-h-20 w-full flex-col items-start justify-between rounded-xl border p-4 text-left transition-all ${
                  isSelected
                    ? "border-ink bg-surface-muted/55 ring-2 ring-cta"
                    : "border-line bg-surface hover:border-ink/40 hover:bg-surface-muted/35"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-base font-bold text-ink">
                    {product.name}
                  </span>
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                      isSelected
                        ? "bg-cta text-ink"
                        : "bg-surface-muted text-ink-muted"
                    }`}
                  >
                    {formatDimensionsCm(dims)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-ink-muted">
                  {product.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selector de orientación */}
        {selectedProduct.allowOrientationToggle && (
          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-ink">
              Orientación del diseño
            </p>
            <div
              role="radiogroup"
              aria-label="Orientación del rompecabezas"
              className="grid grid-cols-2 gap-3"
            >
              <button
                type="button"
                role="radio"
                aria-checked={orientation === "landscape"}
                onClick={() => onChangeOrientation("landscape")}
                className={`flex min-h-12 items-center justify-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-all ${
                  orientation === "landscape"
                    ? "border-ink bg-ink text-white shadow-xs"
                    : "border-line bg-surface text-ink hover:border-ink/45"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-4 w-6 rounded-[3px] border-2 ${
                    orientation === "landscape"
                      ? "border-cta"
                      : "border-ink-muted"
                  }`}
                />
                Horizontal
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={orientation === "portrait"}
                onClick={() => onChangeOrientation("portrait")}
                className={`flex min-h-12 items-center justify-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-all ${
                  orientation === "portrait"
                    ? "border-ink bg-ink text-white shadow-xs"
                    : "border-line bg-surface text-ink hover:border-ink/45"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-6 w-4 rounded-[3px] border-2 ${
                    orientation === "portrait"
                      ? "border-cta"
                      : "border-ink-muted"
                  }`}
                />
                Vertical
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Columna derecha: proporción y vista previa del troquel */}
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">
            Proporción y troquel
          </p>
          <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-muted">
            {selectedProduct.pieceCount} piezas ·{" "}
            {formatDimensionsCm(effectiveDimensionsMm)}
          </span>
        </div>

        <div className="mt-4 flex min-h-60 items-center justify-center rounded-xl bg-surface-muted p-4 sm:min-h-72">
          <div
            className="relative overflow-hidden rounded-lg border border-ink/20 bg-gradient-to-br from-[#3f3f42] via-[#2c2c30] to-[#1d1d20] shadow-inner transition-all duration-300"
            style={{
              aspectRatio: String(effectiveAspectRatio),
              width: isPortrait ? "auto" : "100%",
              height: isPortrait ? "15.5rem" : "auto",
              maxWidth: isPortrait ? "100%" : "21rem",
            }}
          >
            {selectedProduct.overlaySvgPath && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedProduct.overlaySvgPath}
                alt={`Guía ilustrativa del troquel de ${selectedProduct.name}`}
                className={`pointer-events-none select-none object-fill opacity-95 drop-shadow-[0_0_1px_rgba(0,0,0,0.65)] ${
                  shouldRotateOverlay
                    ? "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90"
                    : "h-full w-full"
                }`}
                style={rotatedOverlayStyle}
              />
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
              <span className="rounded-full bg-ink/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                {isPortrait ? "Vertical" : "Horizontal"} ·{" "}
                {formatDimensionsCm(effectiveDimensionsMm)}
              </span>
            </div>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface-muted p-3 text-center text-xs">
          <div>
            <dt className="text-ink-muted">Corte final</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {effectiveDimensionsMm.width}×{effectiveDimensionsMm.height} mm
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Sangrado</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              +{selectedProduct.bleedMm} mm/lado
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Calidad mín.</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {selectedProduct.minDpi} DPI
            </dd>
          </div>
        </dl>

        <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
          {SITE_CONFIG.illustrativePreviewNotice}
        </p>
      </div>
    </section>
  );
}
