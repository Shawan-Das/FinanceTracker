// Public details shown on the About, Contact, Privacy and Terms pages.
// Keep SUPPORT_EMAIL in sync with SUPPORT_EMAIL in the server's .env.
export const SITE = {
  name: 'Balqen',
  supportEmail: 'shawandas7429@gmail.com',
  /** Shown on the Privacy Policy and Terms. Bump it whenever either changes. */
  legalUpdated: 'December 20, 2026',
} as const;

export const LEGAL_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/contact', label: 'Contact support' },
] as const;
