import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * A small web server that stands in for an outside service. The real SDK talks to it over
 * the network, so these tests also cover how the app and the SDK behave together.
 */
export type Call = { method: string; path: string; body: string };
export type Answer = { status: number; headers?: Record<string, string>; json: unknown };

async function read(request: IncomingMessage) {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts).toString("latin1");
}

export async function startService(answer: (call: Call, count: number) => Answer) {
  const calls: Call[] = [];
  let respond = answer;
  const server = createServer(async (request, response) => {
    const call = { method: request.method ?? "", path: request.url ?? "", body: await read(request) };
    calls.push(call);
    const { status, headers, json } = respond(call, calls.length);
    response.writeHead(status, { "content-type": "application/json", ...headers });
    response.end(JSON.stringify(json));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    calls,
    /** Forgets earlier calls and answers differently from now on. */
    use(next: typeof answer) {
      calls.length = 0;
      respond = next;
    },
    stop: () => {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

/** One text field of a multipart form, which is how both SDKs send their input. */
export const field = (body: string, name: string) =>
  new RegExp(`name="${name}"\\r\\n(?:[^\\r\\n]+\\r\\n)*\\r\\n([^\\r]*)`).exec(body)?.[1];
