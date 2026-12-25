import Link from "next/link";

export function Wordmark({ href }: { href: "/" | "/dashboard" }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-lg font-bold tracking-tight">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
        <rect width="28" height="28" rx="6" className="fill-ink" />
        <path d="M5 23V9c0 6 4 10 10 10h8v4z" className="fill-set-butter" />
        <circle cx="16.5" cy="13.5" r="4.5" className="fill-paper" />
      </svg>
      Ad Studio
    </Link>
  );
}
