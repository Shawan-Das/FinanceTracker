import nodemailer from 'nodemailer';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Create reusable transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Verify connection on startup (non-blocking)
transporter.verify().then(() => {
  console.log('✅ Email server connected');
}).catch((err) => {
  console.warn('⚠️  Email server not available:', err.message);
  console.warn('   Emails will be logged to console instead.');
});

// Whether to actually send emails or just log them
const isEmailConfigured = !!process.env.SMTP_USER && process.env.SMTP_USER !== 'your-ethereal-user@ethereal.email';

const FROM_ADDRESS = process.env.EMAIL_FROM || 'Balqen <noreply@balqen.com>';
const CODE_EXPIRY_MINUTES = parseInt(process.env.VERIFICATION_CODE_EXPIRY_MINUTES || '15', 10);

/** Inbox that receives contact-form messages. */
export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'shawandas7429@gmail.com';

/** Public web address of the app, used for links in emails. */
const APP_URL = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');

// =============================================================================
// Helpers
// =============================================================================

/** Escape user-supplied text before it goes into email HTML. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const formatBdt = (amount: number) =>
  `BDT ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatLongDate = (date: string) =>
  new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

// Brand palette (mirrors the web app's tokens)
const C = {
  canvas: '#e8e8e2',
  card: '#ffffff',
  line: '#e8e8e3',
  subtle: '#f6f6f3',
  ink: '#111114',
  lime: '#c8f169',
  text: '#18181c',
  muted: '#6f6f7a',
};

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * Shared email shell. Table-based with inline styles so it renders the same
 * in Gmail, Outlook and Apple Mail. `content` is trusted HTML built by the
 * template functions below (all user input escaped before it gets here).
 */
