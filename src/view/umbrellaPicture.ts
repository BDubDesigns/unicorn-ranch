import type { Palette, UmbrellaLook } from '../data';
import { cssColour } from './frameArt';
import { umbrellaMark } from './umbrellaMarks';

/**
 * A picture of an umbrella design for a page (her mirror's buttons, the present box): an SVG of it
 * up, seen from a little above and the side, drawn from the same data as the 3D one (its panels in
 * their colours, the trim, dots and marks, the stick and its hook). No words.
 */
const view = { apex: [50, 17], rim: [50, 56], across: 40, deep: 7 } as const;

type Point = readonly [number, number];

/** The picture as an `<svg>` string. */
export function umbrellaPicture(look: UmbrellaLook, palette: Palette): string {
  const c = (key: string): string => cssColour(palette, key);
  const n = look.panels;
  const [ax, ay] = view.apex;
  const [rx, ry] = view.rim;
  const step = (Math.PI * 2) / n;
  // Where a rib (at `turn` round from straight ahead) meets the rim, and the point `down` the way
  // from the apex to it (0 to 1) on its curve: out as it goes, the dome bulging a little.
  const rim = (turn: number): Point => [
    rx + Math.sin(turn) * view.across,
    ry + Math.cos(turn) * view.deep,
  ];
  const along = (turn: number, down: number): Point => {
    const [ex, ey] = rim(turn);
    const [bx, by] = [rx + Math.sin(turn) * view.across * 0.92, ay + (ey - ay) * 0.38];
    const u = 1 - down;
    return [
      u * u * ax + 2 * u * down * bx + down * down * ex,
      u * u * ay + 2 * u * down * by + down * down * ey,
    ];
  };
  const quad = (control: Point, to: Point): string =>
    `Q${control[0].toFixed(1)},${control[1].toFixed(1)} ${to[0].toFixed(1)},${to[1].toFixed(1)}`;
  const rib = (turn: number, from: number, to: number): string => {
    // A rib is its own quadratic: sampled, so a band of it between two `down`s is a short polyline.
    const points = Array.from({ length: 7 }, (_, i) => along(turn, from + ((to - from) * i) / 6));
    return points.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join('');
  };
  // The panels in view: from one side round the front to the other (boundaries every `step`, the
  // outermost cut off at the sides).
  const first = -Math.ceil(n / 4 - 0.5);
  const turns: number[] = [-Math.PI / 2];
  for (let k = first; ; k++) {
    const turn = (k + 0.5) * step;
    if (turn >= Math.PI / 2) break;
    if (turn > -Math.PI / 2) turns.push(turn);
  }
  turns.push(Math.PI / 2);
  let body = '';
  let trim = '';
  let marks = '';
  const trimFrom = 0.9;
  for (let i = 0; i + 1 < turns.length; i++) {
    const [t0, t1] = [turns[i] ?? 0, turns[i + 1] ?? 0];
    const mid = (t0 + t1) / 2;
    const index = ((Math.floor(mid / step) % n) + n) % n;
    const colour = c(look.colours[index % look.colours.length] ?? look.trim);
    const scallop = (a: number, b: number, down: number): string => {
      const q = along(b, down);
      const middle = along((a + b) / 2, down);
      // The edge between two ribs lifts a little between them (the scallop).
      return quad([middle[0], middle[1] - (down > 0.99 ? 3.2 : 0)], q);
    };
    const [ex0, ey0] = along(t0, trimFrom);
    body += `<path d="M${ax},${ay}${rib(t0, 0, trimFrom)}${scallop(t0, t1, trimFrom)}${rib(t1, trimFrom, 0)}Z" fill="${colour}"/>`;
    trim += `<path d="M${ex0.toFixed(1)},${ey0.toFixed(1)}${rib(t0, trimFrom, 1)}${scallop(t0, t1, 1)}${rib(t1, 1, trimFrom)}${scallop(t1, t0, trimFrom)}Z" fill="${c(look.trim)}"/>`;
    const fore = Math.cos(mid);
    if (look.dots) {
      const half = step / 2;
      look.dots.rings.forEach((down, ring) => {
        const turn = mid + (look.dots?.stagger && ring % 2 === 1 ? half : 0);
        if (Math.abs(turn) > Math.PI / 2 - 0.12) return;
        const [x, y] = along(turn, down);
        const r = look.dots?.size ?? 0.05;
        marks += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(r * view.across * Math.max(0.35, Math.cos(turn))).toFixed(1)}" ry="${(r * view.across * 0.85).toFixed(1)}" fill="${c(look.dots?.colour ?? look.trim)}"/>`;
      });
    }
    if (look.mark && Math.abs(mid) < Math.PI / 2) {
      const { shape, colour: markColour, accent, size, at } = look.mark;
      const drawn = umbrellaMark(shape, size * view.across * 2);
      const [x, y] = along(mid, at);
      const ring = (rings: typeof drawn.base): string =>
        rings
          .map(
            (r) =>
              r
                .map(([px, py], j) => `${j === 0 ? 'M' : 'L'}${px.toFixed(2)},${(-py).toFixed(2)}`)
                .join('') + 'Z',
          )
          .join('');
      const place = `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${Math.max(0.35, fore).toFixed(2)} 0.85)`;
      marks += `<g transform="${place}"><path d="${ring(drawn.base)}" fill="${c(markColour)}"/>`;
      if (accent !== undefined) marks += `<path d="${ring(drawn.accent)}" fill="${c(accent)}"/>`;
      marks += '</g>';
    }
  }
  const handle = c(look.handle);
  const stick =
    `<path d="M${rx},${ay}L${rx},${ry + 28}" stroke="${handle}" stroke-width="2.4" stroke-linecap="round" fill="none"/>` +
    `<path d="M${rx},${ry + 28}a5.5,5.5 0 0 1 -11,0" stroke="${handle}" stroke-width="2.4" stroke-linecap="round" fill="none"/>` +
    `<circle cx="${ax}" cy="${ay - 1}" r="2.2" fill="${c(look.tip)}"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${stick}${body}${trim}${marks}</svg>`;
}
