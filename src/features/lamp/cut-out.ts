export type Pixels = { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number };

/** Colours this close to the background's belong to it. */
const NEAR = 30;
/** A background is plain when at least this share of the picture's border has its colour. */
const PLAIN = 0.85;

/**
 * The product alone, cropped to its edges, with everything around it transparent. It costs
 * nothing and works for a product on a plain background, as most product photos are. Any
 * other picture comes back whole and is lit as a print.
 */
export function cutOut(picture: Pixels): Pixels {
  const { width, height } = picture;
  const data = new Uint8ClampedArray(picture.data);
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);

  const middle = (channel: number) => border.map((at) => data[at * 4 + channel]).sort((a, b) => a - b)[border.length >> 1];
  const back = [middle(0), middle(1), middle(2)];
  const distance = (at: number, shade = 1) =>
    Math.hypot(data[at * 4] - back[0] * shade, data[at * 4 + 1] - back[1] * shade, data[at * 4 + 2] - back[2] * shade);
  const isBack = (at: number) => data[at * 4 + 3] < 8 || distance(at) < NEAR;
  if (border.filter(isBack).length < border.length * PLAIN) return picture;

  // From the border inwards, so the same colour inside the product stays.
  const gone = new Uint8Array(width * height);
  const clear = (from: number[], belongs: (at: number) => boolean) => {
    const queue = from.filter((at) => !gone[at] && belongs(at));
    for (const at of queue) gone[at] = 1;
    while (queue.length > 0) {
      const at = queue.pop()!;
      const x = at % width;
      for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (next < 0 || next >= gone.length || gone[next] || !belongs(next)) continue;
        gone[next] = 1;
        queue.push(next);
      }
    }
  };
  clear(border, isBack);
  let box = edges(gone, width, height);
  if (!box) return picture;

  // The shadow under the product is the background, only darker. It is looked for near the
  // floor alone: higher up, a grey outline may be all that holds a white cap on white paper.
  const floor = box.bottom - (box.bottom - box.top) * 0.15;
  const edge = Array.from(gone.keys()).filter((at) => gone[at] && at / width > floor);
  const isShadow = (at: number) => {
    const shade = (data[at * 4] + data[at * 4 + 1] + data[at * 4 + 2]) / (back[0] + back[1] + back[2]);
    return at / width > floor && shade > 0.35 && shade < 1 && distance(at, shade) < 14;
  };
  const neighbours = edge.flatMap((at) => [at - 1, at + 1, at - width, at + width]).filter((at) => at >= 0 && at < gone.length);
  clear(neighbours, isShadow);
  joinPieces(gone, width, height);
  box = edges(gone, width, height);
  if (!box) return picture;

  const size = { width: box.right - box.left + 1, height: box.bottom - box.top + 1 };
  if (size.width * size.height < width * height * 0.02) return picture;
  const product = new Uint8ClampedArray(size.width * size.height * 4);
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const from = (y + box.top) * width + x + box.left;
      if (gone[from]) continue;
      product.set(data.subarray(from * 4, from * 4 + 4), (y * size.width + x) * 4);
    }
  }
  return { ...size, data: product };
}

/**
 * A product can't float, so a gap right across it is a part with the paper's own colour, such
 * as a white label that reaches both sides. The gap is given back between the edges of the
 * parts above and below it.
 */
function joinPieces(gone: Uint8Array, width: number, height: number) {
  const rows = Array.from({ length: height }, (_, y) => {
    const row = gone.subarray(y * width, (y + 1) * width);
    return { y, left: row.indexOf(0), right: row.lastIndexOf(0) };
  });
  const across = (row: (typeof rows)[number]) => (row.left < 0 ? 0 : row.right - row.left + 1);
  const widest = (some: typeof rows) => Math.max(0, ...some.map(across));

  for (let y = 0; y < height; y++) {
    if (across(rows[y]) > 0) continue;
    const before = rows.slice(0, y);
    const after = rows.slice(y);
    // Print on the label is still there, but narrower than the product. It is skipped.
    const above = before.findLast((row) => across(row) >= widest(before) * 0.9 && across(row) > 0);
    const below = after.find((row) => across(row) >= widest(after) * 0.9 && across(row) > 0);
    if (!above || !below) continue;
    for (let fill = above.y + 1; fill < below.y; fill++) {
      const share = (fill - above.y) / (below.y - above.y);
      const left = Math.round(above.left + (below.left - above.left) * share);
      const right = Math.round(above.right + (below.right - above.right) * share);
      gone.fill(0, fill * width + left, fill * width + right + 1);
    }
    y = below.y;
  }
}

function edges(gone: Uint8Array, width: number, height: number) {
  let [left, right, top, bottom] = [width, -1, height, -1];
  for (let at = 0; at < gone.length; at++) {
    if (gone[at]) continue;
    const x = at % width;
    const y = (at - x) / width;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = y;
  }
  return right < 0 ? null : { left, right, top, bottom };
}
