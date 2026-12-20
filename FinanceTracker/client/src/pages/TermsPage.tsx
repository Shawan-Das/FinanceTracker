import { Link } from 'react-router-dom';
import LegalDocument, { LegalSection } from '../components/LegalDocument';
import { SITE } from '../config/site';

const mail = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>;

const sections: LegalSection[] = [
  {
    id: 'what',
    title: 'What Balqen is',
    content: (
      <>
        <p>
          Balqen is a record-keeping tool. You enter your own accounts, transactions, loans and contacts, and Balqen adds
          them up into balances, reports and vouchers.
        </p>
        <p>
          Balqen is not a bank or a payment service. It doesn't hold money, move money or connect to your bank or mobile
          wallet. Balances in the app are calculated from what you type in and may not match your real accounts. Nothing
          in Balqen is financial, tax or legal advice.
        </p>
      </>
    ),
  },
  {
    id: 'account',
    title: 'Your account',
    content: (
      <ul>
        <li>You need to be at least 13 years old to use Balqen.</li>
        <li>Use a real email address you can access. We send sign-in and reset codes there.</li>
        <li>Keep your password to yourself. You're responsible for what happens in your account.</li>
        <li>One account is for one person. Don't share it or create accounts for other people without their consent.</li>
        <li>If you think someone else has used your account, change your password and tell us at {mail}.</li>
      </ul>
    ),
  },
  {
    id: 'data',
    title: 'Your data',
    content: (
      <p>
        What you put into Balqen stays yours. You allow us to store and process it only as far as we need to run the
        service for you, as described in the <Link to="/privacy">Privacy Policy</Link>. You can export it from the Reports
        page and ask us to delete your account at any time.
      </p>
    ),
  },
  {
    id: 'contacts',
    title: 'People you add and receipts',
    content: (
      <>
        <p>
          When you add a person, you're recording information about someone else. Only add details you're allowed to
          have, and keep notes about people accurate and respectful.
        </p>
        <p>
          Email receipts go out in your name. Send them only to people who expect them and only for real transactions.
          Using receipts to pressure, harass or mislead anyone is not allowed, and we may turn off receipts or suspend an
          account that does it.
        </p>
      </>
    ),
  },
  {
    id: 'use',
    title: 'Acceptable use',
    content: (
      <>
        <p>Don't use Balqen to:</p>
        <ul>
          <li>record or plan anything illegal, including fraud or money laundering;</li>
          <li>try to get into other people's accounts or data, or test our security without asking us first;</li>
          <li>overload the service, scrape it, or get around rate limits;</li>
          <li>send spam through the contact form or receipt emails;</li>
          <li>copy, resell or reverse-engineer the app to attack it or its users.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'documents',
    title: 'Reports and vouchers',
    content: (
      <p>
        Vouchers, receipts and reports are produced from your own entries. They aren't bank statements or official
        documents, and Balqen doesn't verify them. If you give one to someone else, you're responsible for what it says.
      </p>
    ),
  },
  {
    id: 'availability',
    title: 'Availability and changes',
    content: (
      <>
        <p>
          Balqen is currently free. We try to keep it running and your data safe, but we can't promise the service will
          always be available or free of errors. We may add, change or remove features over time.
        </p>
        <p>Export your records now and then, so you have your own copy.</p>
      </>
    ),
  },
  {
    id: 'ending',
    title: 'Ending your use',
    content: (
      <p>
        You can stop using Balqen whenever you like and ask us to delete your account. We may suspend or close an account
        that breaks these terms or puts other people or the service at risk. Where we can, we'll tell you why and give you
        a chance to export your data first.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Disclaimer and limits of liability',
    content: (
      <>
        <p>
          Balqen is provided "as is", without warranties of any kind. You're responsible for the decisions you make with
          the numbers you see in the app.
        </p>
        <p>
          As far as the law allows, we aren't liable for indirect or consequential losses, or for losses caused by wrong
          entries, decisions based on the app, or data loss. Nothing in these terms limits any rights you have that the
          law doesn't allow us to exclude.
        </p>
      </>
    ),
  },
  {
    id: 'law',
    title: 'Governing law',
    content: <p>These terms are governed by the laws of Bangladesh.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    content: (
      <p>
        When we change these terms we update the date at the top. For significant changes we'll tell you by email before
        they take effect. If you keep using Balqen after that, the new terms apply.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    content: (
      <p>
        Questions about these terms? Write to {mail} or use the <Link to="/contact">contact page</Link>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms and Conditions"
      intro={
        <p>
          These terms cover your use of Balqen. By creating an account or using the app, you agree to them. Please also
          read the <Link to="/privacy">Privacy Policy</Link>, which explains how we handle your data.
        </p>
      }
      sections={sections}
    />
  );
}
