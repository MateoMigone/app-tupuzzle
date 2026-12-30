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
    <div style="font-family:Outfit,Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#111111;line-height:1.5;">
      <div style="background:#C0392B;color:#FFFFFF;padding:20px 24px;border-radius:12px 12px 0 0;border-bottom:4px solid #FFD300;">
        <p style="margin:0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.92;font-weight:600;">Nuevo diseño recibido · tupuzzleok</p>
        <div style="margin-top:10px;display:inline-block;background:#FFD300;color:#111111;padding:6px 14px;border-radius:8px;font-size:22px;font-weight:700;letter-spacing:0.05em;">${escapeHtml(referenceCode)}</div>
      </div>

      <div style="border:1px solid #E5E5E5;border-top:0;border-radius:0 0 12px 12px;padding:22px 24px;background:#FFFFFF;">
        ${lowResBadge}

        <h2 style="margin:0 0 10px;font-size:16px;color:#C0392B;font-weight:700;">Datos del cliente</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
          <tr><td style="padding:5px 0;color:#5C5C5C;width:170px;">Nombre y Apellido</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(metadata.customer.fullName)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Email</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(metadata.customer.email)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">WhatsApp</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(metadata.customer.whatsapp)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Instagram</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(metadata.customer.instagramHandle ?? "No informado")}</td></tr>
        </table>

        <h2 style="margin:0 0 10px;font-size:16px;color:#C0392B;font-weight:700;">Especificaciones del rompecabezas</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
          <tr><td style="padding:5px 0;color:#5C5C5C;width:170px;">Producto</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(product.name)} (${escapeHtml(product.id)})</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Orientación</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(orientationLabel)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Corte final</td><td style="padding:5px 0;font-weight:600;color:#111111;">${effectiveDims.width} × ${effectiveDims.height} mm (${escapeHtml(formatDimensionsCm(effectiveDims))})</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Con sangrado (+${product.bleedMm} mm/lado)</td><td style="padding:5px 0;font-weight:600;color:#111111;">${bleedDims.width} × ${bleedDims.height} mm</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Archivo adjunto</td><td style="padding:5px 0;font-weight:600;color:#111111;">${metadata.exportPixelDimensions.width} × ${metadata.exportPixelDimensions.height} px · JPEG ${Math.round(metadata.exportQuality * 100)}% · ${metadata.effectiveDpi} DPI efectivos</td></tr>
        </table>

        <h2 style="margin:0 0 10px;font-size:16px;color:#C0392B;font-weight:700;">Tapa de caja de madera</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          <tr><td style="padding:5px 0;color:#5C5C5C;width:170px;">Frase exacta</td><td style="padding:5px 0;font-weight:700;font-size:15px;color:#111111;">${escapeHtml(boxPhrase)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Ubicación frase</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(textPosSummary)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Tipografía</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(selectedFont?.label ?? metadata.box.fontId)}</td></tr>
          <tr><td style="padding:5px 0;color:#5C5C5C;">Ícono</td><td style="padding:5px 0;font-weight:600;color:#111111;">${escapeHtml(iconSummary)}</td></tr>
        </table>

        <p style="margin:14px 0 0;font-size:12px;color:#5C5C5C;border-top:1px solid #E5E5E5;padding-top:12px;">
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
