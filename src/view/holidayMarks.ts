import type { Outline } from './markShape';

/**
 * The holiday marks (a tree, a ghost, a pumpkin, a flag...) and the everyday designs' (a unicorn, a
 * cloud...), each as flat outlines like the others
 * in `markShape.ts`: a `base` in the patch's colour and, for most, a `detail` drawn over it in the
 * patch's accent colour (a tree's star, a ghost's face), so a shirt can say more than one colour
 * of thing. Drawn with chunky features (nothing under a tenth of the mark across), because a
 * patch is 14 cm on a doll seen from across a room on a phone.
 *
 * Each is drawn in its own unit square (x, y from -1 to 1, y up) and then `fitted`: scaled to fill
 * `size` and centred on the middle of everything it draws, base and detail together.
 */
export interface Drawing {
  base: Outline;
  detail: Outline;
}

type Point = [number, number];
type Ring = Point[];

/** A polygon round (cx, cy), `rx` and `ry` out from its middle, tilted `tilt` radians clockwise. */
function ellipse(cx: number, cy: number, rx: number, ry: number, tilt = 0, steps = 28): Ring {
  const ring: Ring = [];
  for (let i = 0; i < steps; i++) {
    const t = (i * 2 * Math.PI) / steps;
    ring.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]);
  }
  return tilt === 0 ? ring : turnedAbout(ring, cx, cy, tilt);
}

const disc = (cx: number, cy: number, r: number): Ring => ellipse(cx, cy, r, r);

/** A box from its left, bottom, right and top edges. */
const box = (x0: number, y0: number, x1: number, y1: number): Ring => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Points turned clockwise by `a` radians about (cx, cy). */
function turnedAbout(points: Ring, cx: number, cy: number, a: number): Ring {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return points.map(([x, y]) => [
    cx + (x - cx) * c + (y - cy) * s,
    cy - (x - cx) * s + (y - cy) * c,
  ]);
}

/** A bar `width` wide from one point to another, its ends cut square. */
function bar(x0: number, y0: number, x1: number, y1: number, width: number): Ring {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const nx = (-(y1 - y0) / length) * (width / 2);
  const ny = ((x1 - x0) / length) * (width / 2);
  return [
    [x0 - nx, y0 - ny],
    [x1 - nx, y1 - ny],
    [x1 + nx, y1 + ny],
    [x0 + nx, y0 + ny],
  ];
}

/** A line through these points `width` wide, with a round cap and joint at each (overlapping pieces). */
function stroke(points: Ring, width: number): Outline {
  const pieces: Outline = [];
  for (const [i, from] of points.entries()) {
    pieces.push(disc(from[0], from[1], width / 2));
    const to = points[i + 1];
    if (to) pieces.push(bar(from[0], from[1], to[0], to[1], width));
  }
  return pieces;
}

/** A heart, its point down, `r` across from its middle. */
function heartAt(cx: number, cy: number, r: number): Ring {
  const ring: Ring = [];
  for (let i = 0; i < 40; i++) {
    const t = (i * 2 * Math.PI) / 40;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    ring.push([cx + (x / 17) * r, cy + ((y - 1.5) / 17) * r]);
  }
  return ring;
}

/** A five-pointed star, a point straight up. */
function starAt(cx: number, cy: number, r: number): Ring {
  const ring: Ring = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const k = i % 2 === 0 ? r : r * 0.45;
    ring.push([cx + Math.sin(a) * k, cy + Math.cos(a) * k]);
  }
  return ring;
}

/** Scaled to fill `size` and centred, base and detail together (as the other marks are). */
function fitted(drawing: Drawing, s: number): Drawing {
  const all = [...drawing.base, ...drawing.detail].flat();
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const k = (2 * s * 0.98) / Math.max(x1 - x0, y1 - y0);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const move = (outline: Outline): Outline =>
    outline.map((ring) => ring.map(([x, y]) => [(x - cx) * k, (y - cy) * k]));
  return { base: move(drawing.base), detail: move(drawing.detail) };
}

