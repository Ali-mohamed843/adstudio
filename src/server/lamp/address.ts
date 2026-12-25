import { createSocket } from "node:dgram";
import { connect } from "node:net";
import { PHONE_LINK_PORT } from "@/config/lamp";

/**
 * This computer's address on the Wi-Fi, or null without a network. A computer has several
 * (containers, virtual machines), so the system is asked which one it would use to go out.
 * Connecting a UDP socket only chooses a route. Nothing is sent.
 */
export function homeAddress(): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = createSocket("udp4");
    const finish = (address: string | null) => {
      socket.close();
      resolve(address);
    };
    socket.once("error", () => finish(null));
    socket.connect(53, "192.0.2.1", () => finish(socket.address().address));
  });
}

/** Whether scripts/phone-link.ts is running. */
export function phoneLinkIsUp(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ port: PHONE_LINK_PORT, host: "127.0.0.1", timeout: 500 });
    const finish = (isUp: boolean) => {
      socket.destroy();
      resolve(isUp);
    };
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });
}
