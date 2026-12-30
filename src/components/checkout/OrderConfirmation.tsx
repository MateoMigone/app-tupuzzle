"use client";

import { useState } from "react";
import type { OrderSuccessResponse } from "@/types/product";

export interface OrderConfirmationProps {
  readonly order: OrderSuccessResponse;
  readonly productName: string;
  readonly redirectCountdownSeconds: number | null;
  readonly autoOpenBlocked: boolean;
  readonly onCancelAutoRedirect: () => void;
  readonly onStartNewDesign: () => void;
}

export function OrderConfirmation({
  order,
  productName,
  redirectCountdownSeconds,
  autoOpenBlocked,
  onCancelAutoRedirect,
  onStartNewDesign,
}: OrderConfirmationProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    onCancelAutoRedirect();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(order.referenceCode);
      } else {
        const tempInput = document.createElement("textarea");
        tempInput.value = order.referenceCode;
        tempInput.setAttribute("readonly", "");
        tempInput.style.position = "fixed";
        tempInput.style.opacity = "0";
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5 rounded-3xl border border-emerald-200 bg-surface p-5 text-center shadow-xs sm:p-7">
      <div
        aria-hidden="true"
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          className="h-6 w-6"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m5 13 4 4L19 7"
          />
        </svg>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
          ¡Diseño enviado al taller!
        </p>
        <h2 className="text-2xl font-bold tracking-tight text-ink">
          Tu código de diseño
        </h2>
        <p className="text-sm text-ink-muted">
          Ya recibimos tu foto en alta calidad y la personalización de tu caja
          para el puzzle de {productName}.
        </p>
      </div>

      {/* Código TP-DDMM-XXXX */}
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-surface-muted p-4 sm:flex-row">
        <span className="font-mono text-2xl font-bold tracking-wider text-ink select-all">
          {order.referenceCode}
        </span>

        <button
          type="button"
          onClick={() => void handleCopyCode()}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-ink/50"
        >
          {copied ? "¡Copiado!" : "Copiar código"}
        </button>
      </div>

      {/* Acción principal: apertura de Tiendanube en nueva pestaña sin pisar la confirmación */}
      <div className="space-y-2.5 pt-1">
        {redirectCountdownSeconds !== null && redirectCountdownSeconds > 0 && (
          <p
            role="status"
            aria-live="polite"
            className="text-sm font-medium text-ink-muted"
          >
            Abriremos Tiendanube en una nueva pestaña en{" "}
            <span className="font-bold tabular-nums text-brand">
              {redirectCountdownSeconds} s
            </span>
            ...
          </p>
        )}

        <a
          href={order.tiendanubeCartUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onCancelAutoRedirect}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-cta px-5 text-base font-bold text-ink transition-colors hover:bg-cta-hover"
        >
          Ir a pagar en Tiendanube ahora
        </a>

        {autoOpenBlocked && (
          <div
            role="status"
            aria-live="polite"
            className="space-y-1 text-xs font-medium text-ink-muted"
          >
            <p>
              Tu navegador bloqueó la apertura automática de la pestaña. Tocá el
              botón de arriba para ir a Tiendanube.
            </p>
            <button
              type="button"
              onClick={() => {
                onCancelAutoRedirect();
                window.location.href = order.tiendanubeCartUrl;
              }}
              className="inline-flex min-h-11 items-center justify-center px-3 font-semibold text-brand underline decoration-brand/40 underline-offset-4 hover:text-brand-hover"
            >
              O abrir en esta misma pestaña
            </button>
          </div>
        )}
      </div>

      {/* Opción secundaria discreta: transferencia o dudas por WhatsApp */}
      <div className="border-t border-line pt-4">
        <p className="text-xs leading-relaxed text-ink-muted">
          ¿Preferís pagar por transferencia o tenés alguna duda?
        </p>
        <a
          href={order.whatsappFallbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onCancelAutoRedirect}
          className="mt-1.5 inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-brand underline decoration-brand/40 underline-offset-4 transition-colors hover:text-brand-hover"
        >
          Escribinos por WhatsApp con tu código {order.referenceCode}
        </a>
      </div>

      {/* Acción terciaria limpia para armar un segundo diseño desde cero */}
      <div className="border-t border-line/70 pt-3">
        <button
          type="button"
          onClick={onStartNewDesign}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink-muted transition-colors hover:border-ink/45 hover:text-ink sm:text-sm"
        >
          Diseñar otro rompecabezas
        </button>
      </div>
    </div>
  );
}
