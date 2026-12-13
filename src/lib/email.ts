import { formatPrice } from "@/lib/utils";
import { logger } from "./logger";
import { otpEmailHtml } from "./otp-email";
import { EMAIL_ASSETS } from "./email-assets";

const FROM = {
  orders: () => process.env.EMAIL_FROM_ORDERS || "GamzKit <orders@gamzkit.com>",
  support: () => process.env.EMAIL_FROM_SUPPORT || "GamzKit <support@gamzkit.com>",
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function deliver(mail: {
  from: string; to: string; subject: string; html: string;
  reply_to?: string;
  attachments?: { filename: string; content: string; content_id: string }[];
}) {
  if (!process.env.RESEND_API_KEY) {
    logger.warn(`[Email] RESEND_API_KEY not set, not sent: ${mail.subject}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({ ...mail, to: [mail.to] }),
    });
    if (!res.ok) logger.error(`[Email] Resend rejected (${res.status}): ${await res.text()}`);
    return res.ok;
  } catch (error) {
    logger.error("[Email] Send failed", error);
    return false;
  }
}

export const OTP_LENGTH = 6;
export const OTP_MINUTES = 5;

export function sendPasswordResetOtp(to: string, otp: string) {
  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== "production") {
    console.log(`[DEV] Password reset OTP for ${to}: ${otp}`);
  }
  const html = otpEmailHtml(otp, OTP_MINUTES);
  return deliver({
    from: FROM.support(),
    to,
    subject: "Your GAMZKIT password reset OTP",
    html,
    attachments: Object.entries(EMAIL_ASSETS)
      .filter(([name]) => html.includes(`cid:${name}"`))
      .map(([name, content]) => ({ filename: `${name}.png`, content, content_id: name })),
  });
}

export async function sendContactEmail(m: { name: string; email: string; subject: string; message: string }) {
  const to = process.env.SUPPORT_INBOX;
  if (!to) return false;
  return deliver({
    from: FROM.support(),
    to,
    reply_to: m.email,
    subject: `[Contact] ${m.subject || m.name}`,
    html: `<p><b>${escapeHtml(m.name)}</b> (${escapeHtml(m.email)})</p><p style="white-space:pre-wrap">${escapeHtml(m.message)}</p>`,
  });
}

export interface InvoiceEmailOptions {
  toEmail: string;
  customerName: string;
  orderNumber: string;
  totalAmount: number;
  paymentMethod: string;
  items: { name: string; quantity: number; price: number }[];
}

/**
 * Sends order invoice email to customer upon successful order placement.
 * Uses environment SMTP configuration if available, otherwise logs invoice summary.
 */
export async function sendOrderInvoiceEmail(options: InvoiceEmailOptions): Promise<boolean> {
  const { toEmail, customerName, orderNumber, totalAmount, paymentMethod, items } = options;

  if (!toEmail) return false;

  const itemsHtml = items
    .map(
      (item) => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.name)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatPrice((item.price * item.quantity))}</td>
    </tr>`
    )
    .join("");

  const emailHtml = `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; rounded: 12px;">
    <h2 style="color: #4f46e5; margin-bottom: 4px;">GamzKit - Order Confirmation</h2>
    <p style="color: #666; font-size: 14px; margin-top: 0;">Order #${orderNumber}</p>
    
    <p>Hi <strong>${escapeHtml(customerName)}</strong>,</p>
    <p>Thank you for your order at GamzKit! We have received your order and are processing it.</p>
    
    <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
      <thead>
        <tr style="background-color: #f8fafc; text-align: left;">
          <th style="padding: 8px; border-bottom: 2px solid #e2e8f0;">Item</th>
          <th style="padding: 8px; border-bottom: 2px solid #e2e8f0; text-align: center;">Qty</th>
          <th style="padding: 8px; border-bottom: 2px solid #e2e8f0; text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>
    
    <div style="margin-top: 20px; text-align: right;">
      <p style="font-size: 16px; font-weight: bold; color: #1e293b;">
        Total Amount: <span style="color: #4f46e5;">${formatPrice(totalAmount)}</span>
      </p>
      <p style="font-size: 12px; color: #64748b;">Payment Method: ${paymentMethod}</p>
    </div>
    
    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
    
    <p style="font-size: 12px; color: #94a3b8; text-align: center;">
      If you have any questions, track your order on our site or reply to support@gamzkit.com.
    </p>
  </div>
  `;

  try {
    logger.info(`[Email Service] Prepared Invoice Email for ${toEmail} (Order #${orderNumber})`);
    
    return await deliver({
      from: FROM.orders(),
      to: toEmail,
      subject: `Your GamzKit Invoice #${orderNumber}`,
      html: emailHtml,
    });
  } catch (error) {
    logger.error("Failed to send order invoice email:", error);
    return false;
  }
}
