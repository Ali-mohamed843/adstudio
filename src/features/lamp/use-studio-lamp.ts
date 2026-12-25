import { useEffect, useState } from "react";
import { FIRST_LIGHT, PHONE_GONE_MS } from "@/config/lamp";
import type { LampEvent, Square } from "@/server/lamp/lamp";

/** What the studio hears about its lamp. The browser opens the stream again when it breaks. */
export function useStudioLamp(chatId: string) {
  const [light, setLight] = useState(FIRST_LIGHT);
  const [hasPhone, setHasPhone] = useState(false);
  /** Stays on when the phone goes away, so its last light isn't lost with it. */
  const [isLit, setIsLit] = useState(false);
  /** Undefined until the server has answered. Null when no phone could reach this computer. */
  const [square, setSquare] = useState<Square | null | undefined>();

  useEffect(() => {
    const stream = new EventSource(`/api/lamp?chat=${chatId}`);
    let gone: ReturnType<typeof setTimeout>;
    stream.onmessage = ({ data }) => {
      const event = JSON.parse(data) as LampEvent;
      if (event.type === "ready") return setSquare(event.square);
      setLight(event.light);
      setHasPhone(true);
      setIsLit(true);
      clearTimeout(gone);
      gone = setTimeout(() => setHasPhone(false), PHONE_GONE_MS);
    };
    return () => {
      clearTimeout(gone);
      stream.close();
    };
  }, [chatId]);

  return { light, setLight, isLit, setIsLit, hasPhone, square };
}