function emailLayout({ preheader, content, footerNote }: { preheader: string; content: string; footerNote?: string }): string {
  const link = (path: string, label: string) =>
    `<a href="${APP_URL}${path}" style="color:${C.muted};text-decoration:underline;">${label}</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>Balqen</title>
</head>
<body style="margin:0;padding:0;background:${C.canvas};font-family:${FONT};-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.canvas};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
          <!-- Brand -->
          <tr>
            <td style="padding:0 4px 16px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="32" height="32" align="center" valign="middle" style="background:${C.lime};border-radius:9px;color:${C.ink};font-size:16px;font-weight:800;line-height:32px;">B</td>
                  <td style="padding-left:10px;color:${C.ink};font-size:17px;font-weight:800;letter-spacing:-0.3px;">Balqen</td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Card -->
          <tr>
            <td style="background:${C.card};border:1px solid ${C.line};border-radius:20px;padding:32px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 8px 0;color:${C.muted};font-size:12px;line-height:1.6;text-align:center;">
              ${footerNote ? `<p style="margin:0 0 12px;">${footerNote}</p>` : ''}
              <p style="margin:0 0 8px;">
                Need help? Write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${C.ink};font-weight:600;text-decoration:none;">${SUPPORT_EMAIL}</a>
              </p>
              <p style="margin:0 0 8px;">
                ${link('/about', 'About')} &nbsp;·&nbsp; ${link('/privacy', 'Privacy')} &nbsp;·&nbsp; ${link('/terms', 'Terms')} &nbsp;·&nbsp; ${link('/contact', 'Contact support')}
              </p>
              <p style="margin:0;">&copy; ${new Date().getFullYear()} Balqen</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Plain-text footer shared by every email. */
function textFooter(): string {
  return [
    '--',
    `Need help? Write to ${SUPPORT_EMAIL}`,
    `About: ${APP_URL}/about`,
    `Privacy: ${APP_URL}/privacy`,
    `Terms: ${APP_URL}/terms`,
    `Contact support: ${APP_URL}/contact`,
  ].join('\n');
}

const h1 = (text: string) =>
  `<h1 style="margin:0 0 8px;color:${C.text};font-size:22px;font-weight:800;letter-spacing:-0.4px;line-height:1.25;">${text}</h1>`;
const para = (html: string, extra = '') =>
  `<p style="margin:0 0 14px;color:#3e3e46;font-size:14px;line-height:1.65;${extra}">${html}</p>`;

function detailRows(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px;">
    ${rows
      .map(
        ([label, value]) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid ${C.line};color:${C.muted};font-size:13px;width:38%;vertical-align:top;">${label}</td>
        <td style="padding:10px 0;border-bottom:1px solid ${C.line};color:${C.text};font-size:13px;font-weight:600;text-align:right;vertical-align:top;">${value}</td>
      </tr>`,
      )
      .join('')}
  </table>`;
}

// =============================================================================
// Verification / password reset
// =============================================================================

function verificationCopy(purpose: 'registration' | 'password_reset') {
  return purpose === 'registration'
    ? {
        title: 'Verify your email',
        body: 'Thanks for signing up for Balqen. Enter this code on the sign-up screen to confirm your email address.',
        ignore: "If you didn't create a Balqen account, you can ignore this email and no account will be activated.",
      }
    : {
        title: 'Reset your password',
        body: 'We got a request to reset the password on your Balqen account. Enter this code to choose a new one.',
        ignore: "If you didn't ask for this, ignore this email. Your password stays the same.",
      };
}

function verificationEmailHtml(code: string, purpose: 'registration' | 'password_reset'): string {
  const copy = verificationCopy(purpose);
  const content = `
    ${h1(copy.title)}
    ${para(copy.body)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">
      <tr>
        <td align="center" style="background:${C.ink};border-radius:16px;padding:22px 12px;">
          <div style="color:#8b8b96;font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px;">Your code</div>
          <div style="color:${C.lime};font-size:34px;font-weight:800;letter-spacing:10px;font-family:'SFMono-Regular',Consolas,'Courier New',monospace;">${escapeHtml(code)}</div>
        </td>
      </tr>
    </table>
    ${para(`The code expires in <strong>${CODE_EXPIRY_MINUTES} minutes</strong>. Don't share it with anyone; Balqen will never ask you for it.`)}
    ${para(copy.ignore, `color:${C.muted};font-size:13px;margin:0;`)}
  `;
  return emailLayout({ preheader: `Your Balqen code is ${code}`, content });
}

function verificationEmailText(code: string, purpose: 'registration' | 'password_reset'): string {
  const copy = verificationCopy(purpose);
  return `${copy.title}

${copy.body}

Your verification code: ${code}

The code expires in ${CODE_EXPIRY_MINUTES} minutes. Don't share it with anyone.

${copy.ignore}

${textFooter()}`;
}

// =============================================================================
// Send Functions
// =============================================================================

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  try {
    if (!isEmailConfigured) {
      // Development mode: log to console
      console.log('\n📧 ═══════════════════════════════════════');
      console.log(`   To: ${options.to}`);
      if (options.replyTo) console.log(`   Reply-To: ${options.replyTo}`);
      console.log(`   Subject: ${options.subject}`);
      console.log('   ─────────────────────────────────────');
      const codeMatch = options.text.match(/code:\s*(\w+)/i);
      if (codeMatch) {
        console.log(`   🔑 Verification Code: ${codeMatch[1]}`);
      } else {
        console.log(options.text.split('\n--\n')[0].slice(0, 1200));
      }
      console.log('   ═══════════════════════════════════════\n');
      return true;
    }

    await transporter.sendMail({
      from: FROM_ADDRESS,
      to: options.to,
      replyTo: options.replyTo,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

export async function sendVerificationCode(
  email: string,
  code: string,
  purpose: 'registration' | 'password_reset',
): Promise<boolean> {
  const subject = purpose === 'registration'
    ? `${code} is your Balqen verification code`
    : `${code} is your Balqen password reset code`;

  return sendEmail({
    to: email,
    subject,
    html: verificationEmailHtml(code, purpose),
    text: verificationEmailText(code, purpose),
  });
}

// =============================================================================
// Transaction receipt (sent to a contact when the user opts in)
// =============================================================================

interface ReceiptData {
  senderName: string;
  recipientName: string;
  transactionType: string;
  amount: number;
  date: string;
  description: string | null;
}

// Entry labels from the recipient's side (the sender recorded the opposite).
const RECIPIENT_LABEL: Record<string, string> = {
  LEND: 'Loan to you',
  BORROW: 'Loan from you',
  LEND_REPAYMENT: 'Your repayment',
  BORROW_REPAYMENT: 'Repayment to you',
};
const RECIPIENT_PHRASE: Record<string, string> = {
  LEND: 'a loan to you',
  BORROW: 'a loan from you',
  LEND_REPAYMENT: 'your repayment',
  BORROW_REPAYMENT: 'a repayment to you',
};
const recipientLabel = (type: string) =>
  RECIPIENT_LABEL[type] ?? type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function receiptIntro(d: ReceiptData): string {
  // Phrased from the recipient's side of the entry.
  switch (d.transactionType) {
    case 'LEND':
      return `${d.senderName} recorded money they lent to you.`;
    case 'BORROW':
      return `${d.senderName} recorded money they borrowed from you.`;
    case 'LEND_REPAYMENT':
      return `${d.senderName} recorded a repayment you made to them.`;
    case 'BORROW_REPAYMENT':
      return `${d.senderName} recorded a repayment they made to you.`;
    default:
      return `${d.senderName} shared a transaction record with you.`;
  }
}

function transactionReceiptHtml(d: ReceiptData): string {
  const typeLabel = recipientLabel(d.transactionType);

  const rows: [string, string][] = [
    ['Date', escapeHtml(formatLongDate(d.date))],
    ['Recorded by', escapeHtml(d.senderName)],
    ['Type', escapeHtml(typeLabel)],
  ];
  if (d.description) rows.push(['Note', escapeHtml(d.description)]);

  const content = `
    ${para(`Hi ${escapeHtml(d.recipientName)},`)}
    ${para(escapeHtml(receiptIntro(d)))}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 10px;">
      <tr>
        <td align="center" style="background:${C.subtle};border:1px solid ${C.line};border-radius:16px;padding:22px 12px;">
          <div style="color:${C.muted};font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:6px;">${escapeHtml(typeLabel)}</div>
          <div style="color:${C.ink};font-size:30px;font-weight:800;letter-spacing:-0.5px;">${escapeHtml(formatBdt(d.amount))}</div>
        </td>
      </tr>
    </table>
    ${detailRows(rows)}
    ${para(
      `If something here looks wrong, contact ${escapeHtml(d.senderName)} directly. Balqen only delivered this copy and can't change their records.`,
      `color:${C.muted};font-size:13px;margin:16px 0 0;`,
    )}
  `;

  return emailLayout({
    preheader: `${d.senderName} recorded ${formatBdt(d.amount)} with you`,
    content,
    footerNote: `You got this email because ${escapeHtml(d.senderName)} added you as a contact in Balqen and chose to send you a copy of this entry. To report misuse, write to the support address below.`,
  });
}

function transactionReceiptText(d: ReceiptData): string {
  return `Hi ${d.recipientName},

${receiptIntro(d)}

Amount: ${formatBdt(d.amount)}
Type: ${recipientLabel(d.transactionType)}
Date: ${formatLongDate(d.date)}${d.description ? `\nNote: ${d.description}` : ''}

If something here looks wrong, contact ${d.senderName} directly. Balqen only delivered this copy.

You got this email because ${d.senderName} added you as a contact in Balqen and chose to send you a copy of this entry.

${textFooter()}`;
}

export interface SendReceiptOptions extends ReceiptData {
  to: string;
}

export async function sendTransactionReceipt(options: SendReceiptOptions): Promise<boolean> {
  const { to, ...data } = options;
  // Strip line breaks so a user-entered name can't inject extra headers.
  const sender = data.senderName.replace(/[\r\n]+/g, ' ');
  const phrase = RECIPIENT_PHRASE[data.transactionType] ?? 'a transaction with you';

  return sendEmail({
    to,
    subject: `${sender} recorded ${phrase}: ${formatBdt(data.amount)}`,
    html: transactionReceiptHtml(data),
    text: transactionReceiptText(data),
  });
}

// =============================================================================
// Contact form → support inbox
// =============================================================================

export const SUPPORT_TOPICS = {
  general: 'General question',
  bug: 'Bug report',
  account: 'Account & sign-in',
  privacy: 'Data & privacy request',
  feedback: 'Feedback & ideas',
} as const;

export type SupportTopic = keyof typeof SUPPORT_TOPICS;

export interface SupportMessage {
  name: string;
  email: string;
  topic: SupportTopic;
  message: string;
  page?: string;
  account?: { id: string; email: string; full_name: string } | null;
}

export async function sendSupportMessage(m: SupportMessage): Promise<boolean> {
  const topicLabel = SUPPORT_TOPICS[m.topic];
  const received = new Date().toUTCString();
  const accountLine = m.account
    ? `${m.account.full_name} <${m.account.email}> (user ${m.account.id})`
    : 'Not signed in';

  const rows: [string, string][] = [
    ['From', `${escapeHtml(m.name)}<br><a href="mailto:${escapeHtml(m.email)}" style="color:${C.ink};">${escapeHtml(m.email)}</a>`],
    ['Topic', escapeHtml(topicLabel)],
    ['Balqen account', escapeHtml(accountLine)],
    ['Received', escapeHtml(received)],
  ];
  if (m.page) rows.push(['Sent from', escapeHtml(m.page)]);

  const content = `
    <div style="display:inline-block;background:${C.lime};color:${C.ink};font-size:11px;font-weight:700;border-radius:999px;padding:4px 10px;margin-bottom:14px;">${escapeHtml(topicLabel)}</div>
    ${h1('New support message')}
    ${para(`Reply to this email to answer ${escapeHtml(m.name)} directly.`, `color:${C.muted};`)}
    ${detailRows(rows)}
    <div style="margin-top:18px;background:${C.subtle};border:1px solid ${C.line};border-radius:14px;padding:16px 18px;color:${C.text};font-size:14px;line-height:1.65;white-space:pre-wrap;word-wrap:break-word;">${escapeHtml(m.message)}</div>
  `;

  const text = `New support message: ${topicLabel}

From: ${m.name} <${m.email}>
Balqen account: ${accountLine}
Received: ${received}${m.page ? `\nSent from: ${m.page}` : ''}

${m.message}

${textFooter()}`;

  // Single-line subject; the name comes from a form field.
  const subjectName = m.name.replace(/[\r\n]+/g, ' ').slice(0, 60);

  return sendEmail({
    to: SUPPORT_EMAIL,
    replyTo: `${m.name.replace(/[\r\n"<>]+/g, ' ').trim()} <${m.email}>`,
    subject: `[Balqen support] ${topicLabel}: ${subjectName}`,
    html: emailLayout({ preheader: m.message.slice(0, 120), content }),
    text,
  });
}

// =============================================================================
// Code Generation
// =============================================================================

/**
 * Generate a 6-digit numeric verification code using a CSPRNG.
 */
export function generateVerificationCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}
