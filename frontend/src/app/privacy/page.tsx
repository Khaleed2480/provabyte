import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { CONTACT, Points, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Provabyte stores about you, why, who can see it, and how to have it deleted.",
};

const SECTIONS: LegalSection[] = [
  {
    title: "What we collect",
    body: (
      <Points
        items={[
          <><b>Your account.</b> The name you choose, and whether you hire or freelance. If you use email or Google, also your email address.</>,
          <><b>Your wallet.</b> Its public address. For email and Google accounts we also hold the wallet key, encrypted.</>,
          <><b>What you post.</b> Your profile, services, jobs, applications, offers, reports, delivery notes and links.</>,
          <><b>Your chats.</b> We need them to show the conversation to both sides. They are not end to end encrypted.</>,
          <><b>Your activity.</b> Your Bytes history, and the transactions you make through the site.</>,
          <><b>Technical records.</b> Our server logs can include your internet address and the page you asked for. We use them to stop abuse and fix faults.</>,
        ]}
      />
    ),
  },
  {
    title: "Your fingerprint and face",
    body: (
      <p>
        We never receive them. Your own device checks your fingerprint, face or screen lock. It sends us only a public key and a
        signature, which cannot be turned back into your fingerprint or face. We also store a name for each device, such as
        iPhone, and whether its passkey is backed up.
      </p>
    ),
  },
  {
    title: "How we use Google sign in",
    body: (
      <>
        <p>
          Google tells us your name, your email address, and an account number that lets us recognise you next time. We use them
          only to create your account and sign you in. Google may also offer your profile picture, but we do not keep it.
        </p>
        <p>
          We never see your Google password, and we cannot read your Gmail, contacts, files or calendar. We do not sell this
          information, use it for advertising, or use it to train AI. You can remove our access at any time in your Google Account
          settings.
        </p>
      </>
    ),
  },
  {
    title: "Wallet and transaction data",
    body: (
      <>
        <p>
          We keep your wallet address and a record of the transactions you make here, so we can show your balance, agreements and
          history. Your profile, services and jobs can also be seen by anyone who visits the site.
        </p>
        <p>
          Stellar is a public ledger. Wallet addresses, amounts, deadlines and the result of each milestone can be seen by anyone,
          and nobody can delete them, including us. Your name, chats, milestone titles and files are not written there.
        </p>
      </>
    ),
  },
  {
    title: "Who we share it with",
    body: (
      <>
        <p>We do not sell your information, and there are no adverts or tracking tools on this site. We share it only with:</p>
        <Points
          items={[
            "The person you are working with, who sees your chats, offers and deliveries.",
            "The arbiter, who can read the chat and delivery when a dispute is opened.",
            "The companies that host our website, API and database, so the service can run.",
            "The Stellar network, for payments and escrow.",
            "The authorities, if the law requires it.",
          ]}
        />
      </>
    ),
  },
  {
    title: "Cookies",
    body: (
      <p>
        We use one cookie to keep you signed in, for up to seven days. Google sign in uses a second one for up to ten minutes. Your
        browser also remembers small settings for this site, such as which wallet you use. None of these follow you to other sites.
      </p>
    ),
  },
  {
    title: "How long we keep it, and how to delete it",
    body: (
      <>
        <p>
          We keep your information while your account is open. You can edit your profile and services, close your jobs, and remove a
          device at any time.
        </p>
        <p>
          You can also ask for a copy of your information, or ask us to correct or delete it. Finish or refund any open agreement
          first, and move your money out, because deleting an email or Google account also deletes its wallet key.
        </p>
      </>
    ),
  },
  {
    title: "How we protect it",
    body: (
      <p>
        Passwords are stored only as a scrambled hash. Wallet keys that we hold are encrypted. No system is perfect, and this is
        still a test version, so please do not put sensitive information in chats or job posts.
      </p>
    ),
  },
  {
    title: "Age, changes and contact",
    body: (
      <>
        <p>Provabyte is for people aged 18 and over. If we change this page in a way that matters, we will change the date above.</p>
        <p>
          Questions or requests? <a href={CONTACT} target="_blank" rel="noreferrer">Contact us on GitHub</a>. That page is public, so
          do not write private details there. We will arrange a private way to continue. See also our <Link href="/terms">Terms and Conditions</Link>.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" lede="What we store about you, why, who can see it, and how to have it deleted." sections={SECTIONS} />;
}
