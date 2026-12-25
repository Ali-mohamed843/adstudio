import { z } from "zod";
import { requireWorkspace } from "@/server/auth/session";
import { getSubject, openLamp, phoneSquare, watchLamp } from "@/server/lamp/lamp";

/** The studio screen listens here: first how to bring a phone in, then every move it makes. */
export async function GET(request: Request) {
  const ctx = await requireWorkspace();
  const chat = z.uuid().safeParse(new URL(request.url).searchParams.get("chat")).data;
  const subject = chat && (await getSubject(ctx, chat));
  if (!subject) return new Response(null, { status: 404 });

  const code = openLamp(ctx, chat, subject);
  return new Response(watchLamp(code, { type: "ready", square: await phoneSquare(code) }), {
    // no-transform keeps compression away, which would hold small messages back.
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
