import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-ivory px-6 text-center">
      <div>
        <h1 className="font-display text-4xl font-extrabold text-midnight">We could not find that page</h1>
        <p className="mt-4 text-slate-600">The link may be old, or the page may have moved.</p>
        <ButtonLink href="/" variant="dark" size="lg" className="mt-8">
          Back to the homepage
        </ButtonLink>
      </div>
    </main>
  );
}