/** A tree: three tiers of green with a star on top and a few baubles. */
function tree(): Drawing {
  return {
    base: [
      [
        [0, 0.8],
        [-0.4, 0.28],
        [0.4, 0.28],
      ],
      [
        [0, 0.5],
        [-0.62, -0.2],
        [0.62, -0.2],
      ],
      [
        [0, 0.12],
        [-0.86, -0.74],
        [0.86, -0.74],
      ],
      box(-0.12, -1, 0.12, -0.7),
    ],
    detail: [
      starAt(0, 0.88, 0.3),
      disc(-0.22, -0.4, 0.1),
      disc(0.26, -0.5, 0.1),
      disc(0.02, -0.08, 0.1),
    ],
  };
}

/** A candy cane: white, with a slanted red stripe round it every so often. */
function candyCane(): Drawing {
  const width = 0.3;
  const spine: Ring = [
    [-0.32, -0.95],
    [-0.32, 0.25],
  ];
  // The hook: a half circle over the top, then a short way down.
  const [hx, hy, hr] = [0.06, 0.25, 0.38];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI - (i * Math.PI) / 8;
    spine.push([hx + Math.cos(a) * hr, hy + Math.sin(a) * hr]);
  }
  spine.push([0.44, -0.12]);
  const stripes: Outline = [];
  // Slanted stripes, evenly along the up-and-down part and round the hook.
  for (const y of [-0.8, -0.45, -0.1])
    stripes.push(bar(-0.32 - 0.2, y - 0.1, -0.32 + 0.2, y + 0.1, 0.12));
  for (const a of [Math.PI * 0.8, Math.PI * 0.45, Math.PI * 0.12]) {
    const [px, py] = [hx + Math.cos(a) * hr, hy + Math.sin(a) * hr];
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    stripes.push(
      bar(
        px - dx * 0.2 - dy * 0.1,
        py - dy * 0.2 + dx * 0.1,
        px + dx * 0.2 + dy * 0.1,
        py + dy * 0.2 - dx * 0.1,
        0.12,
      ),
    );
  }
  stripes.push(bar(0.44 - 0.2, -0.05, 0.44 + 0.2, -0.17, 0.12));
  return { base: stroke(spine, width), detail: stripes };
}

/** A present: a gold box with a ribbon down it and a bow on top. */
function gift(): Drawing {
  return {
    base: [box(-0.72, -0.95, 0.72, 0.0), box(-0.84, -0.02, 0.84, 0.4)],
    detail: [
      box(-0.15, -0.95, 0.15, 0.4),
      ellipse(-0.3, 0.62, 0.3, 0.2, 0.5),
      ellipse(0.3, 0.62, 0.3, 0.2, -0.5),
      disc(0, 0.52, 0.15),
    ],
  };
}

/** A Santa hat: a red hat flopping to one side, a fat white brim and a pompom. */
function santaHat(): Drawing {
  return {
    base: [
      [
        [-0.74, -0.45],
        [-0.56, 0.18],
        [-0.14, 0.58],
        [0.4, 0.72],
        [0.66, 0.5],
        [0.5, 0.1],
        [0.74, -0.45],
      ],
    ],
    detail: [
      box(-0.8, -0.78, 0.8, -0.38),
      disc(-0.8, -0.58, 0.2),
      disc(0.8, -0.58, 0.2),
      disc(0.62, 0.7, 0.24),
    ],
  };
}

/** A snowman: white, in a black top hat, with eyes and a row of buttons. */
function snowman(): Drawing {
  return {
    base: [disc(0, -0.5, 0.5), disc(0, 0.2, 0.36)],
    detail: [
      box(-0.4, 0.5, 0.4, 0.6),
      box(-0.24, 0.58, 0.24, 0.96),
      disc(-0.12, 0.26, 0.07),
      disc(0.12, 0.26, 0.07),
      disc(0, -0.28, 0.07),
      disc(0, -0.5, 0.07),
      disc(0, -0.72, 0.07),
    ],
  };
}

/** A friendly ghost: white, with a scalloped hem, big eyes and a round mouth. */
function ghost(): Drawing {
  const body: Ring = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i * Math.PI) / 16;
    body.push([Math.cos(a) * 0.7, 0.1 + Math.sin(a) * 0.7]);
  }
  // Three scallops along the bottom, left to right.
  const step = 1.4 / 3;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + (i * Math.PI) / 6;
      body.push([-0.7 + step * (k + 0.5) + Math.cos(a) * (step / 2), -0.75 + Math.sin(a) * 0.2]);
    }
  }
  return {
    base: [body],
    detail: [
      ellipse(-0.26, 0.22, 0.12, 0.17),
      ellipse(0.26, 0.22, 0.12, 0.17),
      disc(0, -0.2, 0.12),
    ],
  };
}

