import { lightSchema } from "@/config/lamp";
import { shineLamp } from "@/server/lamp/lamp";

/** The phone says where its light is, many times a second. The secret code is its permission. */
export async function POST(request: Request, { params }: RouteContext<"/lamp/[code]/light">) {
  const light = lightSchema.safeParse(await request.json().catch(() => null)).data;
  if (!light) return new Response(null, { status: 400 });
  const answer = shineLamp((await params).code, light);
  return answer ? Response.json(answer) : new Response(null, { status: 404 });
}
