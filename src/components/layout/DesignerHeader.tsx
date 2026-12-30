import { SITE_CONFIG } from "@/config/site";

const MARQUEE_REPEATS = Array.from({ length: 16 }, (_, index) => index);
const MARQUEE_CYCLES = [0, 1] as const;

export function DesignerHeader() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-surface/98 backdrop-blur-sm">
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

      {/* Banner rojo con marquesina 360° (mitad 16× "tupuzzleok" clickeable a Instagram + mitad vacía) */}
      <div
        className="relative h-[65px] overflow-hidden bg-brand text-white"
        aria-label="Instagram oficial @tupuzzleok"
      >
        <div className="tp-marquee-track h-full">
          {MARQUEE_CYCLES.map((cycleIndex) => (
            <div
              key={cycleIndex}
              aria-hidden={cycleIndex === 1 ? true : undefined}
              className="flex h-full shrink-0 items-center"
            >
              {/* Primera mitad: 16 repeticiones de "tupuzzleok" clickeables (frena al pasar el cursor) */}
              <a
                href={SITE_CONFIG.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={cycleIndex === 1 ? -1 : undefined}
                aria-label={
                  cycleIndex === 0
                    ? "Ir al Instagram de @tupuzzleok"
                    : undefined
                }
                className="tp-marquee-text inline-flex h-full shrink-0 items-center gap-10 px-5 text-[20px] font-semibold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cta sm:gap-11"
              >
                {MARQUEE_REPEATS.map((itemIndex) => (
                  <span key={itemIndex} className="whitespace-nowrap">
                    tupuzzleok
                  </span>
                ))}
              </a>

              {/* Segunda mitad sin texto: deja ~1 s vacío tras salir el último texto (no frena ni es clickeable) */}
              <div
                aria-hidden="true"
                className="pointer-events-none h-full shrink-0 select-none"
                style={{ width: "calc(100vw + 88px)" }}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
