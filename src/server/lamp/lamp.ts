import "server-only";
import { randomBytes } from "node:crypto";
import { encode } from "uqr";
import { LAMP_IS_OPEN, PHONE_LINK_PORT, type Light } from "@/config/lamp";
import type { WorkspaceContext } from "@/server/auth/session";
import { listPhotos } from "@/server/photos/photos";
import { getProject } from "@/server/projects/projects";
import { homeAddress, phoneLinkIsUp } from "./address";

/**
 * Owns the link between a phone and the studio screen it lights. A lamp belongs to one
 * person in one chat. The phone doesn't sign in: it holds the lamp's secret code, which can
 * move the light and show the product, and nothing else.
 *
 * Lamps are kept in memory. That is enough to try this on one computer, and it is the part
 * to replace with a shared channel before more than one server runs.
 */
const LASTS_MS = 2 * 60 * 60_000;
const HEARTBEAT_MS = 15_000;
const MAX_LAMPS = 200;

export type LampSubject = { name: string; picture: string };

/** A square code as one SVG path on a grid of `size` by `size`. */
export type Square = { path: string; size: number };

export type LampEvent = { type: "ready"; square: Square | null } | { type: "light"; light: Light };

type Lamp = {
  code: string;
  owner: string;
  subject: LampSubject;
  expiresAt: number;
  screens: Set<(event: LampEvent) => void>;
};

// Next.js can load this module more than once while developing. All copies share one list.
const store = globalThis as typeof globalThis & { adStudioLamps?: Map<string, Lamp> };
const lamps = (store.adStudioLamps ??= new Map());

/** The chat and the product that stands in the light, or null when there is none to show. */
export async function getSubject(ctx: WorkspaceContext, projectId: string): Promise<LampSubject | null> {
  if (!LAMP_IS_OPEN) return null;
  const [project, photos] = await Promise.all([getProject(ctx, projectId), listPhotos(ctx, projectId)]);
  return project && photos[0] ? { name: project.name, picture: photos[0].url } : null;
}

/** Opening the same chat again gives the same lamp, so a reload doesn't lose the phone. */
export function openLamp(ctx: WorkspaceContext, projectId: string, subject: LampSubject, now = Date.now()): string {
  const owner = `${ctx.workspaceId}/${ctx.userId}/${projectId}`;
  let known: Lamp | undefined;
  for (const lamp of lamps.values()) {
    if (lamp.expiresAt <= now) lamps.delete(lamp.code);
    else if (lamp.owner === owner) known = lamp;
  }
  if (known) {
    known.subject = subject;
    known.expiresAt = now + LASTS_MS;
    return known.code;
  }
  // The oldest goes first, so the list stays bounded whatever happens.
  if (lamps.size >= MAX_LAMPS) lamps.delete(lamps.keys().next().value!);
  const code = randomBytes(18).toString("base64url");
  lamps.set(code, { code, owner, subject, expiresAt: now + LASTS_MS, screens: new Set() });
  return code;
}

function findLamp(code: string, now = Date.now()): Lamp | null {
  const lamp = LAMP_IS_OPEN ? lamps.get(code) : undefined;
  return lamp && lamp.expiresAt > now ? lamp : null;
}

/** What the phone may see. Null when the code is wrong or its time is over. */
export function getLampSubject(code: string): LampSubject | null {
  return findLamp(code)?.subject ?? null;
}

/** Passes the phone's light on to every screen of its owner. False when the lamp has ended. */
export function shineLamp(code: string, light: Light): boolean {
  const lamp = findLamp(code);
  if (!lamp) return false;
  for (const show of lamp.screens) show({ type: "light", light });
  return true;
}

/** The code for the phone's camera, or null when no phone could reach this computer. */
export async function phoneSquare(code: string): Promise<Square | null> {
  const [address, isUp] = await Promise.all([homeAddress(), phoneLinkIsUp()]);
  if (!address || !isUp) return null;
  const { data, size } = encode(`https://${address}:${PHONE_LINK_PORT}/lamp/${code}`, { ecc: "M", border: 0 });
  const path = data.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
  return { path, size };
}

/** A live stream of what happens to a lamp, in the format browsers read with EventSource. */
export function watchLamp(code: string, first: LampEvent): ReadableStream<Uint8Array> {
  const text = new TextEncoder();
  let stop = () => {};
  return new ReadableStream({
    start(controller) {
      const show = (event: LampEvent) => controller.enqueue(text.encode(`data: ${JSON.stringify(event)}\n\n`));
      const heartbeat = setInterval(() => controller.enqueue(text.encode(": still here\n\n")), HEARTBEAT_MS);
      const screens = lamps.get(code)?.screens;
      screens?.add(show);
      stop = () => {
        clearInterval(heartbeat);
        screens?.delete(show);
      };
      show(first);
    },
    cancel: () => stop(),
  });
}
