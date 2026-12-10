import type { DrawnPicture, GameData, Picture } from '../data';

/**
 * The word pictures (queue item 19): stand-ins till Brandon's felt-style sheets land. A word's
 * picture is an emoji, one drawn here (where no emoji reads clearly: a rug, a wig, a bun, a mug
 * that isn't a teacup), or the real art's file, by name. Each drawing is a soft, round, flat SVG on a
 * 100-unit square, big and plain enough to read on a phone; its colours are part of the stand-in
 * drawing (they go when the art comes), like the gold star's.
 */
const drawings: Record<DrawnPicture, string> = {
  // A striped rug, its fringe at each end, seen from a little above.
  rug: `
    <g stroke="#7a3b54" stroke-width="2.5" stroke-linecap="round">
      ${Array.from({ length: 8 }, (_, i) => {
        const y = -24 + i * 6.9;
        return `<line x1="-44" y1="${String(y)}" x2="-38" y2="${String(y)}"/><line x1="38" y1="${String(y)}" x2="44" y2="${String(y)}"/>`;
      }).join('')}
    </g>
    <rect x="-38" y="-28" width="76" height="56" rx="7" fill="#e86f8e"/>
    <rect x="-30" y="-20" width="60" height="40" rx="4" fill="#ffd6a5"/>
    <rect x="-22" y="-12" width="44" height="24" rx="3" fill="#8ec5e8"/>
    <path d="M-12 0 L0 -8 L12 0 L0 8 Z" fill="#fff6e6"/>`,
  // A curly wig on its stand: a plain egg-shaped head (no face), lilac curls over its top and
  // sides, and the stand's post and foot.
  wig: `
    <rect x="-5" y="22" width="10" height="16" fill="#b9a48f"/>
    <ellipse cx="0" cy="42" rx="20" ry="5" fill="#b9a48f"/>
    <ellipse cx="0" cy="4" rx="20" ry="25" fill="#e8ddd2"/>
    <g fill="#b07fd6">
      ${[
        [-22, -14, 11],
        [-12, -24, 12],
        [2, -27, 12],
        [15, -22, 12],
        [24, -10, 11],
        [-26, 0, 10],
        [26, 4, 10],
        [-25, 14, 9],
        [25, 17, 9],
        [-22, 26, 8],
        [22, 28, 8],
      ]
        .map(([x, y, r]) => `<circle cx="${String(x)}" cy="${String(y)}" r="${String(r)}"/>`)
        .join('')}
    </g>
    <g fill="#c99be8">
      <circle cx="-8" cy="-26" r="5"/><circle cx="8" cy="-28" r="5"/><circle cx="-20" cy="-10" r="4"/>
    </g>`,
  // A round bread bun: a golden dome on a paler base, a shine, and a few seeds.
  bun: `
    <ellipse cx="0" cy="24" rx="47" ry="12" fill="#e9b872"/>
    <path d="M-47 22 C-47 -38 47 -38 47 22 Z" fill="#d98d3e"/>
    <path d="M-28 -6 C-21 -19 -7 -24 5 -24" stroke="#f3c17e" stroke-width="7" fill="none" stroke-linecap="round"/>
    <g fill="#fff3d6">
      <ellipse cx="-16" cy="2" rx="3.6" ry="2" transform="rotate(-20 -16 2)"/>
      <ellipse cx="7" cy="-7" rx="3.6" ry="2" transform="rotate(15 7 -7)"/>
      <ellipse cx="24" cy="5" rx="3.6" ry="2" transform="rotate(-10 24 5)"/>
      <ellipse cx="-2" cy="10" rx="3.6" ry="2" transform="rotate(25 -2 10)"/>
      <ellipse cx="-30" cy="12" rx="3.6" ry="2" transform="rotate(10 -30 12)"/>
    </g>`,
  // A big round-cornered mug: tall and straight, a chunky handle, no saucer (the ☕ is a cup).
  mug: `
    <path d="M22 -18 C48 -20 48 22 22 20" stroke="#e86f8e" stroke-width="10" fill="none"/>
    <rect x="-32" y="-34" width="56" height="74" rx="10" fill="#f08fa8"/>
    <ellipse cx="-4" cy="-34" rx="28" ry="6" fill="#ffd6e0"/>
    <ellipse cx="-4" cy="-34" rx="22" ry="3.5" fill="#8a5a3c"/>
    <path d="M-22 -18 L-22 26" stroke="#ffc2d1" stroke-width="6" stroke-linecap="round"/>
    <path d="M-4 0 C-12 -10 -20 2 -4 12 C12 2 4 -10 -4 0 Z" fill="#fff6e6"/>`,
};

/** A drawn stand-in picture, as an SVG element filling its box. */
function drawn(name: DrawnPicture): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = drawings[name];
  return svg;
}

/**
 * A word's picture as an element to put in a card or button (it fills it): its emoji, its drawing,
 * or its art (`public/<words.pictures>/<file>`). `word` is its label for screen readers.
 */
export function wordPicture(picture: Picture, word: string, data: GameData): HTMLElement {
  const holder = document.createElement('span');
  holder.className = 'pic';
  holder.setAttribute('role', 'img');
  holder.setAttribute('aria-label', word);
  if ('emoji' in picture) {
    holder.classList.add('emoji');
    holder.textContent = picture.emoji;
  } else if ('drawn' in picture) {
    holder.append(drawn(picture.drawn));
  } else {
    const img = document.createElement('img');
    img.src = `${import.meta.env.BASE_URL}${data.school.words.pictures}/${picture.file}`;
    img.alt = '';
    img.draggable = false;
    holder.append(img);
  }
  return holder;
}
