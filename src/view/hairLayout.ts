import type { HairStyle } from '../data';

/**
 * A puff of hair (or a tie): where its middle is in its strand (m, x across, y up, z forward), its
 * radius, how it's stretched (x, y, z) and tipped (radians about z), whether it's a tie, and the
 * palette colour a tinted style gives it (`tint`; null for her own hair colour).
 */
export interface Puff {
  x: number;
  y: number;
  z: number;
  r: number;
  scale: [number, number, number];
  tilt: number;
  tie: boolean;
  tint: string | null;
}

/** A strand of hair (a pigtail, a column, a braid): where it hangs from, how it leans, its puffs. */
export interface Strand {
  from: [number, number, number];
  /** Leaning in toward her back (radians about x). */
  lean: number;
  puffs: Puff[];
}

/**
 * Where a hairstyle's puffs go, in her head's own space, with no three.js in it: the doll builds
 * its hair from this and the prize box draws its picture of the style from it, so the two always
 * match. Each strand swings from where it hangs.
 */
export function hairLayout(style: HairStyle): Strand[] {
  const strands = shaped(style);
  const { tint } = style;
  if (!tint) return strands;
  // Tinted: each puff takes the next colour along its strand, or its whole strand takes one.
  for (const [at, strand] of strands.entries()) {
    let along = 0;
    for (const puff of strand.puffs) {
      if (puff.tie) continue;
      puff.tint = tint.keys[(tint.by === 'puff' ? along : at) % tint.keys.length] ?? null;
      along++;
    }
  }
  return strands;
}

/** A style's strands in her hair colour, tint aside. */
function shaped(style: HairStyle): Strand[] {
  if (style.kind === 'pigtails') {
    // One each side, each a tie and a chain of puffs that starts out sideways and curls down.
    return [-1, 1].map((side) => {
      const puffs: Puff[] = [round(0, 0, style.tie, true)];
      let angle = style.out;
      let x = 0;
      let y = 0;
      for (const [index, r] of style.puffs.entries()) {
        const step = index === 0 ? style.tie + r * 0.6 : style.step;
        x += Math.sin(angle) * step * side;
        y -= Math.cos(angle) * step;
        puffs.push({ ...round(x, y, r), scale: [1, 1.1, 1] });
        angle = Math.max(0, angle - style.curl);
      }
      return { from: [side * style.at[0], style.at[1], style.at[2]], lean: 0, puffs };
    });
  }
  if (style.kind === 'ponytail') {
    // A tie high on the back of her head, then a chain of puffs springing back from it and
    // curling down (a pigtail's curl, going back instead of out to the side).
    const puffs: Puff[] = [round(0, 0, style.tie, true)];
    let angle = style.out;
    let y = 0;
    let z = 0;
    for (const [index, r] of style.puffs.entries()) {
      const step = index === 0 ? style.tie + r * 0.6 : style.step;
      z -= Math.sin(angle) * step;
      y -= Math.cos(angle) * step;
      puffs.push({ ...round(0, y, r), z, scale: [1, 1.05, 1.1] });
      angle = Math.max(0, angle - style.curl);
    }
    return [{ from: style.at, lean: 0, puffs }];
  }
  if (style.kind === 'braid') {
    // Puffs stepping down, each to one side and then the other and tipped the same way, wider
    // than tall, so they lock together like a braid's twists; then a tie and a tuft. Off her
    // middle it's a pair, the right one the left's mirror.
    const braid = (mirror: 1 | -1, from: [number, number, number]): Strand => {
      const puffs: Puff[] = style.puffs.map((r, index) => {
        const side = (index % 2 === 0 ? 1 : -1) * mirror;
        return {
          ...round(side * style.weave, -index * style.step, r),
          scale: [1.3, 0.85, 0.75],
          tilt: side * style.tilt,
        };
      });
      const last = style.puffs.at(-1) ?? style.tie;
      const tieY = -(style.puffs.length - 1) * style.step - last * 0.7 - style.tie * 0.5;
      puffs.push(round(0, tieY, style.tie, true));
      puffs.push({
        ...round(0, tieY - style.tie - style.tuft * 0.7, style.tuft),
        scale: [1, 1.3, 0.8],
      });
      return { from, lean: style.lean, puffs };
    };
    const [x, y, z] = style.at;
    return x === 0 ? [braid(1, style.at)] : [braid(1, [x, y, z]), braid(-1, [-x, y, z])];
  }
  // Long hair down her back: columns of puffs hanging from round the back of her head.
  return style.columns.map((angle) => ({
    from: [Math.sin(angle) * style.ring, style.top, -Math.cos(angle) * style.ring],
    lean: 0,
    puffs: style.puffs.map((r, index) => ({
      ...round(0, -index * style.step, r),
      scale: [1, 1.1, 0.8],
    })),
  }));
}

/** A round puff (or tie) here, untipped. */
function round(x: number, y: number, r: number, tie = false): Puff {
  return { x, y, z: 0, r, scale: [1, 1, 1], tilt: 0, tie, tint: null };
}
