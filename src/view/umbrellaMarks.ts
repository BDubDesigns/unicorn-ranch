import { markDetail, markOutline, type Outline } from './markShape';

/**
 * The drawings only umbrellas wear (data/umbrella.ts `marks`): a pumpkin, a leaf, a shamrock and an
 * egg, as flat outlines like the marks' (no three.js, so the page's pictures draw the same ones as
 * the 3D umbrella). Each is a list of closed polygons (points x, y, up positive) inside a square
 * `size` wide centred on the origin: `base` in the mark's colour and `accent` over it in the
 * accent's (a pumpkin's stem, a leaf's rib, a clover's creases, an egg's band). The marks the
 * unicorns and her shirts wear (a heart, a star, a unicorn…) are an umbrella's too, with the accent they draw (a unicorn's eyes), if any.
 */
export interface UmbrellaMark {
  base: Outline;
  accent: Outline;
}

type Point = [number, number];

/** The mark's drawing, `size` across. Throws for a shape with no drawing (the data's checked). */
export function umbrellaMark(shape: string, size: number): UmbrellaMark {
  const s = size / 2;
  if (shape === 'pumpkin') return pumpkin(s);
  if (shape === 'leaf') return leaf(s);
  if (shape === 'clover') return clover(s);
  if (shape === 'egg') return egg(s);
  return { base: markOutline(shape, size), accent: markDetail(shape, size) };
}

/** A polygon round an ellipse (`n` points), its middle at (cx, cy). */
function ellipse(cx: number, cy: number, rx: number, ry: number, n = 20): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] satisfies Point;
  });
}

/** A thin straight stroke from one point to another, `w` wide. */
function stroke(a: Point, b: Point, w: number): Point[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [(-dy / long) * (w / 2), (dx / long) * (w / 2)];
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ];
}

/** A pumpkin: a fat middle with a lobe either side, a short green stem on top. */
function pumpkin(s: number): UmbrellaMark {
  return {
    base: [
      ellipse(0, -s * 0.12, s * 0.62, s * 0.74),
      ellipse(-s * 0.46, -s * 0.12, s * 0.5, s * 0.68),
      ellipse(s * 0.46, -s * 0.12, s * 0.5, s * 0.68),
    ],
    accent: [
      [
        [-s * 0.13, s * 0.5],
        [-s * 0.19, s * 0.98],
        [s * 0.12, s * 0.98],
        [s * 0.17, s * 0.5],
      ],
    ],
  };
}

/** A leaf: a pointed oval with a short stalk, and its rib down the middle. */
function leaf(s: number): UmbrellaMark {
  const n = 12;
  const side = (sign: 1 | -1): Point[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return [
        sign * Math.sin(Math.PI * t) ** 0.85 * s * 0.62 * (1 - 0.25 * t),
        s * 0.92 - t * s * 1.6,
      ];
    });
  const outline = [...side(1), ...side(-1).reverse()];
  return {
    base: [outline, stroke([0, -s * 0.65], [0, -s * 0.98], s * 0.12)],
    accent: [stroke([0, -s * 0.6], [0, s * 0.74], s * 0.07)],
  };
}

/** A shamrock: three hearts' worth of leaves round the middle, a stem down, creases between. */
function clover(s: number): UmbrellaMark {
  const heart = markOutline('heart', s * 1.18)[0] ?? [];
  const leaves = [90, 210, 330].map((angle) => {
    const a = (angle * Math.PI) / 180;
    // The heart's point is down: turned so it points at the middle.
    const turn = a - Math.PI / 2;
    const [c, d] = [Math.cos(turn), Math.sin(turn)];
    const [ox, oy] = [Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42 + s * 0.12];
    return heart.map(([x, y]) => [x * c - y * d + ox, x * d + y * c + oy] satisfies Point);
  });
  return {
    base: [...leaves, stroke([0, s * 0.1], [s * 0.1, -s * 0.95], s * 0.13)],
    accent: [90, 210, 330].map((angle) => {
      const a = (angle * Math.PI) / 180;
      return stroke(
        [0, s * 0.12],
        [Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55 + s * 0.12],
        s * 0.06,
      );
    }),
  };
}

/** An egg: wider at the bottom, a zigzag band round it. */
function egg(s: number): UmbrellaMark {
  const n = 28;
  const outline = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const y = Math.sin(a);
    // Wider below its middle than above.
    const wide = 0.78 - 0.2 * y;
    return [Math.cos(a) * s * wide, y * s * 0.95] satisfies Point;
  });
  // The band at about a third of the way up, inside the egg's width there, with a zigzag edge.
  const bandY = -s * 0.12;
  const half = s * 0.7;
  const zig = 5;
  const top: Point[] = [];
  const bottom: Point[] = [];
  for (let i = 0; i <= zig * 2; i++) {
    const x = -half + (i / (zig * 2)) * half * 2;
    const up = i % 2 === 0 ? s * 0.14 : s * 0.02;
    top.push([x, bandY + up + s * 0.1]);
    bottom.push([x, bandY - up - s * 0.1]);
  }
  return { base: [outline], accent: [[...top, ...bottom.reverse()]] };
}