/** A jack-o'-lantern: a plump orange pumpkin with a stalk, round eyes and a big smile. */
function pumpkin(): Drawing {
  return {
    base: [
      ellipse(0, -0.05, 0.5, 0.62),
      ellipse(-0.4, -0.05, 0.4, 0.58),
      ellipse(0.4, -0.05, 0.4, 0.58),
      [
        [-0.1, 0.5],
        [0.12, 0.5],
        [0.2, 0.9],
        [-0.02, 0.9],
      ],
    ],
    detail: [
      disc(-0.28, 0.14, 0.12),
      disc(0.28, 0.14, 0.12),
      ...stroke(
        [
          [-0.4, -0.2],
          [-0.2, -0.4],
          [0.2, -0.4],
          [0.4, -0.2],
        ],
        0.14,
      ),
    ],
  };
}

/** A bat with its wings out: dark, with two big white eyes. */
function bat(): Drawing {
  const wing = (side: number): Ring =>
    (
      [
        [0.12, 0.3],
        [0.55, 0.64],
        [1.0, 0.4],
        [0.88, 0.06],
        [0.72, 0.2],
        [0.58, -0.12],
        [0.4, 0.04],
        [0.12, -0.3],
      ] as Ring
    ).map(([x, y]) => [x * side, y]);
  return {
    base: [
      wing(1),
      wing(-1),
      ellipse(0, 0, 0.3, 0.42),
      [
        [-0.28, 0.25],
        [-0.22, 0.65],
        [-0.04, 0.35],
      ],
      [
        [0.28, 0.25],
        [0.22, 0.65],
        [0.04, 0.35],
      ],
    ],
    detail: [disc(-0.12, 0.1, 0.1), disc(0.12, 0.1, 0.1)],
  };
}

/** A turkey: a fan of orange feathers behind a round brown body, with a neck, a head and a beak. */
function turkey(): Drawing {
  const fan: Outline = [];
  for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) {
    const [cx, cy] = [Math.sin(a) * 0.52, -0.05 + Math.cos(a) * 0.5];
    fan.push(ellipse(cx, cy, 0.2, 0.42, a));
  }
  return {
    base: fan,
    detail: [
      ellipse(0, -0.52, 0.4, 0.4),
      box(-0.1, -0.25, 0.1, 0.06),
      disc(0, 0.14, 0.21),
      [
        [0.14, 0.22],
        [0.4, 0.12],
        [0.14, 0.02],
      ],
    ],
  };
}

/** A maple leaf: five points, with a stalk, its veins picked out. */
function leaf(): Drawing {
  const body: Ring = [];
  // From straight up, clockwise: a long point, a notch, a shorter point either side, and so on.
  const tips: [number, number][] = [
    [0, 1],
    [30, 0.5],
    [62, 0.86],
    [92, 0.52],
    [120, 0.74],
    [150, 0.44],
    [180, 0.5],
  ];
  const right: Ring = tips.map(([d, r]) => [
    Math.sin((d * Math.PI) / 180) * r,
    Math.cos((d * Math.PI) / 180) * r,
  ]);
  body.push(
    ...right,
    ...right
      .slice(1, -1)
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  );
  return {
    base: [body],
    detail: [
      bar(0, -0.95, 0, 0.7, 0.12),
      bar(0, -0.1, 0.5, 0.45, 0.1),
      bar(0, -0.1, -0.5, 0.45, 0.1),
    ],
  };
}

/** An acorn: a light nut under a dark scaly cap with a stalk. */
function acorn(): Drawing {
  const cap: Ring = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i * Math.PI) / 14;
    cap.push([Math.cos(a) * 0.72, 0.1 + Math.sin(a) * 0.5]);
  }
  return {
    base: [
      ellipse(0, -0.28, 0.54, 0.6),
      [
        [-0.2, -0.7],
        [0.2, -0.7],
        [0, -1],
      ],
    ],
    detail: [cap, box(-0.08, 0.55, 0.1, 0.85)],
  };
}

