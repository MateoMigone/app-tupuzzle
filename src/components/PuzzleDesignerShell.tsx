"use client";

import { ProductSelector } from "@/components/product/ProductSelector";
import { usePuzzleDesigner } from "@/hooks/usePuzzleDesigner";
import { formatDimensionsCm } from "@/lib/geometry";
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
  const {
    state,
    selectedProduct,
    effectiveDimensionsMm,
    effectiveAspectRatio,
    selectProduct,
    setOrientation,
    setActiveStep,
  } = usePuzzleDesigner(products);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-10 pt-5 sm:px-6">
      {/* Navegación de pasos */}
      <nav aria-label="Pasos del diseñador" className="mb-6">
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((step) => {
            const isCurrent = state.activeStep === step.id;
            const isUnlocked = step.id === "product";

            return (
              <li key={step.id}>
                <button
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => setActiveStep(step.id)}
                  className={`flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-[11px] font-semibold transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-sm ${
                    isCurrent
                      ? "border-brand bg-brand text-white"
                      : isUnlocked
                        ? "border-line bg-surface text-ink hover:border-brand/40"
                        : "cursor-not-allowed border-line/70 bg-surface-muted/60 text-ink-muted/75"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                      isCurrent
                        ? "bg-white/20 text-white"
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

      {/* Paso 1: Selector de tamaño y orientación */}
      <ProductSelector
        products={products}
        selectedProduct={selectedProduct}
        orientation={state.orientation}
        effectiveDimensionsMm={effectiveDimensionsMm}
        effectiveAspectRatio={effectiveAspectRatio}
        onSelectProduct={selectProduct}
        onChangeOrientation={setOrientation}
      />

      {/* Resumen inferior listo para conectar el Paso 2 en Fase 2 */}
      <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Configuración seleccionada
          </p>
          <p className="mt-0.5 text-sm font-bold text-ink">
            Puzzle de {selectedProduct.name} ·{" "}
            {state.orientation === "landscape" ? "Horizontal" : "Vertical"} (
            {formatDimensionsCm(effectiveDimensionsMm)})
          </p>
        </div>

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="inline-flex min-h-12 cursor-not-allowed items-center justify-center rounded-xl bg-brand/45 px-5 text-sm font-semibold text-white"
        >
          Subir foto (próximo en Fase 2)
        </button>
      </div>
    </div>
  );
}
