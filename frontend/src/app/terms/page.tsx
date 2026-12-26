import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { CONTACT, Points, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "The rules for using Provabyte: accounts, agreements, disputes, Bytes and what is not allowed.",
};

const SECTIONS: LegalSection[] = [
  {
    title: "This is a test version",
    body: (
      <p>
        Provabyte runs on Stellar testnet. The USDC here is a test coin that we issue. It has no value and cannot be exchanged for
        real money. Do not send real funds to any address shown on this site, and do not rely on it for work that must be paid for.
      </p>
    ),
  },
  {
    title: "Your account and responsibilities",
    body: (
      <Points
        items={[
          "You must be 18 or older, and give a name that does not pretend to be someone else.",
          "Keep your devices safe. Anyone who can unlock a device on your account can approve payments from it.",
          "If you joined with a passkey, we cannot recover it for you. Turn on your device's passkey backup, or add a second device.",
          "If you joined with email or Google, we hold your wallet key, encrypted, and sign when you ask us to.",
        ]}
      />
    ),
  },
  {
    title: "Rules for clients and freelancers",
    body: (
      <>
        <p>
          An agreement is between the client and the freelancer. We provide the tools. We do not employ anyone, check the work, or
          promise that either side will do what they said.
        </p>
        <Points
          items={[
            <><b>Clients</b> describe the work honestly, fund an agreement only when they accept its terms, and review deliveries in time.</>,
            <><b>Freelancers</b> apply only for work they can do, deliver what was agreed before the deadline, and deliver their own work.</>,
          ]}
        />
        <p className="mt-3">
          You are responsible for checking who you work with, for your own taxes, and for having the right to deliver what you
          deliver. Agree in chat who owns the finished work.
        </p>
      </>
    ),
  },
  {
    title: "Milestone payments and escrow",
    body: (
      <>
        <p>
          The client locks the full amount before work starts. A contract on Stellar holds it and follows fixed rules. By sending or
          funding an offer, you accept them:
        </p>
        <Points
          items={[
            "When the client approves a delivery, the freelancer is paid.",
            "When the client does not answer before the review time ends, the freelancer can claim the payment. Check deliveries in time.",
            "When nothing is delivered by the deadline, the client can take a refund for that milestone.",
          ]}
        />
        <p className="mt-3">
          We cannot pause the contract, change it, or reverse a payment. <Link href="/escrow">Read every rule</Link>.
        </p>
      </>
    ),
  },
  {
    title: "Disputes",
    body: (
      <>
        <p>Either side can open a dispute while a delivery is being reviewed. That milestone is frozen, and the others carry on. It then ends in one of three ways:</p>
        <Points
          items={[
            "Both sides name the same split, and it closes at once.",
            "The arbiter named in the offer looks at the work and the messages, and decides the split. That decision is final in the contract.",
            "The arbiter does not answer within two days, and either side can split it evenly.",
          ]}
        />
        <p className="mt-3">Today the usual arbiter is our own team. Check the arbiter in the offer before you fund it.</p>
      </>
    ),
  },
  {
    title: "Bytes",
    body: (
      <p>
        Bytes are credits for posting jobs and applying to them. They are not money or a coin, and they cannot be sold, sent to
        another person or turned back into USDC. The <Link href="/bytes">Bytes page</Link> shows what each action costs and when
        Bytes come back.
      </p>
    ),
  },
  {
    title: "What is not allowed",
    body: (
      <>
        <Points
          items={[
            "Scams, fake jobs, and asking anyone to pay a fee to get work.",
            "Asking for a password, seed phrase or private key.",
            "Work that is illegal, that harms people, or that uses someone else's work without permission.",
            "Harassment, hate or threats.",
            "Many accounts made to collect free Bytes, or attempts to break the service for others.",
          ]}
        />
        <p className="mt-3">
          The page <Link href="/steal">Try to steal it</Link> is the exception: you are welcome to attack that contract.
        </p>
      </>
    ),
  },
  {
    title: "Suspending or closing an account",
    body: (
      <>
        <p>
          We can remove a post, or suspend or close an account, when someone breaks these rules or puts other people at risk. Unless
          it is urgent or the law stops us, we will say why, and you can ask us to look again.
        </p>
        <p>
          This never lets us take your money. Agreements that are already funded keep following the contract. You can stop using
          Provabyte at any time and ask us to delete your account.
        </p>
      </>
    ),
  },
  {
    title: "What we do not promise",
    body: (
      <p>
        The service is provided as it is. The contract and the site have not been checked by an outside security firm. The site can
        go offline, and test data and balances can be reset. As far as the law allows, we are not responsible for losses that come
        from using this test version. Nothing here removes rights that the law gives you.
      </p>
    ),
  },
  {
    title: "Changes and contact",
    body: (
      <p>
        We may update these terms, and the date above will change when we do. Before any version with real money, we will publish
        new terms and ask you to accept them. Questions? <a href={CONTACT} target="_blank" rel="noreferrer">Contact us on GitHub</a>. See also
        our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return <LegalPage title="Terms and Conditions" lede="The rules you accept when you use Provabyte, in plain words." sections={SECTIONS} />;
}
