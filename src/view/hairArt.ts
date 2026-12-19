import type { HairStyle } from '../data';
import { hairLayout, type Puff } from './hairLayout';

/** The colours of her picture (CSS colours). */
export interface HairArtColours {
  hair: string;
  skin: string;
  tie: string;
  eye: string;
  cheeks: string;
  shirt: string;
}

/**
 * The prize box's picture of a hairstyle: her head and shoulders with the style's own puffs, laid
 * out as the doll's are (`hairLayout`), so the picture is the style she'll wear. Pigtails (and
 * buns) are seen from the front, her face between them; long hair (loose, a braid) from behind,
 * where it hangs. As an SVG, fitted round whatever's drawn.
 */
export function hairPicture(
  style: HairStyle,
  colours: HairArtColours,
  paint: (key: string) => string,
): string {
  const front = style.kind === 'pigtails';
  // Her head's space in m to the picture's units (y down, and x mirrored seen from behind).
  const k = 100;
  const at = (x: number, y: number): [number, number] => [(front ? x : -x) * k, -y * k];
  const puffs: (Puff & { colour: string })[] = [];
  for (const strand of hairLayout(style)) {
    const [fx, fy, fz] = strand.from;
    for (const p of strand.puffs) {
      const colour = p.tie
        ? style.ribbon !== undefined
          ? paint(style.ribbon)
          : colours.tie
        : p.tint !== null
          ? paint(p.tint)
          : colours.hair;
      puffs.push({ ...p, x: fx + p.x, y: fy + p.y, z: fz + p.z, colour });
    }
  }
  // Nearest the eye drawn last: from the front, the most forward; from behind, the furthest back.
  const near = (p: Puff): number => (front ? p.z : -p.z);
  puffs.sort((a, b) => near(a) - near(b));
  const edge = 'rgb(0 0 0 / 16%)';
  const ellipse = (p: Puff & { colour: string }): string => {
    const [cx, cy] = at(p.x, p.y);
    // Tipped as the doll's are (mirrored seen from behind; the page's y runs down).
    const turn = ((front ? -p.tilt : p.tilt) * 180) / Math.PI;
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(p.r * p.scale[0] * k)}" ry="${n(p.r * p.scale[1] * k)}" transform="rotate(${n(turn)} ${n(cx)} ${n(cy)})" fill="${p.colour}" stroke="${edge}" stroke-width="1.5"/>`;
  };
  const behind = puffs.filter((p) => (front ? p.z < 0 : p.z > 0)).map(ellipse);
  const before = puffs.filter((p) => (front ? p.z >= 0 : p.z <= 0)).map(ellipse);
  const shoulders = `<ellipse cx="0" cy="40" rx="27" ry="17" fill="${colours.shirt}"/>`;
  const head = front
    ? `<circle cx="0" cy="-1" r="28.5" fill="${colours.hair}" stroke="${edge}" stroke-width="1.5"/>
       <ellipse cx="0" cy="6" rx="25" ry="21" fill="${colours.skin}"/>
       <ellipse cx="-9" cy="2" rx="3.4" ry="4.4" fill="${colours.eye}"/>
       <ellipse cx="9" cy="2" rx="3.4" ry="4.4" fill="${colours.eye}"/>
       <ellipse cx="-15.5" cy="9" rx="4.5" ry="2.7" fill="${colours.cheeks}"/>
       <ellipse cx="15.5" cy="9" rx="4.5" ry="2.7" fill="${colours.cheeks}"/>
       <path d="M-3.5,12 q3.5,3.5 7,0" stroke="${colours.eye}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<circle cx="0" cy="-1" r="28.5" fill="${colours.hair}" stroke="${edge}" stroke-width="1.5"/>`;
  // Fit the picture round its shapes (the head and shoulders, and every puff), square, with room.
  const bounds: [number, number, number, number][] = puffs.map((p) => {
    const [cx, cy] = at(p.x, p.y);
    const r = p.r * Math.max(...p.scale) * k;
    return [cx - r, cy - r, cx + r, cy + r];
  });
  bounds.push([-29.5, -30.5, 29.5, 57]);
  const [x0, y0, x1, y1] = [
    Math.min(...bounds.map((b) => b[0])),
    Math.min(...bounds.map((b) => b[1])),
    Math.max(...bounds.map((b) => b[2])),
    Math.max(...bounds.map((b) => b[3])),
  ];
  const side = Math.max(x1 - x0, y1 - y0) + 8;
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const box = `${n(mx - side / 2)} ${n(my - side / 2)} ${n(side)} ${n(side)}`;
  return `<svg viewBox="${box}" aria-hidden="true">
    ${shoulders}${behind.join('')}${head}${before.join('')}
  </svg>`;
}

function n(v: number): string {
  return v.toFixed(1);
}
