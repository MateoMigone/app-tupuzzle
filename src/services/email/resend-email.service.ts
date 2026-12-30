import { Resend } from "resend";
import {
  formatDimensionsCm,
  getDimensionsWithBleedMm,
  getEffectiveDimensionsMm,
} from "@/lib/geometry";
import type {
  OrderEmailService,
  SendOrderNotificationParams,
  SendOrderNotificationResult,
} from "./email-service.interface";

const DEFAULT_DESTINATION_EMAIL = "tupuzzlefoto@gmail.com";
const DEFAULT_FROM_EMAIL = "Tu Puzzle <onboarding@resend.dev>";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildOrderEmailHtml(params: SendOrderNotificationParams): string {
  const { referenceCode, product, metadata, createdAtIso } = params;
  const effectiveDims = getEffectiveDimensionsMm(product, metadata.orientation);
  const bleedDims = getDimensionsWithBleedMm(product, metadata.orientation);
  const orientationLabel =
    metadata.orientation === "landscape" ? "Horizontal" : "Vertical";

  const selectedFont = product.customFields.allowedFonts.find(
    (font) => font.id === metadata.box.fontId,
  );
  const selectedIcon = metadata.box.iconId
    ? product.customFields.allowedIcons.find(
        (icon) => icon.id === metadata.box.iconId,
      )
    : null;

  const boxPhrase =
    metadata.box.text.trim().length > 0
      ? metadata.box.text.trim()
      : "(Sin frase — caja lisa)";

  const iconSummary = selectedIcon
    ? `${selectedIcon.label} (X ${Math.round(metadata.box.iconCoords.x)}%, Y ${Math.round(metadata.box.iconCoords.y)}%)`
    : "Sin ícono";

  const textPosSummary = `X ${Math.round(metadata.box.textPosition.x)}%, Y ${Math.round(metadata.box.textPosition.y)}% (zona izquierda)`;

  const lowResBadge = metadata.lowResolutionAccepted
    ? `<p style="margin:12px 0;padding:10px 14px;background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;color:#92400e;font-weight:600;">⚠️ Atención taller: el cliente confirmó con resolución baja (${metadata.effectiveDpi} DPI; mínimo recomendado: ${product.minDpi} DPI).</p>`
    : "";

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#1f1a17;line-height:1.5;">
      <div style="background:#9a5b32;color:#ffffff;padding:18px 22px;border-radius:12px 12px 0 0;">
        <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">Nuevo diseño recibido · Tu Puzzle</p>
        <h1 style="margin:6px 0 0;font-size:24px;letter-spacing:0.04em;">${escapeHtml(referenceCode)}</h1>
      </div>

      <div style="border:1px solid #e6ddd1;border-top:0;border-radius:0 0 12px 12px;padding:20px 22px;background:#ffffff;">
        ${lowResBadge}

        <h2 style="margin:0 0 10px;font-size:16px;color:#9a5b32;">Datos del cliente</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
          <tr><td style="padding:5px 0;color:#665b52;width:170px;">Nombre y Apellido</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(metadata.customer.fullName)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Email</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(metadata.customer.email)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">WhatsApp</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(metadata.customer.whatsapp)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Instagram</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(metadata.customer.instagramHandle ?? "No informado")}</td></tr>
        </table>

        <h2 style="margin:0 0 10px;font-size:16px;color:#9a5b32;">Especificaciones del rompecabezas</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
          <tr><td style="padding:5px 0;color:#665b52;width:170px;">Producto</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(product.name)} (${escapeHtml(product.id)})</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Orientación</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(orientationLabel)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Corte final</td><td style="padding:5px 0;font-weight:600;">${effectiveDims.width} × ${effectiveDims.height} mm (${escapeHtml(formatDimensionsCm(effectiveDims))})</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Con sangrado (+${product.bleedMm} mm/lado)</td><td style="padding:5px 0;font-weight:600;">${bleedDims.width} × ${bleedDims.height} mm</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Archivo adjunto</td><td style="padding:5px 0;font-weight:600;">${metadata.exportPixelDimensions.width} × ${metadata.exportPixelDimensions.height} px · JPEG ${Math.round(metadata.exportQuality * 100)}% · ${metadata.effectiveDpi} DPI efectivos</td></tr>
        </table>

        <h2 style="margin:0 0 10px;font-size:16px;color:#9a5b32;">Tapa de caja de madera</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          <tr><td style="padding:5px 0;color:#665b52;width:170px;">Frase exacta</td><td style="padding:5px 0;font-weight:700;font-size:15px;">${escapeHtml(boxPhrase)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Ubicación frase</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(textPosSummary)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Tipografía</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(selectedFont?.label ?? metadata.box.fontId)}</td></tr>
          <tr><td style="padding:5px 0;color:#665b52;">Ícono</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(iconSummary)}</td></tr>
        </table>

        <p style="margin:14px 0 0;font-size:12px;color:#665b52;border-top:1px solid #e6ddd1;padding-top:12px;">
          Adjuntos incluidos: foto final lista para Illustrator (con sangrado y sin líneas de troquel) + vista previa de la tapa de madera.<br/>
          Fecha de registro (ISO): ${escapeHtml(createdAtIso)}
        </p>
      </div>
    </div>
  `.trim();
}

export class ResendOrderEmailService implements OrderEmailService {
  private readonly apiKey: string;
  private readonly destinationEmail: string;
  private readonly fromEmail: string;

  constructor() {
    this.apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
    this.destinationEmail =
      process.env.ORDER_DESTINATION_EMAIL?.trim() || DEFAULT_DESTINATION_EMAIL;
    this.fromEmail =
      process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
  }

  async sendOrderNotification(
    params: SendOrderNotificationParams,
  ): Promise<SendOrderNotificationResult> {
    if (!this.apiKey) {
      throw new Error(
        "Falta configurar RESEND_API_KEY en las variables de entorno del servidor.",
      );
    }

    const resend = new Resend(this.apiKey);
    const subject = `[${params.referenceCode}] Nuevo diseño - ${params.product.name} - ${params.metadata.customer.fullName}`;

    const { data, error } = await resend.emails.send({
      from: this.fromEmail,
      to: [this.destinationEmail],
      replyTo: params.metadata.customer.email,
      subject,
      html: buildOrderEmailHtml(params),
      attachments: [
        {
          filename: params.printImageAttachment.filename,
          content: params.printImageAttachment.content,
          contentType: params.printImageAttachment.contentType,
        },
        {
          filename: params.boxPreviewAttachment.filename,
          content: params.boxPreviewAttachment.content,
          contentType: params.boxPreviewAttachment.contentType,
        },
      ],
    });

    if (error || !data?.id) {
      throw new Error(
        error?.message ?? "Resend no pudo confirmar el envío del correo.",
      );
    }

    return { messageId: data.id };
  }
}
