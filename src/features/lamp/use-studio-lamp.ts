import { useEffect, useEffectEvent, useState } from "react";
import { FIRST_LIGHT, PHONE_GONE_MS, type Light } from "@/config/lamp";
import type { LampEvent, Shot, Square } from "@/server/lamp/lamp";

type Hears = {
  /** Shoot was pressed on the phone. */
  onPress: (id: string, light: Light) => void;
  onShot: (shot: Shot | null) => void;
};

/** What the studio hears about its lamp. The browser opens the stream again when it breaks. */
export function useStudioLamp(chatId: string, hears: Hears) {
  const [light, setLight] = useState(FIRST_LIGHT);
  const [hasPhone, setHasPhone] = useState(false);
  /** Stays on when the phone goes away, so its last light isn't lost with it. */
  const [isLit, setIsLit] = useState(false);
  /** Undefined until the server has answered. Null when no phone could reach this computer. */
  const [square, setSquare] = useState<Square | null | undefined>();
  const [shot, setShot] = useState<Shot | null>(null);

  const hear = useEffectEvent((event: LampEvent) => {
    if (event.type === "ready") {
      setSquare(event.square);
      setShot(event.shot);
    } else if (event.type === "press") {
      hears.onPress(event.id, event.light);
    } else if (event.type === "shot") {
      setShot(event.shot);
      hears.onShot(event.shot);
    } else {
      setLight(event.light);
      setHasPhone(true);
      setIsLit(true);
    }
  });

  useEffect(() => {
    const stream = new EventSource(`/api/lamp?chat=${chatId}`);
    let gone: ReturnType<typeof setTimeout>;
    stream.onmessage = ({ data }) => {
      const event = JSON.parse(data) as LampEvent;
      hear(event);
      if (event.type !== "light") return;
      clearTimeout(gone);
      gone = setTimeout(() => setHasPhone(false), PHONE_GONE_MS);
    };
    return () => {
      clearTimeout(gone);
      stream.close();
    };
  }, [chatId]);

  return { light, setLight, isLit, setIsLit, hasPhone, square, shot };
}
