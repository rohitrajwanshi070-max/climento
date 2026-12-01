import { ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { HOME_FAQ } from "@/constants/faq";

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-ivory py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading
            title="Good to know before you get started"
            description="A few answers about the platform, early registration and what is coming next."
          />
          <p className="mt-6 text-sm leading-relaxed text-slate-600">
            Need to access your account? <a href="/login" className="font-semibold text-midnight underline underline-offset-4">Log in here</a>.
          </p>
        </div>
        <div className="divide-y divide-midnight/10 border-y border-midnight/10 lg:col-span-8">
          {HOME_FAQ.map((entry) => (
            <details key={entry.question} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-lg font-display text-lg font-bold text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach-deep [&::-webkit-details-marker]:hidden">
                {entry.question}
                <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-slate-700">{entry.answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
