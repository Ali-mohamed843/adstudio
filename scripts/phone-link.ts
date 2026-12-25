import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { request, type IncomingHttpHeaders, type IncomingMessage } from "node:http";
import { createServer } from "node:https";
import path from "node:path";
import { generate } from "selfsigned";
import { PHONE_LINK_PORT } from "@/config/lamp";
import { homeAddress } from "@/server/lamp/address";

/**
 * Lets a phone on the same Wi-Fi open Phone Lamp on this computer while `npm run dev` runs.
 * Phones share how they move only with a secure page, so this serves one, with a certificate
 * made here. The phone warns about it once. Only the lamp's own pages pass through.
 */
const APP = { host: "127.0.0.1", port: Number(process.env.PORT ?? 3000) };
const KEEP_MS = 20 * 24 * 60 * 60_000;

async function certificate(address: string) {
  const folder = path.join("node_modules", ".cache", "phone-link");
  const file = path.join(folder, `${address}.json`);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < KEEP_MS) {
    return JSON.parse(readFileSync(file, "utf8")) as { key: string; cert: string };
  }
  const made = await generate([{ name: "commonName", value: "Ad Studio on this Wi-Fi" }], {
    keySize: 2048,
    extensions: [{ name: "subjectAltName", altNames: [{ type: 7, ip: address }] }],
  });
  const pair = { key: made.private, cert: made.cert };
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, JSON.stringify(pair), { mode: 0o600 });
  return pair;
}

/**
 * The path when a phone may ask for it, otherwise null. Everyone on the Wi-Fi can knock here,
 * so this lists what is open: the lamp's page and light, and the files that page loads.
 */
function allowed({ method, url }: IncomingMessage, isSocket = false): string | null {
  // Resolved first, so "/lamp/../chats" is judged by where it really leads.
  const target = URL.parse(url ?? "/", "http://localhost");
  if (!target) return null;
  const { pathname, search } = target;
  const isOpen = isSocket
    ? pathname === "/_next/hmr"
    : method === "POST" || method === "DELETE"
      ? /^\/lamp\/[\w-]+\/(light|shot)$/.test(pathname)
      : method === "GET" && /^\/(lamp\/[\w-]+$|_next\/static\/)/.test(pathname);
  return isOpen ? pathname + search : null;
}

/** The app answers only its own address, so requests arrive as if made on this computer. */
function asLocal(headers: IncomingHttpHeaders): IncomingHttpHeaders {
  const host = `localhost:${APP.port}`;
  const local = { ...headers, host };
  delete local.referer;
  if (local.origin) local.origin = `http://${host}`;
  return local;
}

async function main() {
  const address = await homeAddress();
  if (!address) throw new Error("This computer isn’t on a network.");

  const server = createServer(await certificate(address), (incoming, outgoing) => {
    const target = allowed(incoming);
    if (!target) return void outgoing.writeHead(404).end();
    const forward = request({ ...APP, method: incoming.method, path: target, headers: asLocal(incoming.headers) }, (answer) => {
      outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.on("error", () => outgoing.destroy());
      answer.pipe(outgoing);
    });
    forward.on("error", () => (outgoing.headersSent ? outgoing.destroy() : outgoing.writeHead(502).end("Start the app first: npm run dev")));
    outgoing.on("close", () => forward.destroy()); // The phone went away.
    incoming.pipe(forward);
  });

  // The development server talks to its pages over a web socket.
  server.on("upgrade", (incoming, socket, head) => {
    socket.on("error", () => socket.destroy());
    const target = allowed(incoming, true);
    if (!target) return void socket.destroy();
    const forward = request({ ...APP, path: target, headers: asLocal(incoming.headers) });
    forward.on("error", () => socket.destroy());
    forward.on("response", () => socket.destroy()); // The app refused the web socket.
    forward.on("upgrade", (answer, upstream, first) => {
      const lines = Object.entries(answer.headers).map(([name, value]) => `${name}: ${value}`);
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join("\r\n")}\r\n\r\n`);
      if (first.length > 0) socket.write(first);
      upstream.on("error", () => socket.destroy());
      upstream.pipe(socket).pipe(upstream);
    });
    forward.end(head);
  });

  server.listen(PHONE_LINK_PORT, "0.0.0.0", () => {
    console.log(`Phones on this Wi-Fi can reach the lamp at https://${address}:${PHONE_LINK_PORT}`);
    console.log("Open a chat, choose Phone lamp, and scan the square. Press Ctrl+C to stop.");
  });
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
