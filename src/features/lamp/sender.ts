import type { Light } from "@/config/lamp";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends lights one at a time. While one is on its way only the newest is kept, so a slow
 * network makes the lamp skip places instead of falling further and further behind.
 */
export function createSender(post: (light: Light) => Promise<void>, gapMs = 33) {
  let next: Light | null = null;
  let isBusy = false;

  return async function send(light: Light): Promise<void> {
    next = light;
    if (isBusy) return;
    isBusy = true;
    while (next) {
      const current: Light = next;
      next = null;
      await post(current);
      await wait(gapMs);
    }
    isBusy = false;
  };
}