/** A firework: a burst of rays tipped with dots. */
function firework(): Drawing {
  const rays: Outline = [disc(0, 0, 0.2)];
  const dots: Outline = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const [dx, dy] = [Math.sin(a), Math.cos(a)];
    rays.push(bar(dx * 0.3, dy * 0.3, dx * 0.7, dy * 0.7, 0.16));
    dots.push(disc(dx * 0.9, dy * 0.9, 0.11));
  }
  return { base: rays, detail: dots };
}

/** A party hat: a pink cone with a pompom, a band and dots. */
function partyHat(): Drawing {
  return {
    base: [
      [
        [0, 0.8],
        [-0.58, -0.7],
        [0.58, -0.7],
      ],
    ],
    detail: [
      disc(0, 0.86, 0.17),
      box(-0.64, -0.86, 0.64, -0.64),
      disc(-0.12, -0.3, 0.1),
      disc(0.14, 0.05, 0.1),
      disc(-0.06, 0.38, 0.08),
    ],
  };
}

/** A love letter: a white envelope, its flap and a heart seal in red. */
function envelope(): Drawing {
  return {
    base: [box(-0.95, -0.62, 0.95, 0.62)],
    detail: [
      ...stroke(
        [
          [-0.95, 0.62],
          [0, -0.12],
          [0.95, 0.62],
        ],
        0.14,
      ),
      heartAt(0, -0.14, 0.38),
    ],
  };
}

/** A heart with an arrow through it: a pink heart, its arrow (point, shaft and feathers) over it. */
function cupid(): Drawing {
  const [x0, y0, x1, y1] = [-0.88, -0.78, 0.9, 0.82];
  const [dx, dy] = [x1 - x0, y1 - y0];
  const length = Math.hypot(dx, dy);
  const [ux, uy] = [dx / length, dy / length];
  const head: Ring = [
    [x1 + ux * 0.1, y1 + uy * 0.1],
    [x1 - ux * 0.36 - uy * 0.2, y1 - uy * 0.36 + ux * 0.2],
    [x1 - ux * 0.36 + uy * 0.2, y1 - uy * 0.36 - ux * 0.2],
  ];
  return {
    base: [heartAt(0, 0, 1.05)],
    detail: [
      bar(x0, y0, x1 - ux * 0.3, y1 - uy * 0.3, 0.12),
      head,
      // Feathers: from the shaft back and out to each side, twice.
      ...[0.3, 0.6].flatMap((t) => [
        bar(
          x0 + ux * t,
          y0 + uy * t,
          x0 + ux * (t - 0.3) - uy * 0.22,
          y0 + uy * (t - 0.3) + ux * 0.22,
          0.12,
        ),
        bar(
          x0 + ux * t,
          y0 + uy * t,
          x0 + ux * (t - 0.3) + uy * 0.22,
          y0 + uy * (t - 0.3) - ux * 0.22,
          0.12,
        ),
      ]),
    ],
  };
}

/** A four-leaf clover, a stem curling down from it. */
function shamrock(): Drawing {
  const leaves: Outline = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const heart = heartAt(0, 0.5, 0.78);
    // Round the middle, so each heart's point faces it.
    leaves.push(turnedAbout(heart, 0, 0, a));
  }
  leaves.push(
    ...stroke(
      [
        [0, -0.1],
        [0.08, -0.5],
        [0.3, -0.85],
      ],
      0.14,
    ),
  );
  return { base: leaves, detail: [] };
}

/** A leprechaun's hat: green, with a gold band round it. */
function leprechaunHat(): Drawing {
  return {
    base: [
      [
        [-0.5, -0.45],
        [-0.38, 0.7],
        [0.38, 0.7],
        [0.5, -0.45],
      ],
      ellipse(0, -0.55, 0.98, 0.26),
    ],
    detail: [box(-0.47, -0.42, 0.47, -0.06)],
  };
}

