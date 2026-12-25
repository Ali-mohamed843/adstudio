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

/** The photo a lamp is making or has just made. The phone and the big screen show the same one. */
export type Shot = {
  /** The id of the press that asked for it, which is also the request id of its job. */
  id: string;
  scene: string;
  light: Light;
} & ({ status: "shooting" } | { status: "ready"; url: string } | { status: "failed"; message: string });

export type LampEvent =
  | { type: "ready"; square: Square | null; shot: Shot | null }
  | { type: "light"; light: Light }
  /** Someone pressed Shoot on the phone. */
  | { type: "press"; id: string; light: Light }
  | { type: "shot"; shot: Shot | null };

type Lamp = {
  code: string;
  owner: string;
  subject: LampSubject;
  shot: Shot | null;
  expiresAt: number;
  screens: Set<(event: LampEvent) => void>;
};

// Next.js can load this module more than once while developing. All copies share one list.
const store = globalThis as typeof globalThis & { adStudioLamps?: Map<string, Lamp> };
const lamps = (store.adStudioLamps ??= new Map());

/** The chat and the product that stands in the light, or null when there is none to show. */
export async function getSubject(
  ctx: WorkspaceContext,
  projectId: string,
): Promise<(LampSubject & { photoId: string }) | null> {
  if (!LAMP_IS_OPEN) return null;
  const [project, photos] = await Promise.all([getProject(ctx, projectId), listPhotos(ctx, projectId)]);
  return project && photos[0] ? { name: project.name, picture: photos[0].url, photoId: photos[0].id } : null;
}

const ownerOf = (ctx: WorkspaceContext, projectId: string) => `${ctx.workspaceId}/${ctx.userId}/${projectId}`;

function findOwn(ctx: WorkspaceContext, projectId: string): Lamp | undefined {
  const owner = ownerOf(ctx, projectId);
  return Array.from(lamps.values()).find((lamp) => lamp.owner === owner);
}

function tell(lamp: Lamp, event: LampEvent) {
  for (const show of lamp.screens) show(event);
}

/** Opening the same chat again gives the same lamp, so a reload doesn't lose the phone. */
export function openLamp(ctx: WorkspaceContext, projectId: string, subject: LampSubject, now = Date.now()): string {
  for (const lamp of lamps.values()) if (lamp.expiresAt <= now) lamps.delete(lamp.code);
  const known = findOwn(ctx, projectId);
  if (known) {
    known.subject = { name: subject.name, picture: subject.picture };
    known.expiresAt = now + LASTS_MS;
    return known.code;
  }
  // The oldest goes first, so the list stays bounded whatever happens.
  if (lamps.size >= MAX_LAMPS) lamps.delete(lamps.keys().next().value!);
  const code = randomBytes(18).toString("base64url");
  const { name, picture } = subject;
  lamps.set(code, {
    code,
    owner: ownerOf(ctx, projectId),
    subject: { name, picture },
    shot: null,
    expiresAt: now + LASTS_MS,
    screens: new Set(),
  });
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

/**
 * Passes the phone's light on to every screen of its owner, and answers with the photo they
 * are showing. Null when the lamp has ended.
 */
export function shineLamp(code: string, light: Light): { shot: Shot | null } | null {
  const lamp = findLamp(code);
  if (!lamp) return null;
  tell(lamp, { type: "light", light });
  return { shot: lamp.shot };
}

/**
 * Someone pressed Shoot on the phone. The phone isn't signed in, so it can't spend anything:
 * the big screen hears the press and asks for the photo as its own signed-in person.
 */
export function pressShutter(code: string, press: { id: string; light: Light }): "heard" | "nobody" | "ended" {
  const lamp = findLamp(code);
  if (!lamp) return "ended";
  if (lamp.screens.size === 0) return "nobody";
  tell(lamp, { type: "press", ...press });
  return "heard";
}

/**
 * Claims the lamp for one photo, without waiting for anything, so that of two presses at
 * once only one is paid for. A press that several screens heard is a "repeat" for all but one.
 */
export function beginShot(
  ctx: WorkspaceContext,
  projectId: string,
  shot: { id: string; scene: string; light: Light },
): "begun" | "repeat" | "busy" | "ended" {
  const lamp = findOwn(ctx, projectId);
  if (!lamp) return "ended";
  if (lamp.shot?.id === shot.id) return "repeat";
  if (lamp.shot?.status === "shooting") return "busy";
  setShot(lamp, { ...shot, status: "shooting" });
  return "begun";
}

/** The photo came out, or didn't. Null when it never started. */
export function finishShot(
  ctx: WorkspaceContext,
  projectId: string,
  id: string,
  result: { status: "ready"; url: string } | { status: "failed"; message: string } | null,
): void {
  const lamp = findOwn(ctx, projectId);
  if (lamp?.shot?.id !== id) return;
  const { scene, light } = lamp.shot;
  setShot(lamp, result && { id, scene, light, ...result });
}

/** Back to moving the light, on the phone and the big screen together. */
export function clearShot(from: { code: string } | { ctx: WorkspaceContext; projectId: string }): void {
  const lamp = "code" in from ? findLamp(from.code) : findOwn(from.ctx, from.projectId);
  if (lamp?.shot && lamp.shot.status !== "shooting") setShot(lamp, null);
}

function setShot(lamp: Lamp, shot: Shot | null) {
  lamp.shot = shot;
  tell(lamp, { type: "shot", shot });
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
export function watchLamp(code: string, square: Square | null): ReadableStream<Uint8Array> {
  const text = new TextEncoder();
  let stop = () => {};
  return new ReadableStream({
    start(controller) {
      const show = (event: LampEvent) => controller.enqueue(text.encode(`data: ${JSON.stringify(event)}\n\n`));
      const heartbeat = setInterval(() => controller.enqueue(text.encode(": still here\n\n")), HEARTBEAT_MS);
      const lamp = lamps.get(code);
      lamp?.screens.add(show);
      stop = () => {
        clearInterval(heartbeat);
        lamp?.screens.delete(show);
      };
      show({ type: "ready", square, shot: lamp?.shot ?? null });
    },
    cancel: () => stop(),
  });
}
