import { z } from "zod";
import { lightSchema } from "@/config/lamp";
import { clearShot, pressShutter } from "@/server/lamp/lamp";

const pressSchema = z.object({ id: z.uuid(), light: lightSchema });
const STATUS = { heard: 204, nobody: 409, ended: 404 };

/** Shoot was pressed on the phone. The big screen hears it and does the rest. */
export async function POST(request: Request, { params }: RouteContext<"/lamp/[code]/shot">) {
  const press = pressSchema.safeParse(await request.json().catch(() => null)).data;
  if (!press) return new Response(null, { status: 400 });
  return new Response(null, { status: STATUS[pressShutter((await params).code, press)] });
}

/** The phone has seen the photo and wants to move the light again. */
export async function DELETE(_request: Request, { params }: RouteContext<"/lamp/[code]/shot">) {
  clearShot({ code: (await params).code });
  return new Response(null, { status: 204 });
}
