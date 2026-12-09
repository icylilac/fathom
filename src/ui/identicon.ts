/**
 * A wallet's identicon: a 5×5 mirrored grid and a hue, both read from the address, so the same
 * wallet always gets the same picture and two wallets rarely look alike. Pure, so it's tested.
 */

export interface Identicon {
  /** 0–359, for the cells. */
  hue: number;
  /** Five rows of five; true cells are filled. Each row mirrors around the middle column. */
  cells: boolean[][];
}

/** FNV-1a over the address, then xorshift for more bits than one hash gives. */
function seed(address: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < address.length; i++) {
    h ^= address.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let x = h || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x;
  };
}

export function identicon(address: string): Identicon {
  const next = seed(address);
  const hue = next() % 360;
  const cells: boolean[][] = [];
  for (let r = 0; r < 5; r++) {
    const left = [next() % 2 === 0, next() % 2 === 0, next() % 2 === 0];
    cells.push([left[0]!, left[1]!, left[2]!, left[1]!, left[0]!]);
  }
  // An empty grid reads as a broken image: fill the centre if nothing landed.
  if (!cells.some((row) => row.some(Boolean))) cells[2]![2] = true;
  return { hue, cells };
}
