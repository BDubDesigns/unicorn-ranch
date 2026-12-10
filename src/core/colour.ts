import type { BlendSpace } from '../data';

/**
 * Colour maths for mixing colours the way eyes see them (Björn Ottosson's Oklab, 2020). Plain
 * numbers: colours are 0xRRGGBB in sRGB, as in the palette.
 */

/** A colour in Oklab: its lightness `l` (0 black to 1 white) and where it sits on `a` (green to
 * red) and `b` (blue to yellow). Its chroma (how colourful) is the length of (a, b). */
export interface Oklab {
  l: number;
  a: number;
  b: number;
}

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number): number =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

/** A palette colour (0xRRGGBB) in Oklab. */
export function toOklab(colour: number): Oklab {
  const r = toLinear(((colour >> 16) & 0xff) / 255);
  const g = toLinear(((colour >> 8) & 0xff) / 255);
  const b = toLinear((colour & 0xff) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** An Oklab colour in linear sRGB (channels may fall outside 0–1 if it can't be shown). */
function toLinearRgb({ l: lightness, a, b }: Oklab): [number, number, number] {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Whether a screen can show it (every channel 0–1, give or take rounding). */
function shown(lab: Oklab): boolean {
  return toLinearRgb(lab).every((c) => c >= -1e-4 && c <= 1 + 1e-4);
}

/**
 * An Oklab colour as 0xRRGGBB. One too colourful for a screen keeps its lightness and hue and
 * loses just enough colour to fit.
 */
export function fromOklab(lab: Oklab): number {
  let fit = lab;
  if (!shown(lab)) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (shown({ l: lab.l, a: lab.a * mid, b: lab.b * mid })) low = mid;
      else high = mid;
    }
    fit = { l: lab.l, a: lab.a * low, b: lab.b * low };
  }
  const [r, g, b] = toLinearRgb(fit).map((c) =>
    Math.round(Math.min(1, Math.max(0, fromLinear(Math.max(0, c)))) * 255),
  ) as [number, number, number];
  return (r << 16) | (g << 8) | b;
}

/** How colourful an Oklab colour is (its chroma). */
export function chroma({ a, b }: Oklab): number {
  return Math.hypot(a, b);
}

/** Its hue, in degrees round from red (0–360). */
export function hue({ a, b }: Oklab): number {
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

/**
 * Two colours blended, `share` of the first (0–1) and the rest of the second.
 *
 * In `oklab` the blend runs in a straight line, so colours across the wheel from each other grey
 * out in the middle. `oklch` mixes the same lightness and hue, but keeps the blend as colourful as
 * its colours are between them, so pink + blue reads lilac. Its hue comes from the straight-line
 * mix, so the more colourful colour pulls it more: a white blended with a blue gives a paler blue,
 * not a pink from going the long way round from white's faint warmth.
 */
export function blend(first: number, second: number, share: number, space: BlendSpace): number {
  const x = toOklab(first);
  const y = toOklab(second);
  const mix = {
    l: x.l * share + y.l * (1 - share),
    a: x.a * share + y.a * (1 - share),
    b: x.b * share + y.b * (1 - share),
  };
  if (space === 'oklch') {
    const along = chroma(mix);
    // Two colours exactly opposite each other leave no hue to keep: their blend stays grey.
    if (along > 1e-6) {
      const scale = (chroma(x) * share + chroma(y) * (1 - share)) / along;
      mix.a *= scale;
      mix.b *= scale;
    }
  }
  return fromOklab(mix);
}
