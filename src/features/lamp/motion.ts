/** How a phone is held, as the browser reports it, in degrees. */
export type Pose = { alpha: number; beta: number; gamma: number };

type Matrix = [number, number, number, number, number, number, number, number, number];

/** The phone's own axes in the room: right, up along the screen, and out of the screen. */
function toMatrix({ alpha, beta, gamma }: Pose): Matrix {
  const [a, b, c] = [alpha, beta, gamma].map((angle) => (angle * Math.PI) / 180);
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  return [
    ca * cc - sa * sb * sc, -sa * cb, ca * sc + sa * sb * cc,
    sa * cc + ca * sb * sc, ca * cb, sa * sc - ca * sb * cc,
    -cb * sc, sb, cb * cc,
  ];
}

/** How far the phone has to turn to take the lamp from the middle to one side. */
const RADIANS_PER_REACH = (45 * Math.PI) / 180;

/**
 * How far the hand has moved the lamp since `start`, in lamp units.
 *
 * The three angles jump when a phone is held upright, which is how people hold a lamp. So
 * they are never compared one by one: both poses become matrices, and the single turn that
 * leads from one to the other is read as seen by the person holding the phone.
 */
export function movedSince(start: Pose, now: Pose): { x: number; y: number } {
  const s = toMatrix(start);
  const n = toMatrix(now);
  // start⁻¹ · now. For a rotation the inverse is the transpose.
  const at = (row: number, column: number) => s[row] * n[column] + s[row + 3] * n[column + 3] + s[row + 6] * n[column + 6];
  const angle = Math.acos(Math.min(1, Math.max(-1, (at(0, 0) + at(1, 1) + at(2, 2) - 1) / 2)));
  const scale = angle < 1e-4 ? 0.5 : angle / (2 * Math.sin(angle) || 1);
  const pitch = (at(2, 1) - at(1, 2)) * scale;
  const turn = (at(0, 2) - at(2, 0)) * scale;
  const roll = (at(1, 0) - at(0, 1)) * scale;
  // Pointing to the left and tipping to the left both mean left.
  return { x: -(turn + roll) / RADIANS_PER_REACH, y: pitch / RADIANS_PER_REACH };
}
