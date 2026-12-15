import nodemailer, { type Transporter } from 'nodemailer';
import { STAGES, stageMeta, type DeliveryStage } from '../src/lib/types';

const host = process.env.SMTP_HOST?.trim();
const port = Number(process.env.SMTP_PORT || 587);
const user = process.env.SMTP_USER?.trim();
const pass = process.env.SMTP_PASS?.trim();
const from =
  process.env.SMTP_FROM?.trim() ||
  process.env.MAIL_FROM?.trim() ||
  `TLC INFRATECH <${user || 'tanishqlamba16@gmail.com'}>`;
const appUrl = (process.env.APP_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');

export const mailConfigured = Boolean(host && user && pass);

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!mailConfigured) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: { user, pass },
      pool: true,
      maxConnections: 2,
      connectionTimeout: 12000,
    });
  }
  return transporter;
}

export interface MailResult {
  delivered: boolean;
}

export async function sendMail(input: { to: string; subject: string; html: string; text: string }): Promise<MailResult> {
  const transport = getTransporter();
  if (!transport) {
    console.info(`\n[mail:preview] ${input.subject}\n[mail:preview] to: ${input.to}\n[mail:preview] ${input.text}\n`);
    return { delivered: false };
  }
  try {
    await transport.sendMail({ from, to: input.to, subject: input.subject, html: input.html, text: input.text });
    return { delivered: true };
  } catch (error) {
    console.error('[mail] delivery failed:', error instanceof Error ? error.message : error);
    console.info(`\n[mail:fallback] ${input.subject}\n[mail:fallback] to: ${input.to}\n[mail:fallback] ${input.text}\n`);
    return { delivered: false };
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title: string, preheader: string, body: string): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#000000;color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#08080a;border:1px solid rgba(255,255,255,0.12);border-radius:20px;">
      <tr><td style="padding:30px 28px 18px;">
        <p style="margin:0 0 4px;font-size:10px;letter-spacing:3px;color:rgba(255,255,255,0.4);text-transform:uppercase;">TLC INFRATECH · PANIPAT</p>
        <h1 style="margin:10px 0 0;font-size:26px;line-height:1.1;letter-spacing:-1px;font-weight:800;text-transform:uppercase;color:#ffffff;">${escapeHtml(title)}</h1>
      </td></tr>
      <tr><td style="padding:0 28px 30px;font-size:14px;line-height:1.65;color:rgba(255,255,255,0.7);">${body}</td></tr>
      <tr><td style="padding:18px 28px;border-top:1px solid rgba(255,255,255,0.1);font-size:11px;color:rgba(255,255,255,0.3);">
        TLC Yard, GT Road, Panipat, Haryana 132103 · +91 7495014798<br>
        All Rights Reserved © 2026 TLC INFRATECH · Owned by Tanishq Lamba
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

export function otpEmail(name: string, code: string) {
  const title = 'Verify your email';
  const html = layout(
    title,
    `Your TLC INFRATECH code is ${code}`,
    `<p style="margin:0 0 18px;">Hello ${escapeHtml(name || 'there')},</p>
     <p style="margin:0 0 18px;">Use this 6-digit code to finish creating your TLC INFRATECH account. It expires in 10 minutes.</p>
     <div style="margin:24px 0;padding:20px;border:1px solid rgba(255,255,255,0.2);border-radius:14px;text-align:center;">
       <span style="font-size:32px;font-weight:700;letter-spacing:10px;color:#ffffff;">${escapeHtml(code)}</span>
     </div>
     <p style="margin:0;color:rgba(255,255,255,0.4);font-size:12px;">If you did not request this, ignore this email. Never share the code.</p>`,
  );
  return {
    subject: `TLC INFRATECH · ${code} is your verification code`,
    html,
    text: `Hello ${name || 'there'}, your TLC INFRATECH verification code is ${code}. It expires in 10 minutes.`,
  };
}

export function resetEmail(name: string, link: string) {
  const title = 'Reset your password';
  const html = layout(
    title,
    'Reset link inside',
    `<p style="margin:0 0 18px;">Hello ${escapeHtml(name || 'there')},</p>
     <p style="margin:0 0 18px;">A password reset was requested for your TLC INFRATECH account. This link is valid for 15 minutes.</p>
     <p style="margin:26px 0;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#ffffff;color:#000000;text-decoration:none;padding:13px 24px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Set a new password</a></p>
     <p style="margin:0;color:rgba(255,255,255,0.4);font-size:12px;">If you did not request this, ignore this email. Your password stays the same.</p>`,
  );
  return {
    subject: 'TLC INFRATECH · Reset your password',
    html,
    text: `Reset your TLC INFRATECH password within 15 minutes: ${link}`,
  };
}

export function orderEmail(input: {
  customerName: string;
  orderCode: string;
  status: DeliveryStage;
  total: number;
  vehicleNo?: string;
  note?: string;
  kind: 'confirmation' | 'milestone';
}) {
  const stage = stageMeta(input.status);
  const title = input.kind === 'confirmation' ? 'Order confirmed' : stage.label;
  const steps = STAGES.map((s) => {
    const index = STAGES.findIndex((x) => x.key === s.key);
    const current = STAGES.findIndex((x) => x.key === input.status);
    const mark = index < current ? '✓' : index === current ? '●' : '○';
    const color = index <= current ? '#ffffff' : 'rgba(255,255,255,0.3)';
    return `<tr><td style="padding:4px 0;font-size:12px;color:${color};">${mark} &nbsp;${escapeHtml(s.label)}</td></tr>`;
  }).join('');

  const body = `<p style="margin:0 0 16px;">Hello ${escapeHtml(input.customerName)},</p>
    <p style="margin:0 0 20px;">${
      input.kind === 'confirmation'
        ? 'The yard has your order and queued it for loading. Track every movement from your account.'
        : `Your delivery moved to <strong style="color:#ffffff;">${escapeHtml(stage.label)}</strong>. ${escapeHtml(stage.detail)}`
    }</p>
    <div style="padding:18px;border:1px solid rgba(255,255,255,0.14);border-radius:14px;margin-bottom:22px;">
      <p style="margin:0 0 8px;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.4);">Order</p>
      <p style="margin:0 0 10px;font-size:18px;font-weight:700;color:#ffffff;">${escapeHtml(input.orderCode)}</p>
      <p style="margin:0 0 2px;font-size:13px;color:rgba(255,255,255,0.6);">Order value: ₹${input.total.toFixed(2)}</p>
      ${input.vehicleNo ? `<p style="margin:6px 0 0;font-size:13px;color:rgba(255,255,255,0.75);">Vehicle: ${escapeHtml(input.vehicleNo)}</p>` : ''}
      ${input.note ? `<p style="margin:8px 0 0;font-size:13px;color:rgba(255,255,255,0.6);">${escapeHtml(input.note)}</p>` : ''}
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0">${steps}</table>
    <p style="margin:24px 0 0;"><a href="${appUrl}/track?code=${encodeURIComponent(input.orderCode)}" style="display:inline-block;background:#ffffff;color:#000000;text-decoration:none;padding:13px 24px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Open live tracker</a></p>`;

  const html = layout(title, `${input.orderCode} · ${stage.label}`, body);
  return {
    subject: `TLC INFRATECH · ${input.orderCode} · ${stage.label}`,
    html,
    text: `${input.orderCode}: ${stage.label}. ${stage.detail} Total ₹${input.total.toFixed(2)}. Track: ${appUrl}/track?code=${input.orderCode}`,
  };
}
