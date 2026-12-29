import type { OrderEmailService } from "./email-service.interface";
import { ResendOrderEmailService } from "./resend-email.service";

export function getOrderEmailService(): OrderEmailService {
  return new ResendOrderEmailService();
}

export type {
  OrderEmailAttachment,
  OrderEmailService,
  SendOrderNotificationParams,
  SendOrderNotificationResult,
} from "./email-service.interface";
