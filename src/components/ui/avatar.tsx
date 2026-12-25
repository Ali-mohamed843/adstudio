import type { Person } from "@/lib/people";
import { cn } from "@/lib/cn";

const colours = ["bg-person-1", "bg-person-2", "bg-person-3", "bg-person-4", "bg-person-5"];

/** The same person has the same colour everywhere, for everyone. */
function colourOf(id: string) {
  let sum = 0;
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return colours[sum % colours.length];
}

export function Avatar({ person, className }: { person: Person; className?: string }) {
  return (
    <span
      aria-hidden
      title={person.name}
      className={cn(
        "inline-grid size-9 shrink-0 place-items-center rounded-full rounded-bl-md text-sm font-bold text-ink uppercase",
        colourOf(person.id),
        className,
      )}
    >
      {[...(person.badge ?? person.name)][0]}
    </span>
  );
}

const SHOWN = 4;

export function AvatarStack({ people, className }: { people: Person[]; className?: string }) {
  const more = people.length - SHOWN;
  return (
    <span className="inline-flex shrink-0">
      {people.slice(0, SHOWN).map((person) => (
        <Avatar key={person.id} person={person} className={cn("-ml-1.5 animate-pop border-2 border-cream first:ml-0", className)} />
      ))}
      {more > 0 && <span className="ml-1.5 self-center text-sm font-semibold">+{more}</span>}
    </span>
  );
}
