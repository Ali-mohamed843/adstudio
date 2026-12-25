import { useState, type MouseEvent, type PointerEvent } from "react";

const PIXELS_PER_PLACE = 280;
/** Less than this is a press with a shaky hand, not a drag. */
const DRAG_STARTS_AT = 6;
/** How far the table has to be pushed, in places, before it goes on to the next one. */
const PUSH = 0.15;

type Drag = { x: number; from: number; moved: boolean };

/**
 * Where the table stands. `turn` counts places and is never brought back into range, so the
 * table always turns on in the same direction instead of rewinding from the last to the first.
 */
export function useTurntable(ids: string[], start: number) {
  const count = ids.length;
  const [turn, setTurn] = useState(start);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [known, setKnown] = useState(ids);

  const wrap = (place: number) => ((Math.round(place) % count) + count) % count;

  // A new message moves its chat to the start of the list. Whatever is in front stays in front.
  if (known.join() !== ids.join()) {
    const inFront = known[((Math.round(turn) % known.length) + known.length) % known.length];
    const place = ids.indexOf(inFront);
    setKnown(ids);
    setTurn(place === -1 ? Math.min(start, count - 1) : place);
  }

  const front = wrap(turn);

  /** Brings a stand to the front, the short way round. */
  function bring(index: number) {
    const here = Math.round(turn);
    const ahead = wrap(index - here);
    setTurn(here + (ahead > count / 2 ? ahead - count : ahead));
  }

  function letGo() {
    if (drag?.moved) {
      const pushed = turn - drag.from;
      setTurn(
        Math.abs(pushed) < PUSH ? Math.round(drag.from) : pushed > 0 ? Math.ceil(turn - PUSH) : Math.floor(turn + PUSH),
      );
    }
    setDrag(null);
  }

  return {
    turn,
    front,
    isLive: drag?.moved ?? false,
    bring,
    step: (by: 1 | -1) => setTurn(Math.round(turn) + by),
    hold: {
      onPointerDown(event: PointerEvent) {
        if (event.button === 0 && count > 1) setDrag({ x: event.clientX, from: turn, moved: false });
      },
      onPointerMove(event: PointerEvent) {
        if (!drag) return;
        const moved = event.clientX - drag.x;
        if (!drag.moved) {
          if (Math.abs(moved) < DRAG_STARTS_AT) return;
          // From here on the click belongs to the table, so letting go over a photo opens nothing.
          event.currentTarget.setPointerCapture(event.pointerId);
          setDrag({ ...drag, moved: true });
        }
        setTurn(drag.from - moved / PIXELS_PER_PLACE);
      },
      onPointerUp: letGo,
      onPointerCancel: letGo,
      onPointerLeave: letGo,
      onDragStart: (event: MouseEvent) => event.preventDefault(),
    },
  };
}