/** An Easter egg: purple, with a white zigzag round its middle and dots. */
function egg(): Drawing {
  const shell: Ring = [];
  for (let i = 0; i < 40; i++) {
    const t = (i * 2 * Math.PI) / 40;
    shell.push([0.68 * Math.sin(t) * (1 - 0.2 * Math.cos(t)), 0.92 * Math.cos(t)]);
  }
  const zig: Ring = [];
  for (let i = 0; i <= 6; i++) zig.push([-0.62 + i * 0.207, i % 2 === 0 ? -0.12 : 0.12]);
  return {
    base: [shell],
    detail: [
      ...stroke(zig, 0.16),
      disc(0, 0.55, 0.1),
      disc(-0.28, -0.55, 0.1),
      disc(0.28, -0.55, 0.1),
    ],
  };
}

/** A bunny: a round white face under two long ears, with dark eyes and a nose. */
function bunnyFace(): Drawing {
  return {
    base: [
      ellipse(-0.3, 0.4, 0.2, 0.58, 0.18),
      ellipse(0.3, 0.4, 0.2, 0.58, -0.18),
      ellipse(0, -0.4, 0.66, 0.54),
    ],
    detail: [disc(-0.26, -0.3, 0.1), disc(0.26, -0.3, 0.1), disc(0, -0.5, 0.1)],
  };
}

/** A carrot: orange, tilted, with a tuft of green leaves. */
function carrot(): Drawing {
  const root: Ring = [
    [-0.36, 0.5],
    [0.36, 0.5],
    [0.1, -0.92],
    [-0.1, -0.92],
  ];
  const tilt = 0.5;
  const turn = (ring: Ring): Ring => turnedAbout(ring, 0, 0, tilt);
  return {
    base: [turn(root), turn(ellipse(0, 0.5, 0.36, 0.14))],
    detail: [-0.4, 0, 0.4].map((a) =>
      turn(ellipse(Math.sin(a) * 0.3, 0.8 + Math.cos(a) * 0.1, 0.13, 0.32, a)),
    ),
  };
}

/** A flag on a pole: red stripes (the cloth between them is the shirt's) and a blue corner. */
function flag(): Drawing {
  const stripes: Outline = [box(-0.98, -0.95, -0.88, 0.8)];
  for (const row of [0, 2, 4])
    stripes.push(box(-0.88, 0.8 - 0.26 * (row + 1), 0.95, 0.8 - 0.26 * row));
  return { base: stripes, detail: [box(-0.88, 0.28, 0.1, 0.8)] };
}

/** A rocket: a white body with red fins and a red porthole. */
function rocket(): Drawing {
  return {
    base: [
      ellipse(0, 0.15, 0.3, 0.72),
      [
        [-0.2, -0.45],
        [0.2, -0.45],
        [0, -0.8],
      ],
    ],
    detail: [
      [
        [-0.28, -0.05],
        [-0.82, -0.7],
        [-0.28, -0.5],
      ],
      [
        [0.28, -0.05],
        [0.82, -0.7],
        [0.28, -0.5],
      ],
      disc(0, 0.28, 0.14),
      [
        [-0.2, -0.88],
        [0.2, -0.88],
        [0, -1],
      ],
    ],
  };
}

// Everyday designs (the sticker book's later shirts and her umbrellas: a unicorn, a cloud, a
// crescent moon, a butterfly, a cupcake), drawn the same way as the holiday marks.

/** A unicorn's face: a white round head with two ears, a tall horn between them and a mane. */
function unicorn(): Drawing {
  return {
    base: [
      ellipse(0, -0.3, 0.58, 0.52),
      // The ears, a gap either side of the horn.
      ellipse(-0.42, 0.22, 0.14, 0.27, 0.4),
      ellipse(0.42, 0.22, 0.14, 0.27, -0.4),
      // The horn, tall.
      [
        [-0.2, 0.16],
        [0, 1],
        [0.2, 0.16],
      ],
      // The mane, two curls at each side.
      disc(-0.6, -0.12, 0.16),
      disc(-0.64, -0.4, 0.17),
      disc(-0.52, -0.64, 0.14),
      disc(0.6, -0.12, 0.16),
      disc(0.64, -0.4, 0.17),
      disc(0.52, -0.64, 0.14),
    ],
    detail: [
      ellipse(-0.24, -0.26, 0.09, 0.12),
      ellipse(0.24, -0.26, 0.09, 0.12),
      // And a smile.
      ...stroke(
        [
          [-0.14, -0.56],
          [0, -0.63],
          [0.14, -0.56],
        ],
        0.07,
      ),
    ],
  };
}

