/** What the screens know about a person. */
export type Person = {
  id: string;
  name: string;
  /** The name their badge is made from, when `name` is "You". The badge is the same for everyone. */
  badge?: string;
};
export type People = Record<string, Person>;

/** Looks people up by id. The person looking is called "You". */
export function toPeople(ids: string[], nameOf: (id: string) => string, me: string): People {
  return Object.fromEntries(ids.map((id) => [id, id === me ? { id, name: "You", badge: nameOf(id) } : { id, name: nameOf(id) }]));
}
