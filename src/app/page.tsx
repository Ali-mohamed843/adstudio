import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { ProductSet } from "@/features/landing/product-set";

const steps = [
  { title: "Upload one photo", body: "A clear shot of your product is all the studio needs." },
  { title: "Describe the scene", body: "Say where the product should be. Get several versions to choose from." },
  { title: "Refine it in chat", body: "Ask for softer light or a new background. Earlier versions stay where they are." },
  { title: "Export every format", body: "Add a headline, then download square, 4:5 and 16:9." },
];

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <header className="flex items-center justify-between gap-4 py-3">
        <Wordmark href="/" />
        <Link href="/sign-in" className={buttonStyles("secondary")}>
          Sign in
        </Link>
      </header>
      <main>
        <section className="grid gap-10 py-8 lg:grid-cols-[5fr_8fr] lg:items-end lg:py-14">
          <div className="space-y-6">
            <h1 className="text-5xl leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl">
              <span className="block">Shoot your product once.</span> <span className="block">Put it anywhere.</span>
            </h1>
            <p className="max-w-md text-lg text-ink-soft">
              Ad Studio turns a single product photo into finished ads. Describe the scene, choose a version, and keep
              refining until it’s right.
            </p>
            <Link href="/sign-up" className={buttonStyles("primary", "px-6 text-base")}>
              Create your workspace
            </Link>
          </div>
          <ProductSet />
        </section>
        <section aria-labelledby="how-title" className="border-t border-edge py-14">
          <h2 id="how-title" className="text-3xl font-bold tracking-tight">
            From photo to finished ad
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span aria-hidden className="text-2xl font-extrabold text-cobalt">
                  {index + 1}
                </span>
                <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
                <p className="mt-1 text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="flex gap-6 border-t border-edge py-6 text-sm text-ink-soft">
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>
      </footer>
    </div>
  );
}
