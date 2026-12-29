import type {
  OrderMetadata,
  ProductTemplate,
  ReferenceCode,
} from "@/types/product";

export interface OrderEmailAttachment {
  readonly filename: string;
  readonly content: Buffer;
  readonly contentType: string;
}

export interface SendOrderNotificationParams {
  readonly referenceCode: ReferenceCode;
  readonly createdAtIso: string;
  readonly product: ProductTemplate;
  readonly metadata: OrderMetadata;
  readonly printImageAttachment: OrderEmailAttachment;
  readonly boxPreviewAttachment: OrderEmailAttachment;
}

export interface SendOrderNotificationResult {
  readonly messageId: string;
}

export interface OrderEmailService {
  sendOrderNotification(
    params: SendOrderNotificationParams,
  ): Promise<SendOrderNotificationResult>;
}
