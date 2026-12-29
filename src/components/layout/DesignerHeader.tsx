import { SITE_CONFIG } from "@/config/site";

export function DesignerHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-xs"
          >
            TP
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-ink sm:text-base">
              {SITE_CONFIG.brandName}
            </p>
            <p className="text-[11px] text-ink-muted sm:text-xs">
              Diseñador personalizado
            </p>
          </div>
        </div>

        <a
          href={SITE_CONFIG.storeUrl}
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/60 sm:text-sm"
        >
          Volver a la tienda
        </a>
      </div>
    </header>
  );
}
