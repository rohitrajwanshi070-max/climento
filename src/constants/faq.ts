export interface FaqEntry {
  question: string;
  answer: string;
}

/** Public launch FAQs. Keep these aligned with features that are actually available. */
export const HOME_FAQ: readonly FaqEntry[] = [
  {
    question: "Can I book a photographer or videographer right now?",
    answer:
      "Climento is currently preparing its professional directory and booking experience. You can explore the service catalogue and create an account; booking requests will open as the marketplace launches.",
  },
  {
    question: "Is online payment available?",
    answer:
      "Online checkout is not open yet. When booking and payments launch, the available payment methods and payment terms will be shown clearly before you confirm a booking.",
  },
  {
    question: "Where will Climento be available?",
    answer:
      "Climento is being built for customers and creative professionals across India. Actual service availability will depend on professionals joining and being approved in each location.",
  },
  {
    question: "How are professionals verified?",
    answer:
      "Professional verification is part of the marketplace rollout. A verified label will only be shown on profiles that have completed the platform's review process.",
  },
  {
    question: "Can independent creators and small studios join?",
    answer:
      "Yes. Independent photographers, videographers, editors, studios, equipment providers and larger creative agencies are all part of the audience Climento is being built for.",
  },
  {
    question: "How do I register as a creative professional?",
    answer:
      "Choose “Register as a professional” and complete the registration form. Agencies and studios can use the separate agency registration option.",
  },
  {
    question: "Can I cancel a booking or request a refund?",
    answer:
      "Bookings and payments are not open yet, so cancellation and refund requests are not currently being processed. The applicable policies will be displayed before booking becomes available.",
  },
];
