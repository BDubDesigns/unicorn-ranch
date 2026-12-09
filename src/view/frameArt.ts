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
