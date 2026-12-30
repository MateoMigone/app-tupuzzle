"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BoxLidPreview } from "@/components/box/BoxLidPreview";
import {
  renderBoxLidPreviewDataUrl,
  renderPuzzleThumbnailDataUrl,
} from "@/lib/canvas-export";
import { formatDimensionsCm } from "@/lib/geometry";
import {
  type CustomerFieldErrors,
  validateCustomerInfo,
} from "@/lib/validation";
import type {
  CropTransform,
  LoadedImageAsset,
  ResolutionStatus,
} from "@/types/editor";
import type {
  BoxCustomization,
  CustomerInfo,
  DimensionsMm,
  Orientation,
  ProductTemplate,
} from "@/types/product";

export interface OrderCheckoutFormProps {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly effectiveDimensionsMm: DimensionsMm;
  readonly image: LoadedImageAsset | null;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
  readonly resolutionStatus: ResolutionStatus | null;
  readonly isSubmitting: boolean;
  readonly submitError: string | null;
  readonly serverFieldErrors?: Readonly<Record<string, string>>;
  readonly onSubmit: (customer: CustomerInfo) => Promise<void> | void;
}

export function OrderCheckoutForm({
  product,
  orientation,
  effectiveDimensionsMm,
  image,
  transform,
  box,
  resolutionStatus,
  isSubmitting,
  submitError,
  serverFieldErrors,
  onSubmit,
}: OrderCheckoutFormProps) {
  const nameId = useId();
  const emailId = useId();
  const whatsappId = useId();
  const instagramId = useId();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [clientErrors, setClientErrors] = useState<CustomerFieldErrors>({});
  const [puzzleThumbUrl, setPuzzleThumbUrl] = useState<string | null>(null);
  const [boxThumbUrl, setBoxThumbUrl] = useState<string | null>(null);

  // Generar miniaturas fieles 1:1 (foto recortada/rotada con troquel + tapa exacta del Canvas)
  useEffect(() => {
    let cancelled = false;

    async function buildThumbnails() {
      if (image) {
        try {
          const puzzleUrl = await renderPuzzleThumbnailDataUrl({
            product,
            orientation,
            image,
            transform,
            maxDimension: 440,
          });
          if (!cancelled) {
            setPuzzleThumbUrl(puzzleUrl);
          }
        } catch {
          if (!cancelled) {
            setPuzzleThumbUrl(null);
          }
        }
      } else {
        setPuzzleThumbUrl(null);
      }

      try {
        const lidUrl = await renderBoxLidPreviewDataUrl(product, box, 480);
        if (!cancelled) {
          setBoxThumbUrl(lidUrl);
        }
      } catch {
        if (!cancelled) {
          setBoxThumbUrl(null);
        }
      }
    }

    void buildThumbnails();

    return () => {
      cancelled = true;
    };
  }, [product, orientation, image, transform, box]);

  // Candado sincrónico adicional para prevenir doble envío en toques rápidos móviles
  const inFlightRef = useRef(false);

  const mergedErrors = {
    fullName: clientErrors.fullName ?? serverFieldErrors?.fullName,
    email: clientErrors.email ?? serverFieldErrors?.email,
    whatsapp: clientErrors.whatsapp ?? serverFieldErrors?.whatsapp,
    instagramHandle:
      clientErrors.instagramHandle ?? serverFieldErrors?.instagramHandle,
  };

  const selectedFont = product.customFields.allowedFonts.find(
    (font) => font.id === box.fontId,
  );
  const selectedIcon = box.iconId
    ? product.customFields.allowedIcons.find((icon) => icon.id === box.iconId)
    : null;

  const clearFieldError = (field: keyof CustomerFieldErrors) => {
    setClientErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || inFlightRef.current) {
      return;
    }

    const validation = validateCustomerInfo({
      fullName,
      email,
      whatsapp,
      instagramHandle,
    });

    if (!validation.ok) {
      setClientErrors(validation.fieldErrors);
      return;
    }

    setClientErrors({});
    inFlightRef.current = true;
    try {
      await onSubmit(validation.data);
    } finally {
      inFlightRef.current = false;
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
      {/* Resumen compacto del diseño */}
      <aside className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-xs sm:p-5">
        <h2 className="text-base font-bold text-ink">Resumen de tu diseño</h2>

        {/* Miniaturas visuales fieles 1:1 del rompecabezas recortado y de la tapa de la caja */}
        <div className="grid grid-cols-2 gap-3">
          {image && (
            <div className="space-y-1">
              <div
                className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface-muted p-1.5"
                style={{ aspectRatio: String(product.customFields.boxAspectRatio) }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={puzzleThumbUrl ?? image.objectUrl}
                  alt="Vista previa de tu rompecabezas recortado"
                  className={
                    puzzleThumbUrl
                      ? "max-h-full max-w-full rounded-lg object-contain shadow-2xs"
                      : "h-full w-full rounded-lg object-cover"
                  }
                />
              </div>
              <p className="text-center text-[11px] font-medium text-ink-muted">
                Tu rompecabezas
              </p>
            </div>
          )}

          <div className="space-y-1">
            {boxThumbUrl ? (
              <div
                className="relative w-full overflow-hidden rounded-2xl border border-line bg-surface-muted"
                style={{ aspectRatio: String(product.customFields.boxAspectRatio) }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={boxThumbUrl}
                  alt="Vista previa de la tapa de tu caja de madera"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <BoxLidPreview
                config={product.customFields}
                customization={box}
                compact
              />
            )}
            <p className="text-center text-[11px] font-medium text-ink-muted">
              Tapa de caja
            </p>
          </div>
        </div>

        <dl className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2">
            <dt className="text-ink-muted">Rompecabezas</dt>
            <dd className="font-semibold text-ink">{product.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2">
            <dt className="text-ink-muted">Orientación y medida</dt>
            <dd className="font-semibold text-ink">
              {orientation === "landscape" ? "Horizontal" : "Vertical"} ·{" "}
              {formatDimensionsCm(effectiveDimensionsMm)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3 border-b border-line/70 pb-2">
            <dt className="shrink-0 text-ink-muted">Frase en caja</dt>
            <dd className="text-right font-semibold text-ink">
              {box.text.trim().length > 0 ? box.text.trim() : "Sin frase (lisa)"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2">
            <dt className="text-ink-muted">Tipografía</dt>
            <dd className="font-semibold text-ink">
              {selectedFont?.label ?? "Clásica"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">Dibujo en tapa</dt>
            <dd className="font-semibold text-ink">
              {selectedIcon ? selectedIcon.label : "Sin dibujo"}
            </dd>
          </div>
        </dl>

        {resolutionStatus?.isBelowMinDpi && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-[#fef3c7] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#92400e]"
          >
            Tu foto actual está en {resolutionStatus.effectiveDpi} DPI (mínimo
            recomendado: {resolutionStatus.minDpi} DPI). Podés confirmar igual o
            volver al Paso 2 para ajustar el zoom.
          </div>
        )}
      </aside>

      {/* Formulario de datos del cliente */}
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-xs sm:p-5"
      >
        <div>
          <h2 className="text-base font-bold text-ink">Tus datos de contacto</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
            Al confirmar, enviamos tu archivo al taller con un código único y te
            llevamos directo al carrito de Tiendanube para finalizar el pago.
          </p>
        </div>

        {/* Nombre y Apellido */}
        <div className="space-y-1.5">
          <label htmlFor={nameId} className="block text-sm font-semibold text-ink">
            Nombre y Apellido <span className="text-brand">*</span>
          </label>
          <input
            id={nameId}
            type="text"
            required
            autoComplete="name"
            disabled={isSubmitting}
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              clearFieldError("fullName");
            }}
            placeholder="Ej. Sofía Martínez"
            aria-invalid={Boolean(mergedErrors.fullName)}
            className={`min-h-12 w-full rounded-lg border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted/65 focus:outline-none focus:ring-2 ${
              mergedErrors.fullName
                ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                : "border-line focus:border-ink focus:ring-ink/15"
            }`}
          />
          {mergedErrors.fullName && (
            <p role="alert" className="text-xs font-medium text-[#991b1b]">
              {mergedErrors.fullName}
            </p>
          )}
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <label htmlFor={emailId} className="block text-sm font-semibold text-ink">
            Email <span className="text-brand">*</span>
          </label>
          <input
            id={emailId}
            type="email"
            inputMode="email"
            required
            autoComplete="email"
            disabled={isSubmitting}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("email");
            }}
            placeholder="sofia@ejemplo.com"
            aria-invalid={Boolean(mergedErrors.email)}
            className={`min-h-12 w-full rounded-lg border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted/65 focus:outline-none focus:ring-2 ${
              mergedErrors.email
                ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                : "border-line focus:border-ink focus:ring-ink/15"
            }`}
          />
          {mergedErrors.email && (
            <p role="alert" className="text-xs font-medium text-[#991b1b]">
              {mergedErrors.email}
            </p>
          )}
        </div>

        {/* WhatsApp */}
        <div className="space-y-1.5">
          <label
            htmlFor={whatsappId}
            className="block text-sm font-semibold text-ink"
          >
            WhatsApp <span className="text-brand">*</span>
          </label>
          <input
            id={whatsappId}
            type="tel"
            inputMode="tel"
            required
            autoComplete="tel"
            disabled={isSubmitting}
            value={whatsapp}
            onChange={(event) => {
              setWhatsapp(event.target.value);
              clearFieldError("whatsapp");
            }}
            placeholder="Ej. 11 5555-1234"
            aria-invalid={Boolean(mergedErrors.whatsapp)}
            className={`min-h-12 w-full rounded-lg border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted/65 focus:outline-none focus:ring-2 ${
              mergedErrors.whatsapp
                ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                : "border-line focus:border-ink focus:ring-ink/15"
            }`}
          />
          {mergedErrors.whatsapp && (
            <p role="alert" className="text-xs font-medium text-[#991b1b]">
              {mergedErrors.whatsapp}
            </p>
          )}
        </div>

        {/* Instagram (opcional) */}
        <div className="space-y-1.5">
          <label
            htmlFor={instagramId}
            className="block text-sm font-semibold text-ink"
          >
            Usuario de Instagram{" "}
            <span className="font-normal text-ink-muted">(opcional)</span>
          </label>
          <input
            id={instagramId}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            disabled={isSubmitting}
            value={instagramHandle}
            onChange={(event) => {
              setInstagramHandle(event.target.value);
              clearFieldError("instagramHandle");
            }}
            placeholder="@tuusuario"
            aria-invalid={Boolean(mergedErrors.instagramHandle)}
            className={`min-h-12 w-full rounded-lg border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted/65 focus:outline-none focus:ring-2 ${
              mergedErrors.instagramHandle
                ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                : "border-line focus:border-ink focus:ring-ink/15"
            }`}
          />
          {mergedErrors.instagramHandle && (
            <p role="alert" className="text-xs font-medium text-[#991b1b]">
              {mergedErrors.instagramHandle}
            </p>
          )}
        </div>

        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-[#fee2e2] px-4 py-3 text-sm font-medium text-[#991b1b]"
          >
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-cta px-5 text-base font-bold text-ink transition-colors hover:bg-cta-hover disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink"
              />
              Preparando y enviando diseño...
            </>
          ) : (
            "Confirmar diseño e ir a pagar"
          )}
        </button>
      </form>
    </div>
  );
}
