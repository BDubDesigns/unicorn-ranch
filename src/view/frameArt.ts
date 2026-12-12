import type { Frame, Palette } from '../data';

/** A palette colour as CSS (#rrggbb). */
export function cssColour(palette: Palette, key: string): string {
  const value = palette[key];
  if (value === undefined) throw new Error(`No palette colour ${key}`);
  return `#${value.toString(16).padStart(6, '0')}`;
}

/**
 * A frame's art as an SVG, `px` across (its tab is `frame.size`; the level-up card's window is the
 * same art bigger): a ring of glossy beads (scallops) in turn through its colours, each with a
 * little shine, a sticker edge round them, and its ring round the window; the window itself is a
 * hole, so the portrait drawn on the canvas under it shows through. Sizes are the frame's, scaled.
 */
export function frameSvg(frame: Frame, palette: Palette, px = frame.size): string {
  const k = px / frame.size;
  const c = px / 2;
  const hole = (frame.windowPx / 2) * k;
  const ring = hole + frame.ringPx * k;
  const edge = frame.edgePx * k;
  // The beads' outer edge sits just inside the art's (the sticker edge goes round it), and they
  // just touch round the ring: a bead's radius is its share of the way round.
  const outer = c - edge;
  const { count, colours } = frame.scallops;
  const touch = Math.sin(Math.PI / count);
  const bead = (outer * touch) / (1 + touch);
  const at = outer - bead;
  const colour = (key: string): string => cssColour(palette, key);
  const n = (v: number): string => v.toFixed(2);
  const beads: { x: number; y: number; fill: string; sx: number; sy: number }[] = [];
  for (let i = 0; i < count; i++) {
    // From the top, round clockwise.
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const x = c + Math.cos(angle) * at;
    const y = c + Math.sin(angle) * at;
    // Its shine: out toward its edge past the ring, and up and to the left (the light's there).
    const out = (ring + outer) / 2;
    const sx = c + Math.cos(angle) * out - bead * 0.18;
    const sy = c + Math.sin(angle) * out - bead * 0.22;
    beads.push({ x, y, fill: colour(colours[i % colours.length] ?? ''), sx, sy });
  }
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(px)}" height="${n(px)}" viewBox="0 0 ${n(px)} ${n(px)}">`,
    '<defs><mask id="w">',
    `<rect width="${n(px)}" height="${n(px)}" fill="#fff"/>`,
    `<circle cx="${n(c)}" cy="${n(c)}" r="${n(hole)}" fill="#000"/>`,
    '</mask></defs>',
    '<g mask="url(#w)">',
    // The sticker edge: every bead drawn bigger in the edge's colour first, then the beads on top.
    ...beads.map(
      (b) =>
        `<circle cx="${n(b.x)}" cy="${n(b.y)}" r="${n(bead + edge)}" fill="${colour(frame.edge)}"/>`,
    ),
    `<circle cx="${n(c)}" cy="${n(c)}" r="${n(ring + edge)}" fill="${colour(frame.edge)}"/>`,
    ...beads.map((b) => `<circle cx="${n(b.x)}" cy="${n(b.y)}" r="${n(bead)}" fill="${b.fill}"/>`),
    ...beads.map(
      (b) =>
        `<circle cx="${n(b.sx)}" cy="${n(b.sy)}" r="${n((frame.shinePx * k) / 2)}" fill="${colour(frame.shine)}" fill-opacity="0.85"/>`,
    ),
    `<circle cx="${n(c)}" cy="${n(c)}" r="${n(ring)}" fill="${colour(frame.ring)}"/>`,
    '</g></svg>',
  ];
  return parts.join('');
}

/** The frame's art as a CSS background image. */
export function frameImage(frame: Frame, palette: Palette, px = frame.size): string {
  return `url("data:image/svg+xml,${encodeURIComponent(frameSvg(frame, palette, px))}")`;
}

/**
 * The title's logo frame (queue 30): the frame's beads, sticker edge and ring as round her
 * portrait's tab, but along a rounded box `width` × `height` px (corners `radius`), `beads` of them
 * spaced evenly round it, the window filled in its warm colour (the logo's words go on it).
 */