/** A fluffy cloud with a heart on it. */
function cloud(): Drawing {
  return {
    base: [
      box(-0.55, -0.55, 0.55, -0.05),
      disc(-0.52, -0.22, 0.33),
      disc(-0.1, 0.08, 0.5),
      disc(0.38, -0.08, 0.4),
      disc(0.58, -0.25, 0.3),
    ],
    detail: [heartAt(0, -0.14, 0.34)],
  };
}

/** A crescent moon, a star in its curve. */
function crescent(): Drawing {
  const outer = { x: 0, y: 0, r: 0.9 };
  const inner = { x: 0.42, y: 0.1, r: 0.74 };
  const steps = 64;
  const arc = (c: typeof outer, from: number, to: number): Ring =>
    Array.from({ length: steps }, (_, i) => {
      const a = from + ((to - from) * i) / (steps - 1);
      return [c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r] as Point;
    });
  const far = (p: Point, c: typeof outer): number => Math.hypot(p[0] - c.x, p[1] - c.y);
  // The outer circle's part outside the inner one, then the inner circle's part inside the outer
  // one, back the other way.
  const outside = arc(outer, 0, Math.PI * 2).filter((p) => far(p, inner) > inner.r);
  const inside = arc(inner, 0, Math.PI * 2).filter((p) => far(p, outer) < outer.r);
  const ring = [...outside, ...inside.reverse()];
  return { base: [ring], detail: [starAt(0.5, 0.06, 0.36)] };
}

/** A butterfly: two big wings over two small, a body and two feelers, spots on the big wings. */
function butterfly(): Drawing {
  const wings: Outline = [];
  for (const side of [-1, 1]) {
    wings.push(ellipse(side * 0.5, 0.32, 0.5, 0.42, side * 0.45));
    wings.push(ellipse(side * 0.38, -0.4, 0.34, 0.32, side * -0.3));
  }
  return {
    base: [
      ...wings,
      ellipse(0, -0.05, 0.1, 0.62),
      ...stroke(
        [
          [-0.26, 0.92],
          [-0.06, 0.6],
        ],
        0.07,
      ),
      ...stroke(
        [
          [0.26, 0.92],
          [0.06, 0.6],
        ],
        0.07,
      ),
    ],
    detail: [
      disc(-0.52, 0.34, 0.17),
      disc(0.52, 0.34, 0.17),
      disc(-0.38, -0.4, 0.1),
      disc(0.38, -0.4, 0.1),
    ],
  };
}

/** A cupcake: swirled frosting with a cherry on top, over a cup. */
function cupcake(): Drawing {
  return {
    base: [
      ellipse(0, 0.12, 0.72, 0.3),
      ellipse(0, 0.4, 0.52, 0.26),
      ellipse(0, 0.64, 0.3, 0.22),
      disc(0.04, 0.92, 0.12),
    ],
    detail: [
      [
        [-0.62, -0.02],
        [0.62, -0.02],
        [0.44, -0.9],
        [-0.44, -0.9],
      ],
    ],
  };
}

const drawings: Record<string, () => Drawing> = {
  tree,
  cane: candyCane,
  gift,
  santa: santaHat,
  snowman,
  ghost,
  pumpkin,
  bat,
  turkey,
  leaf,
  acorn,
  firework,
  partyhat: partyHat,
  envelope,
  cupid,
  shamrock,
  leprechaun: leprechaunHat,
  egg,
  bunny: bunnyFace,
  carrot,
  flag,
  rocket,
  unicorn,
  cloud,
  crescent,
  butterfly,
  cupcake,
};

/** The marks drawn here (the holidays' and the everyday designs'), in the order they're drawn. */
export const holidayShapes = Object.keys(drawings);

/** A holiday mark drawn `size` across (null for a shape that isn't one). */
export function holidayDrawing(shape: string, size: number): Drawing | null {
  const draw = drawings[shape];
  return draw ? fitted(draw(), size / 2) : null;
}
