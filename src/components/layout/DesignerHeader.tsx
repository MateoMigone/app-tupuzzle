import { SITE_CONFIG } from "@/config/site";

export function DesignerHeader() {
  return (
    <div className="sticky top-0 z-20">
      <header className="border-b border-line bg-surface/98 backdrop-blur-sm">
        <div className="mx-auto flex h-15 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <a
            href={SITE_CONFIG.storeUrl}
            aria-label={`${SITE_CONFIG.brandName} — Ir a la tienda`}
            className="flex min-h-11 items-center gap-2.5"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/brand/logo.webp"
                alt={SITE_CONFIG.brandName}
                className="h-11 w-11 object-contain"
              />
            </span>
            <div className="leading-tight">
              <p className="text-base font-bold tracking-tight text-ink">
                {SITE_CONFIG.brandName}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">
                Diseñador personalizado
              </p>
            </div>
          </a>

          <a
            href={SITE_CONFIG.storeUrl}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-surface-muted sm:text-sm"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              className="h-4 w-4 shrink-0"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19l-7-7 7-7"
              />
            </svg>
            <span>Volver a la tienda</span>
          </a>
        </div>
      </header>

      {/* Franja roja característica de tupuzzleok en Tiendanube */}
      <div className="bg-brand text-white">
        <div className="mx-auto flex h-7 w-full max-w-5xl items-center justify-center gap-3 overflow-hidden px-4 text-[11px] font-bold tracking-wide sm:h-8 sm:text-xs">
          <span>tupuzzleok</span>
          <span aria-hidden="true" className="opacity-55">
            ·
          </span>
          <span className="truncate font-medium">
            Puzzles y cajas de madera personalizadas
          </span>
        </div>
      </div>
    </div>
  );
}
