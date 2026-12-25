import Image from "next/image";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { PLANS } from "@/config/plans";
import { LightSwitch } from "@/features/landing/light-switch";
import { cn } from "@/lib/cn";

const side = "px-4.5 sm:px-[clamp(1.125rem,4vw,3.5rem)]";
const big = "min-h-15 px-8 text-lg";

const TALK = [
  { name: "Karim", text: "The sunrise one! Could it be later in the day?" },
  { name: "Omar", text: "Turn it to dusk and add a few shells", asks: true },
  { name: "Mona", text: "That’s the one." },
];
const SHAPES = [
  { name: "square", shape: "aspect-square flex-[1_1_13.75rem]" },
  { name: "portrait", shape: "aspect-4/5 flex-[0.8_1_11.25rem]" },
  { name: "landscape", shape: "aspect-video flex-[1.78_1_18.75rem]" },
];

export default function HomePage() {
  return (
    <>
      <header className={cn("absolute inset-x-0 top-0 z-10 flex items-center gap-3 py-5.5", side)}>
        <span className="flex-1 display text-[1.4375rem] text-lamp [text-shadow:0_1px_12px_rgb(46_8_20/0.6)] md:text-ink md:[text-shadow:none]">
          Ad Studio
        </span>
        <Link href="/sign-in" className={buttonStyles("secondary", "bg-cream hover:bg-sun")}>
          Sign in
        </Link>
      </header>
      <main>
        <LightSwitch>
          <h1 className="animate-rise display text-[clamp(2.625rem,6vw,5.5rem)]">
            <span className="block">Shoot ads</span> <span className="block">in a group chat</span>
          </h1>
          <p className="max-w-115 animate-rise text-xl [animation-delay:0.1s]">
            Drop in one product photo, add your team, and ask for the scene you want. Every photo stays in the chat.
          </p>
          <div className="flex animate-rise flex-wrap items-center gap-3.5 [animation-delay:0.2s]">
            <Link href="/sign-up" className={buttonStyles("primary", big)}>
              Start your first chat
            </Link>
            <span>{PLANS.free.monthlyCredits} free images every month</span>
          </div>
        </LightSwitch>

        <section className={cn("flex flex-wrap items-center gap-14 rounded-tr-sweep bg-ink py-[clamp(4rem,8vw,7rem)] text-lamp md:rounded-tr-wall", side)}>
          <ul className="flex min-w-0 flex-[1_1_26rem] flex-col gap-3.5">
            {TALK.map(({ name, text, asks }) => (
              <li key={name} className={cn("flex items-end gap-2.5", asks && "flex-row-reverse")}>
                <Avatar person={{ id: name.toLowerCase(), name }} className="size-10" />
                <p
                  className={cn(
                    "max-w-[78%] rounded-[1.375rem] px-4.75 py-3.25 text-lg text-night",
                    asks ? "rounded-tr-md bg-tang" : "rounded-tl-md bg-lamp",
                  )}
                >
                  {text}
                </p>
              </li>
            ))}
          </ul>
          <div className="min-w-0 flex-[1_1_26rem]">
            <div className="grid grid-cols-2 gap-3.5">
              <Image src="/studio/sunrise.webp" alt="The bottle at sunrise" width={560} height={560} className="aspect-square rounded-panel rounded-bl-sweep object-cover" />
              <Image src="/studio/dusk.webp" alt="The same bottle at dusk, with shells" width={560} height={560} className="aspect-square rounded-panel rounded-tr-sweep object-cover" />
            </div>
            <h2 className="mt-7 display text-[clamp(2rem,4vw,3.5rem)]">Everyone asks, everyone sees</h2>
            <p className="mt-3 max-w-115 text-lg">
              Add a designer, a client or the whole team. They see the same photos and can change any of them.
            </p>
          </div>
        </section>

        <section className={cn("py-[clamp(4rem,8vw,7rem)]", side)}>
          <h2 className="display text-[clamp(2.125rem,5vw,4.125rem)]">It fits every feed</h2>
          <p className="mt-3 mb-7.5 max-w-120 text-lg">
            Add a headline, then take the ad away as a square, a portrait and a landscape.
          </p>
          <ul className="flex flex-wrap items-end gap-4.5">
            {SHAPES.map(({ name, shape }) => (
              <li key={name} className={cn("@container-[size] relative overflow-hidden rounded-panel", shape)}>
                <Image src="/studio/pool-wide.webp" alt={`The ad as a ${name}`} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                <span aria-hidden className="absolute inset-x-0 bottom-0 bg-linear-to-t from-night/75 to-transparent pt-[16cqmin] pb-[4%] text-center display text-[10cqmin] text-lamp">
                  Stay golden
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className={cn("flex flex-wrap items-center gap-6 bg-tang py-16 text-night", side)}>
          <h2 className="flex-[1_1_26rem] display text-[clamp(2.125rem,5vw,4.125rem)]">Your product is one photo away</h2>
          <Link href="/sign-up" className={buttonStyles("dark", cn(big, "bg-night"))}>
            Start your first chat
          </Link>
        </section>
      </main>
      <footer className={cn("flex flex-wrap items-center gap-x-6 gap-y-2 py-4", side)}>
        <span className="flex-1">Ad Studio</span>
        <Link href="/privacy" className="inline-flex min-h-11 items-center link">
          Privacy
        </Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center link">
          Terms
        </Link>
      </footer>
    </>
  );
}
