/**
 * Email templates: user input is escaped, every email carries the support
 * and legal links, and headers can't be injected through names.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const { sendMail } = vi.hoisted(() => {
  // Pretend SMTP is configured so sendMail is called instead of console logging.
  process.env.SMTP_USER = 'test-user';
  process.env.FRONTEND_URL = 'https://app.test/';
  process.env.SUPPORT_EMAIL = 'help@app.test';
  process.env.VERIFICATION_CODE_EXPIRY_MINUTES = '20';
  return { sendMail: vi.fn(async () => ({})) };
});

vi.mock('nodemailer', () => ({
  default: { createTransport: () => ({ verify: () => Promise.resolve(), sendMail }) },
}));

import { escapeHtml, sendTransactionReceipt, sendVerificationCode, sendSupportMessage } from '../services/email';

const lastMail = () => (sendMail.mock.calls.at(-1) as any[])[0];

describe('email templates', () => {
  beforeEach(() => sendMail.mockClear());

  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
  });

  it('escapes user-entered fields in receipts sent to contacts', async () => {
    await sendTransactionReceipt({
      to: 'friend@example.com',
      senderName: 'Eve <script>alert(1)</script>',
      recipientName: 'Bob',
      transactionType: 'LEND',
      amount: 5000,
      date: '2026-12-10',
      description: '<a href="http://phish.example">click</a>',
    });
    const mail = lastMail();
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('href="http://phish.example"');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).toContain('recorded money they lent to you');
  });

  it('keeps receipt subjects on one line', async () => {
    await sendTransactionReceipt({
      to: 'friend@example.com',
      senderName: 'Eve\r\nBcc: victim@example.com',
      recipientName: 'Bob',
      transactionType: 'BORROW',
      amount: 100,
      date: '2026-12-10',
      description: null,
    });
    expect(lastMail().subject).not.toMatch(/[\r\n]/);
  });

  it('puts support and legal links in the footer, using FRONTEND_URL', async () => {
    await sendVerificationCode('new@example.com', '482913', 'registration');
    const mail = lastMail();
    for (const path of ['/about', '/privacy', '/terms', '/contact']) {
      expect(mail.html).toContain(`https://app.test${path}`);
      expect(mail.text).toContain(`https://app.test${path}`);
    }
    expect(mail.html).toContain('help@app.test');
    expect(mail.subject).toContain('482913');
  });

  it('shows the configured code expiry instead of a fixed 15 minutes', async () => {
    await sendVerificationCode('new@example.com', '482913', 'password_reset');
    expect(lastMail().text).toContain('20 minutes');
  });

  it('sends contact messages to the support inbox with reply-to set to the sender', async () => {
    await sendSupportMessage({
      name: 'Rafi "R" <Ahmed>',
      email: 'rafi@example.com',
      topic: 'privacy',
      message: 'Please delete my account.\n<img src=x onerror=alert(1)>',
      account: null,
    });
    const mail = lastMail();
    expect(mail.to).toBe('help@app.test');
    expect(mail.replyTo).toContain('<rafi@example.com>');
    expect(mail.replyTo).not.toContain('"R"');
    expect(mail.html).not.toContain('<img src=x');
    expect(mail.subject).toContain('Data & privacy request');
  });
});
