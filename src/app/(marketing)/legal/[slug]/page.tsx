import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";

const POLICIES = {
  terms: {
    title: "Terms of Service",
    intro: "Draft marketplace terms. These terms should be reviewed by qualified Indian legal counsel and completed with Climento's registered business identity and grievance contact before launch.",
    sections: [
      ["About Climento", "Climento provides an online marketplace where customers discover creative professionals, studios and agencies and submit booking requests. Unless a separate written agreement says otherwise, Climento operates the marketplace and is not the photographer, videographer, editor, event organiser or service provider."],
      ["Accounts and accurate information", "Users must provide accurate information, protect their credentials and promptly report unauthorised account use. Climento may restrict accounts involved in fraud, impersonation, harassment, misleading listings or misuse of the platform."],
      ["Provider listings", "Providers are responsible for accurate profiles, portfolios, prices, package inclusions, availability, service areas, permissions and required licences. Customers should review the provider, deliverables, event details and final booking summary before confirming."],
      ["Booking requests", "A booking request is not accepted until the provider or authorised agency representative accepts it through Climento. The booking summary and recorded platform messages form the platform record of the agreed scope."],
      ["Payments and fees", "Where online payments are enabled, payments must use the checkout flow shown on Climento. Amounts, deposits, balances, platform commission and refund eligibility are recorded against the booking. A ledger payable is not proof that money has been transferred to a provider. Payouts are subject to separate verification and payout terms."],
      ["Content and intellectual property", "Users retain rights they own in uploaded content and grant Climento a limited licence to host, process and display it as needed to operate the marketplace. Do not upload content you do not have permission to use or content that infringes another person's rights."],
      ["Reviews, disputes and enforcement", "Reviews must reflect genuine booking experiences. Climento may moderate content, investigate reported misuse, restrict accounts or suspend listings. Support and dispute workflows do not guarantee a particular outcome or replace remedies available under applicable law."],
      ["Availability and changes", "Climento works to keep the service available and secure but does not promise uninterrupted service. We may update these terms as the marketplace evolves. Revised terms will be published on this page."],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "Draft privacy notice. Before launch, add the data controller's legal identity, privacy/grievance contact, vendor list, retention schedule and legally required notices.",
    sections: [
      ["Information collected", "We collect information users provide, including name, email, phone number, profile details, service listings, booking details, messages, reviews and support requests. We also process technical and security information such as session identifiers, browser details, network information and activity logs."],
      ["How information is used", "Information is used to create and secure accounts, publish provider listings, search and match services, manage bookings, process payment events, calculate platform fees, provide support, handle disputes, prevent fraud and maintain audit records."],
      ["Information sharing", "When a customer requests a booking, relevant booking and contact details are shared with the selected provider or agency. We may share necessary information with hosting, storage, email, payment and security vendors under appropriate safeguards, or where required by law. We do not sell personal information."],
      ["Payments and sensitive information", "Payment processing is performed by the configured payment gateway. Do not send passwords, card PINs, CVVs, OTPs, Aadhaar numbers or full bank credentials through booking messages or support tickets. Climento should collect only information necessary for the feature being used."],
      ["Retention and security", "We retain information as needed to provide the service, meet legal/accounting obligations, resolve disputes and protect the platform. We use access controls, password hashing, session security and audit records, but no online system can be guaranteed completely secure."],
      ["Your choices", "Users may update eligible profile information through their account and contact support to request access, correction, deletion or other action available under applicable law. Some booking, payment, fraud-prevention and legal records may need to be retained after account closure."],
      ["Cookies and contact", "Essential cookies or similar technologies support authentication, session security and core functionality. Use the Climento Support Center for privacy requests. Before launch, publish the legal entity name, privacy/grievance officer, postal address, email and applicable response timelines."],
    ],
  },
  cancellation: {
    title: "Cancellation and Refund Policy",
    intro: "Draft booking policy. Exact cancellation windows, refund percentages and payment timelines must be configured and legally reviewed before paid bookings are enabled.",
    sections: [
      ["Before acceptance", "A booking request may be withdrawn while pending, subject to the options shown in the account. A request is not a confirmed service booking."],
      ["After acceptance", "Cancellation may depend on booking status, event date, provider terms disclosed before confirmation, work already performed and payment status. Use the cancellation option on the booking page or contact support if it is unavailable."],
      ["Deposits, balances and refunds", "The booking page and checkout must show the deposit, remaining balance and applicable cancellation/refund terms before payment. A cancellation request does not automatically guarantee a refund. Eligible refunds are reviewed against the booking and payment record and processed through the original payment route where supported."],
      ["Rescheduling", "Eligible future unpaid bookings may support a platform reschedule request. The original time remains reserved until the provider approves the new time. Bookings with payments in progress or already recorded may require support review."],
      ["Disputes", "If a service was not delivered, deliverables are missing or the work materially differs from the agreed scope, raise a dispute from the booking page promptly and provide a clear description. Keep communications and evidence within the platform where possible."],
      ["Provider cancellation", "If a provider cannot fulfil an accepted booking, they should notify the customer and Climento promptly. Any replacement provider, revised scope, refund or credit must be agreed and recorded; customers must not be moved to another provider without consent."],
      ["Platform payments", "Do not pay privately for a booking recorded as platform-paid or ask another party to bypass platform payment and dispute controls. Report such requests to Climento Support."],
    ],
  },
  grievance: {
    title: "Grievance Redressal",
    intro: "Draft grievance procedure for Climento. The registered legal entity, grievance officer name, postal address, dedicated email and applicable statutory response timelines must be completed and reviewed before public launch.",
    sections: [
      ["What this channel handles", "Customers and creative professionals may use this channel for account access, booking conduct, payment records, refund handling, privacy requests, content complaints, impersonation, fraud reports and other marketplace concerns."],
      ["How to submit a grievance", "Submit a support request from your Climento account and select the closest issue category. Include your booking reference where relevant, a clear description, dates and the outcome you are requesting. Do not include passwords, OTPs, full card details, Aadhaar numbers or full bank account credentials."],
      ["Acknowledgement and review", "Climento should acknowledge each grievance, assign a reference, preserve relevant platform records and route it to an authorised support or compliance reviewer. The reviewer should assess the booking, payment, messages and available evidence before recording an outcome."],
      ["Escalation", "If the first response does not resolve the issue, reply to the ticket requesting escalation. A senior reviewer should re-examine the record and provide a reasoned response. Disputes involving potential refunds or payouts must remain on hold where the applicable financial safeguards require it."],
      ["Privacy and evidence", "Information submitted for a grievance is used to investigate and respond to the issue, protect users and meet legal obligations. Access should be limited to authorised personnel and relevant service providers. Evidence should be retained only for the period required for the investigation, legal obligations and legitimate platform protection."],
      ["Grievance officer details", "Before launch, publish the appointed grievance officer's full name, designation, registered postal address, dedicated email address and any legally required contact or escalation details. Do not launch this page with placeholder or missing contact information."],
    ],
  },
} as const;

type PolicySlug = keyof typeof POLICIES;

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const policy = POLICIES[slug as PolicySlug];
  return { title: policy?.title ?? "Legal information", robots: { index: false, follow: true } };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(slug in POLICIES)) notFound();
  const policy = POLICIES[slug as PolicySlug];
  return (
    <div className="min-h-screen bg-ivory py-14 sm:py-20">
      <Container className="max-w-4xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">CLIMENTO · POLICY</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold text-midnight sm:text-5xl">{policy.title}</h1>
        <p className="mt-4 text-sm text-slate-500">Draft policy · Last updated 3 December 2026</p>
        <p className="mt-8 rounded-2xl border border-peach/40 bg-white p-5 text-sm leading-7 text-slate-700">{policy.intro}</p>
        <div className="mt-10 space-y-8">
          {policy.sections.map(([heading, body]) => (
            <section key={heading}>
              <h2 className="font-display text-xl font-bold text-midnight">{heading}</h2>
              <p className="mt-3 leading-8 text-slate-700">{body}</p>
            </section>
          ))}
        </div>
        <nav aria-label="Other policies" className="mt-12 flex flex-wrap gap-4 border-t border-midnight/10 pt-6 text-sm font-semibold text-midnight">
          <Link href="/legal/terms" className="underline underline-offset-4">Terms</Link>
          <Link href="/legal/privacy" className="underline underline-offset-4">Privacy</Link>
          <Link href="/legal/cancellation" className="underline underline-offset-4">Cancellation and refunds</Link>
          <Link href="/legal/grievance" className="underline underline-offset-4">Grievance redressal</Link>
        </nav>
      </Container>
    </div>
  );
}
