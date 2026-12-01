import Link from "next/link";
import { ChevronDown, MessageCircleQuestion } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { HOME_FAQ } from "@/constants/faq";

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-ivory py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr]">
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-peach-deep">Questions & answers</p>
          <SectionHeading
            title="A few things you may want to know."
            description="Clear answers about Climento, early registration and the features we're preparing."
          />
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-midnight/[0.08] bg-white p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ivory text-midnight"><MessageCircleQuestion className="h-5 w-5" aria-hidden="true" /></span>
            <p className="text-sm leading-6 text-slate-600">
              Already have an account? <Link href="/login" className="font-bold text-midnight underline decoration-peach-deep underline-offset-4 hover:text-peach-deep">Log in here</Link>.
            </p>
          </div>
        </div>
        <div className="space-y-3">
          {HOME_FAQ.map((entry, index) => (
            <details key={entry.question} className="group rounded-2xl border border-midnight/[0.08] bg-white px-5 py-1 shadow-[0_6px_24px_rgba(16,28,44,0.035)] open:border-peach-deep/30 sm:px-6">
              <summary className="flex min-h-[4.5rem] cursor-pointer list-none items-center justify-between gap-5 py-4 font-display text-base font-extrabold text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach-deep [&::-webkit-details-marker]:hidden sm:text-lg">
                <span className="flex items-start gap-4">
                  <span className="mt-0.5 text-xs font-bold tracking-[0.12em] text-peach-deep">0{index + 1}</span>
                  {entry.question}
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-peach-deep transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <p className="max-w-2xl pb-5 pl-8 text-sm leading-7 text-slate-600">{entry.answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
