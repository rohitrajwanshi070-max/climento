export interface FaqEntry {
  question: string;
  answer: string;
}

/** Launch copy. Moves to the FaqItem table (editable by admins) with the CMS in a later phase. */
export const HOME_FAQ: readonly FaqEntry[] = [
  {
    question: "How do I book a professional?",
    answer:
      "Search by category and location, compare packages, then send a booking request with your date and event details. Once the professional accepts, you pay the deposit to confirm.",
  },
  {
    question: "When do I pay?",
    answer:
      "Nothing is charged when you send a request. After the professional accepts, you pay a deposit to confirm the booking. The remaining balance follows the terms shown on your booking.",
  },
  {
    question: "Which payment methods can I use?",
    answer: "UPI, cards, net banking and supported wallets, processed by our payment gateway partners.",
  },
  {
    question: "Can I cancel or reschedule?",
    answer:
      "Yes. Request a cancellation or a new date from your booking page. Refunds follow the cancellation policy shown before you book.",
  },
  {
    question: "How are professionals verified?",
    answer:
      "Professionals submit their details and work for review by our team. A verified badge appears on their profile once approved, and you can filter search results to verified professionals only.",
  },
  {
    question: "Where does CLIMENTO operate?",
    answer:
      "We are launching in Bihar and Jharkhand. The platform is built to list professionals in every Indian state and district.",
  },
  {
    question: "How do I join as a professional?",
    answer:
      "Create a professional profile, add your portfolio, packages and availability, then submit it for verification. Agencies and studios can register a team account and invite members.",
  },
];
