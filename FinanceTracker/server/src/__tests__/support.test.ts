/**
 * Contact-form endpoint: validation, honeypot, signed-in account lookup and
 * the failure path when the email can't be sent.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import express from 'express';
import http from 'http';

const sent: any[] = [];
let sendResult = true;

vi.mock('../database/connection', () => ({
  db: {
    query: vi.fn(async (_sql: string, params: any[]) => ({
      rows: params?.[0] === 'user-1' ? [{ id: 'user-1', email: 'owner@example.com', full_name: 'Owner Person' }] : [],
    })),
  },
}));

vi.mock('../services/email', () => ({
  SUPPORT_EMAIL: 'support@example.com',
  SUPPORT_TOPICS: { general: 'General question', bug: 'Bug report', account: 'Account', privacy: 'Privacy', feedback: 'Feedback' },
  sendSupportMessage: vi.fn(async (m: any) => {
    sent.push(m);
    return sendResult;
  }),
}));

vi.mock('../middleware/rateLimit', () => ({
  supportLimiter: (_req: any, _res: any, next: any) => next(),
}));

vi.mock('../shared/token', () => ({
  getTokenFromCookie: (cookie?: string) => (cookie?.startsWith('token=') ? cookie.slice(6) : null),
  verifyToken: (token: string) => (token === 'valid' ? { userId: 'user-1' } : null),
}));

function post(server: http.Server, path: string, body: any, cookie?: string): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const addr = server.address() as any;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode!, body: data ? JSON.parse(data) : null }));
      },
    );
    req.on('error', reject);
    if (body !== undefined) req.write(JSON.stringify(body));
    req.end();
  });
}

const valid = {
  name: 'Rafi Ahmed',
  email: 'rafi@example.com',
  topic: 'bug',
  message: 'The loans page shows the wrong due date for one entry.',
};

describe('Support contact endpoint', () => {
  let server: http.Server;

  beforeAll(async () => {
    const routes = (await import('../routes/support')).default;
    const app = express();
    app.use(express.json());
    app.use('/api/support', routes);
    await new Promise<void>((resolve) => {
      server = app.listen(0, resolve);
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    sent.length = 0;
    sendResult = true;
  });

  it('returns the public support address', async () => {
    const res = await post(server, '/api/support', undefined);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('support@example.com');
  });

  it('forwards a valid message', async () => {
    const res = await post(server, '/api/support/contact', valid);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ name: 'Rafi Ahmed', email: 'rafi@example.com', topic: 'bug', account: null });
  });

  it('rejects a bad email, an unknown topic and a too-short message', async () => {
    for (const bad of [
      { ...valid, email: 'not-an-email' },
      { ...valid, topic: 'sales' },
      { ...valid, message: 'hi' },
      { ...valid, name: '' },
    ]) {
      const res = await post(server, '/api/support/contact', bad);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(sent).toHaveLength(0);
  });

  it('pretends to succeed but sends nothing when the honeypot is filled', async () => {
    const res = await post(server, '/api/support/contact', { ...valid, website: 'http://spam.example' });
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it('attaches the account of a signed-in sender', async () => {
    await post(server, '/api/support/contact', valid, 'token=valid');
    expect(sent[0].account).toEqual({ id: 'user-1', email: 'owner@example.com', full_name: 'Owner Person' });
  });

  it('ignores an invalid session instead of failing', async () => {
    const res = await post(server, '/api/support/contact', valid, 'token=forged');
    expect(res.status).toBe(200);
    expect(sent[0].account).toBeNull();
  });

  it('returns 502 with the direct address when sending fails', async () => {
    sendResult = false;
    const res = await post(server, '/api/support/contact', valid);
    expect(res.status).toBe(502);
    expect(res.body.error.message).toContain('support@example.com');
  });
});
