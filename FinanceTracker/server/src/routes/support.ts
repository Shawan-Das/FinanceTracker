import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../database/connection';
import { validateBody } from '../middleware/validation';
import { supportLimiter } from '../middleware/rateLimit';
import { getTokenFromCookie, verifyToken } from '../shared/token';
import { sendSupportMessage, SUPPORT_EMAIL, SUPPORT_TOPICS, SupportTopic } from '../services/email';

const router = Router();
const SCHEMA = 'finance_tracker';

const topicKeys = Object.keys(SUPPORT_TOPICS) as [SupportTopic, ...SupportTopic[]];

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name').max(100, 'Name is too long'),
  email: z.string().trim().email('Please enter a valid email address').max(255),
  topic: z.enum(topicKeys, { errorMap: () => ({ message: 'Please choose a topic' }) }),
  message: z
    .string()
    .trim()
    .min(10, 'Please write at least a sentence so we can help')
    .max(5000, 'Message is too long (5,000 characters max)'),
  page: z.string().max(200).optional(),
  // Honeypot: hidden from people, filled in by bots.
  website: z.string().max(500).optional(),
});

// GET /api/support — public support details for the client
router.get('/', (_req: Request, res: Response) => {
  res.json({ success: true, data: { email: SUPPORT_EMAIL, topics: SUPPORT_TOPICS } });
});

// POST /api/support/contact — forward a contact-form message to the support inbox
router.post('/contact', supportLimiter, validateBody(contactSchema), async (req: Request, res: Response) => {
  const { name, email, topic, message, page, website } = req.body as z.infer<typeof contactSchema>;

  // Bots that fill the honeypot get a normal-looking success and nothing is sent.
  if (website) {
    res.json({ success: true, data: { sent: true } });
    return;
  }

  // If the sender is signed in, attach their account so support can find it.
  let account: { id: string; email: string; full_name: string } | null = null;
  const token = getTokenFromCookie(req.headers.cookie);
  const payload = token ? verifyToken(token) : null;
  if (payload) {
    try {
      const result = await db.query(`SELECT id, email, full_name FROM ${SCHEMA}.users WHERE id = $1`, [payload.userId]);
      account = result.rows[0] ?? null;
    } catch (err) {
      console.error('Support: could not look up signed-in user', err);
    }
  }

  const sent = await sendSupportMessage({ name, email, topic, message, page, account });
  if (!sent) {
    res.status(502).json({
      success: false,
      error: {
        code: 'EMAIL_FAILED',
        message: `We couldn't send your message right now. Please email ${SUPPORT_EMAIL} directly.`,
      },
    });
    return;
  }

  res.json({ success: true, data: { sent: true } });
});

export default router;
