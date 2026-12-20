import { Link } from 'react-router-dom';
import LegalDocument, { LegalSection } from '../components/LegalDocument';
import { SITE } from '../config/site';

const mail = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>;

const sections: LegalSection[] = [
  {
    id: 'collect',
    title: 'What we collect',
    content: (
      <>
        <h3>Your account</h3>
        <p>
          Your full name, your email address and your password. We never store the password itself, only a one-way hash
          made with bcrypt, so nobody at Balqen can read it.
        </p>
        <h3>What you enter</h3>
        <p>
          Everything you type into your ledger: money accounts and opening balances, transactions and transfers,
          categories, loans and repayments, and the people you record them with. For a person you can add a name and,
          if you choose, a phone number, an email address and notes.
        </p>
        <h3>Sign-in and security records</h3>
        <p>
          Each sign-in attempt is logged with the email used, your IP address, the time and whether it worked. We use
          these records to lock an account for a few minutes after repeated failed attempts. We also store the
          six-digit codes we email you for verification and password resets; each one expires after a short time.
        </p>
        <h3>Support messages</h3>
        <p>
          When you use the <Link to="/contact">contact page</Link> we receive your name, your email address, the topic
          and your message. If you're signed in, we also receive your account ID so we can find your account.
        </p>
        <h3>What we don't collect</h3>
        <p>
          Balqen doesn't connect to your bank or mobile wallet, and it never asks for card numbers, bank passwords or PINs.
          It doesn't read your phone contacts or your location, and there are no analytics or advertising trackers in
          the app.
        </p>
      </>
    ),
  },
  {
    id: 'use',
    title: 'How we use it',
    content: (
      <>
        <p>We use your information only to run Balqen:</p>
        <ul>
          <li>to show your balances, reports, vouchers and history back to you;</li>
          <li>to send sign-up verification codes and password reset codes;</li>
          <li>to protect accounts, through rate limits and temporary lockouts after failed sign-ins;</li>
          <li>to send a receipt to one of your contacts when you ask for it (see the next section);</li>
          <li>to answer your support messages.</li>
        </ul>
        <p>
          We don't sell your data, we don't show ads, and we don't share your ledger with anyone for marketing.
        </p>
      </>
    ),
  },
  {
    id: 'receipts',
    title: 'Emails to people you add',
    content: (
      <>
        <p>
          When you record a loan, a borrowing or a repayment with someone who has an email address, you can choose to
          email them a receipt. Nothing is sent unless you turn this on for that entry.
        </p>
        <p>
          The receipt shows your name, the amount, the type of entry, the date and any note you wrote. Only add
          someone's email if they're happy to hear from you this way. Every receipt tells the recipient why they got it
          and how to report misuse.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    content: (
      <>
        <p>Balqen sets one cookie and keeps a few small values in your browser:</p>
        <ul>
          <li>
            <strong>Sign-in cookie</strong> (<code>token</code>). It keeps you signed in for up to 7 days or until you
            sign out. Scripts on the page can't read it.
          </li>
          <li>
            <strong>Theme</strong> (local storage). Remembers whether you picked light, dark or system mode.
          </li>
          <li>
            <strong>Quick-entry shortcuts</strong> (local storage). Shortcuts you create on the dashboard are saved in
            your browser only, not on our servers.
          </li>
          <li>
            <strong>Update flag</strong> (session storage). Lets the app reload itself once after a new version is
            released.
          </li>
        </ul>
        <p>There are no analytics, advertising or third-party tracking cookies.</p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who else handles your data',
    content: (
      <>
        <p>A few service providers process data on our behalf so Balqen can work:</p>
        <ul>
          <li>our hosting provider, which runs the app server and stores the database;</li>
          <li>our email delivery provider, which sends verification codes, receipts and support replies;</li>
          <li>
            Google Fonts, which serves the typeface the app uses. Your browser downloads the font from Google, so
            Google receives your IP address and browser details when you load the app.
          </li>
        </ul>
        <p>
          Apart from these, we only disclose information if the law requires it, for example in response to a valid
          court order.
        </p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'How we protect it',
    content: (
      <>
        <p>
          Passwords are hashed with bcrypt. The sign-in cookie can't be read by scripts on the page. Sign-in, password
          reset and contact endpoints are rate limited, and accounts lock for a while after repeated wrong passwords.
          Every request checks that the data belongs to the signed-in user.
        </p>
        <p>
          No system is perfectly secure. If you find a security problem, please tell us at {mail} before sharing it
          publicly.
        </p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    content: (
      <>
        <p>
          We keep your account and ledger for as long as your account exists. When you delete an entry, account,
          category or person, it moves to the Recycle Bin, where you can restore it. Items in the Recycle Bin stay
          stored until your account is deleted.
        </p>
        <p>
          Verification codes stop working once they expire. Sign-in records are kept to protect your account. Support
          emails stay in our inbox for as long as we need them to help you.
        </p>
        <p>
          If you ask us to delete your account, we delete your account and everything in your ledger within 30 days of
          confirming the request, and we email you when it's done.
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    title: 'Your choices',
    content: (
      <>
        <ul>
          <li>
            <strong>See and correct your data.</strong> Everything you've entered in your ledger is visible and editable
            in the app, and you can change your password in Settings. To change the name or email on your account,
            contact us.
          </li>
          <li>
            <strong>Take a copy.</strong> Use the print and PDF export on the Reports page.
          </li>
          <li>
            <strong>Delete entries.</strong> Delete anything from the app; restore it from the Recycle Bin if you change
            your mind.
          </li>
          <li>
            <strong>Delete your account.</strong> Send a request from the <Link to="/contact?topic=privacy">contact page</Link>{' '}
            or email {mail} from the address you signed up with. We may ask you to confirm before deleting.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    content: <p>Balqen isn't meant for children under 13, and we don't knowingly collect their information.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    content: (
      <p>
        When we change this policy we update the date at the top of the page. If a change affects how we use data you've
        already given us, we'll tell you by email before it takes effect.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    content: (
      <p>
        Write to {mail} or use the <Link to="/contact">contact page</Link> for any question about your data or this
        policy.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what information Balqen stores, why, who else handles it and what you can do about it.
          Balqen is a personal finance ledger: you type in your own accounts, transactions and loans, and only you can see
          them.
        </p>
      }
      sections={sections}
    />
  );
}
