"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  exportOrderAssets,
  PayloadBudgetExceededError,
} from "@/lib/canvas-export";
import type {
  CropTransform,
  LoadedImageAsset,
  ResolutionStatus,
} from "@/types/editor";
import type {
  BoxCustomization,
  CustomerInfo,
  OrderMetadata,
  OrderResponse,
  OrderSuccessResponse,
  Orientation,
  ProductTemplate,
} from "@/types/product";

const AUTO_REDIRECT_SECONDS = 15;

export interface SubmitOrderParams {
  readonly product: ProductTemplate;
  readonly orientation: Orientation;
  readonly image: LoadedImageAsset;
  readonly transform: CropTransform;
  readonly box: BoxCustomization;
  readonly resolutionStatus: ResolutionStatus | null;
  readonly customer: CustomerInfo;
}

export interface UseOrderSubmissionResult {
  readonly isSubmitting: boolean;
  readonly submitError: string | null;
  readonly serverFieldErrors: Readonly<Record<string, string>> | undefined;
  readonly confirmedOrder: OrderSuccessResponse | null;
  readonly redirectCountdownSeconds: number | null;
  readonly autoOpenBlocked: boolean;
  readonly submitOrder: (params: SubmitOrderParams) => Promise<void>;
  readonly redirectNow: () => void;
  readonly cancelAutoRedirect: () => void;
  readonly restoreConfirmedOrder: (order: OrderSuccessResponse) => void;
  readonly resetConfirmation: () => void;
}

function isOrderResponse(value: unknown): value is OrderResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    typeof (value as { ok: unknown }).ok === "boolean"
  );
}

export interface UseOrderSubmissionOptions {
  readonly onOrderConfirmed?: (order: OrderSuccessResponse) => void;
}

export function useOrderSubmission(
  options?: UseOrderSubmissionOptions,
): UseOrderSubmissionResult {
  const onOrderConfirmedRef = useRef(options?.onOrderConfirmed);
  useEffect(() => {
    onOrderConfirmedRef.current = options?.onOrderConfirmed;
  }, [options?.onOrderConfirmed]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<
    Readonly<Record<string, string>> | undefined
  >(undefined);
  const [confirmedOrder, setConfirmedOrder] =
    useState<OrderSuccessResponse | null>(null);
  const [redirectCountdownSeconds, setRedirectCountdownSeconds] = useState<
    number | null
  >(null);
  const [autoOpenBlocked, setAutoOpenBlocked] = useState(false);

  const inFlightRef = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);

  const clearRedirectTimer = useCallback(() => {
    if (redirectTimerRef.current !== null) {
      window.clearInterval(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearRedirectTimer();
    };
  }, [clearRedirectTimer]);

  const cancelAutoRedirect = useCallback(() => {
    clearRedirectTimer();
    setRedirectCountdownSeconds(null);
    setAutoOpenBlocked(false);
  }, [clearRedirectTimer]);

  const redirectNow = useCallback(() => {
    if (!confirmedOrder) {
      return;
    }
    clearRedirectTimer();
    setRedirectCountdownSeconds(null);
    setAutoOpenBlocked(false);
    window.open(
      confirmedOrder.tiendanubeCartUrl,
      "_blank",
      "noopener,noreferrer",
    );
  }, [clearRedirectTimer, confirmedOrder]);

  const restoreConfirmedOrder = useCallback(
    (order: OrderSuccessResponse) => {
      clearRedirectTimer();
      setConfirmedOrder(order);
      setRedirectCountdownSeconds(null);
      setAutoOpenBlocked(false);
      setSubmitError(null);
      setServerFieldErrors(undefined);
    },
    [clearRedirectTimer],
  );

  const resetConfirmation = useCallback(() => {
    clearRedirectTimer();
    setConfirmedOrder(null);
    setRedirectCountdownSeconds(null);
    setAutoOpenBlocked(false);
    setSubmitError(null);
    setServerFieldErrors(undefined);
  }, [clearRedirectTimer]);

  const submitOrder = useCallback(
    async ({
      product,
      orientation,
      image,
      transform,
      box,
      resolutionStatus,
      customer,
    }: SubmitOrderParams) => {
      if (inFlightRef.current) {
        return;
      }

      inFlightRef.current = true;
      setIsSubmitting(true);
      setSubmitError(null);
      setServerFieldErrors(undefined);
      clearRedirectTimer();

      try {
        const exported = await exportOrderAssets({
          product,
          orientation,
          image,
          transform,
          box,
        });

        const metadata: OrderMetadata = {
          productId: product.id,
          orientation,
          effectiveDpi: resolutionStatus?.effectiveDpi ?? 0,
          lowResolutionAccepted: resolutionStatus?.isBelowMinDpi === true,
          exportQuality: exported.exportQuality,
          exportPixelDimensions: exported.exportPixelDimensions,
          box,
          customer,
        };

        const formData = new FormData();
        formData.append("metadata", JSON.stringify(metadata));
        formData.append(
          "printImage",
          exported.printImage,
          `puzzle-${product.id}.jpg`,
        );
        formData.append(
          "boxPreviewImage",
          exported.boxPreviewImage,
          "tapa-caja.jpg",
        );

        const response = await fetch("/api/orders", {
          method: "POST",
          body: formData,
        });

        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (!response.ok || !isOrderResponse(payload) || !payload.ok) {
          if (isOrderResponse(payload) && !payload.ok) {
            setSubmitError(payload.message);
            setServerFieldErrors(payload.fieldErrors);
          } else if (response.status === 413) {
            setSubmitError(
              "La imagen superó el peso máximo permitido para el envío. Probá con otra foto.",
            );
          } else {
            setSubmitError(
              "No pudimos enviar tu diseño en este momento. Verificá tu conexión e intentá nuevamente.",
            );
          }
          return;
        }

        setConfirmedOrder(payload);
        onOrderConfirmedRef.current?.(payload);
        setAutoOpenBlocked(false);
        setRedirectCountdownSeconds(AUTO_REDIRECT_SECONDS);

        const targetUrl = payload.tiendanubeCartUrl;
        let remaining = AUTO_REDIRECT_SECONDS;

        redirectTimerRef.current = window.setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            clearRedirectTimer();
            setRedirectCountdownSeconds(0);
            const openedTab = window.open(
              targetUrl,
              "_blank",
              "noopener,noreferrer",
            );
            if (!openedTab) {
              setAutoOpenBlocked(true);
            }
          } else {
            setRedirectCountdownSeconds(remaining);
          }
        }, 1000);
      } catch (err) {
        if (err instanceof PayloadBudgetExceededError) {
          setSubmitError(err.message);
        } else {
          setSubmitError(
            "Ocurrió un error al preparar o enviar tu diseño. Intentá nuevamente o escribinos por WhatsApp.",
          );
        }
      } finally {
        inFlightRef.current = false;
        setIsSubmitting(false);
      }
    },
    [clearRedirectTimer],
  );

  return {
    isSubmitting,
    submitError,
    serverFieldErrors,
    confirmedOrder,
    redirectCountdownSeconds,
    autoOpenBlocked,
    submitOrder,
    redirectNow,
    cancelAutoRedirect,
    restoreConfirmedOrder,
    resetConfirmation,
  };
}