export function logoFrameSvg(
  frame: Frame,
  palette: Palette,
  width: number,
  height: number,
  beads: number,
): string {
  // Sizes as the tab's, scaled so a bead's as big as on a tab the logo's height.
  const k = height / frame.size;
  const edge = frame.edgePx * k * 0.6;
  const colour = (key: string): string => cssColour(palette, key);
  const n = (v: number): string => v.toFixed(2);
  // The beads' middles run along a rounded box inset from the art's edge by a bead and its edge.
  const length = (w: number, h: number, r: number): number =>
    2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
  // Find the bead size that just touches round the path: about the path's length over the count.
  let bead = Math.min(width, height) * 0.08;
  for (let i = 0; i < 8; i++) {
    const inset = bead + edge;
    const w = width - 2 * inset;
    const h = height - 2 * inset;
    const r = Math.min(w, h) * 0.32;
    bead = length(w, h, r) / beads / 2;
  }
  const inset = bead + edge;
  const w = width - 2 * inset;
  const h = height - 2 * inset;
  const r = Math.min(w, h) * 0.32;
  const total = length(w, h, r);
  /** A point `s` along the path (from the top's left end, clockwise), and which way is out. */
  const at = (s: number): { x: number; y: number; ox: number; oy: number } => {
    const straightW = w - 2 * r;
    const straightH = h - 2 * r;
    const arc = (Math.PI * r) / 2;
    const segments: [number, (t: number) => { x: number; y: number; ox: number; oy: number }][] = [
      [straightW, (t) => ({ x: inset + r + t, y: inset, ox: 0, oy: -1 })],
      [arc, (t) => corner(inset + w - r, inset + r, -Math.PI / 2 + t / r)],
      [straightH, (t) => ({ x: inset + w, y: inset + r + t, ox: 1, oy: 0 })],
      [arc, (t) => corner(inset + w - r, inset + h - r, t / r)],
      [straightW, (t) => ({ x: inset + w - r - t, y: inset + h, ox: 0, oy: 1 })],
      [arc, (t) => corner(inset + r, inset + h - r, Math.PI / 2 + t / r)],
      [straightH, (t) => ({ x: inset, y: inset + h - r - t, ox: -1, oy: 0 })],
      [arc, (t) => corner(inset + r, inset + r, Math.PI + t / r)],
    ];
    let left = ((s % total) + total) % total;
    for (const [len, point] of segments) {
      if (left <= len) return point(left);
      left -= len;
    }
    return segments[0]?.[1](0) ?? { x: 0, y: 0, ox: 0, oy: -1 };
  };
  function corner(
    cx: number,
    cy: number,
    angle: number,
  ): { x: number; y: number; ox: number; oy: number } {
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      ox: Math.cos(angle),
      oy: Math.sin(angle),
    };
  }
  const { colours } = frame.scallops;
  const dots = Array.from({ length: beads }, (_, i) => {
    const p = at((i / beads) * total);
    return { ...p, fill: colour(colours[i % colours.length] ?? '') };
  });
  // The ring inside the beads, and the window inside that.
  const ring = frame.ringPx * k * 0.7;
  const box = (grow: number, fill: string): string => {
    const x = inset - grow;
    const y = inset - grow;
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w + 2 * grow)}" height="${n(h + 2 * grow)}" rx="${n(Math.max(0, r + grow))}" fill="${fill}"/>`;
  };
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">`,
    // The sticker edge: every bead bigger in the edge's colour, and the box's middle.
    ...dots.map(
      (d) =>
        `<circle cx="${n(d.x)}" cy="${n(d.y)}" r="${n(bead + edge)}" fill="${colour(frame.edge)}"/>`,
    ),
    box(0, colour(frame.edge)),
    ...dots.map((d) => `<circle cx="${n(d.x)}" cy="${n(d.y)}" r="${n(bead)}" fill="${d.fill}"/>`),
    ...dots.map(
      (d) =>
        `<circle cx="${n(d.x + d.ox * bead * 0.3 - bead * 0.2)}" cy="${n(d.y + d.oy * bead * 0.3 - bead * 0.25)}" r="${n(bead * 0.28)}" fill="${colour(frame.shine)}" fill-opacity="0.85"/>`,
    ),
    box(-bead + ring * 0.2, colour(frame.ring)),
    box(-bead - ring, colour(frame.window)),
    '</svg>',
  ].join('');
}

/** The logo frame's art as a CSS background image. */
export function logoFrameImage(
  frame: Frame,
  palette: Palette,
  width: number,
  height: number,
  beads: number,
): string {
  return `url("data:image/svg+xml,${encodeURIComponent(logoFrameSvg(frame, palette, width, height, beads))}")`;
}
