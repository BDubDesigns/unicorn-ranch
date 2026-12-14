import * as THREE from 'three';
import type { Crop } from '../data';

/**
 * A strawberry's picture (queue 35), drawn from one set of shapes on a 64-unit square: as an SVG
 * for the tray's chips, and on a canvas for the bubbles (a wild unicorn's wish, the greenhouse's
 * roof) and the seed basket's sign. A plump red berry, its point down, cream seeds over it, a shine,
 * and a star of green leaves with a little stalk on top.
 */

/** The berry: broad shoulders curving down to a soft point (an SVG path, also a canvas Path2D). */
const body = 'M32 59 C17 51 9 38 11 28 C13 19 22 17 32 20 C42 17 51 19 53 28 C55 38 47 51 32 59 Z';
/** A darker shade down its right side, so it reads round. */
const shade = 'M44 22 C51 23 54 30 52 37 C49 47 41 54 32 59 C42 50 48 39 44 22 Z';
/** Its leaves: [x, y, half-width, half-length, turn (degrees)], round its top. */
const leaves: [number, number, number, number, number][] = [
  [22, 19, 4.5, 9, -62],
  [27, 15, 4, 8.5, -28],
  [32, 14, 4, 8, 0],
  [37, 15, 4, 8.5, 28],
  [42, 19, 4.5, 9, 62],
];
/** Its seeds: [x, y], over its skin. */
const seeds: [number, number][] = [
  [21, 29],
  [29, 27],
  [37, 27],
  [45, 30],
  [17, 37],
  [25, 35],
  [33, 34],
  [41, 36],
  [21, 43],
  [29, 42],
  [37, 43],
  [26, 50],
  [34, 50],
];
/** The stalk, up out of its leaves. */
const stalk = 'M31 13 C31 9 32 6 35 4 L37 6 C35 8 34 10 34 13 Z';

/** The colours it's drawn in, from the crop. */
function colours(crop: Crop): {
  fruit: string;
  deep: string;
  speck: string;
  leaf: string;
  light: string;
} {
  const { fruit, deep, leaf, light } = crop.colours;
  return { fruit, deep, speck: crop.colours.speck ?? light, leaf, light };
}

/** The picture as an SVG, its colours from `css` (a palette name to a CSS colour). */
export function strawberryIcon(crop: Crop, css: (key: string) => string): string {
  const c = colours(crop);
  const leafs = leaves
    .map(
      ([x, y, rx, ry, turn], i) =>
        `<ellipse cx="${String(x)}" cy="${String(y)}" rx="${String(rx)}" ry="${String(ry)}" transform="rotate(${String(turn)} ${String(x)} ${String(y)})" fill="${css(i % 2 === 0 ? c.leaf : c.light)}"/>`,
    )
    .join('');
  const dots = seeds
    .map(
      ([x, y]) =>
        `<ellipse cx="${String(x)}" cy="${String(y)}" rx="1.3" ry="2" fill="${css(c.speck)}"/>`,
    )
    .join('');
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${body}" fill="${css(c.fruit)}"/><path d="${shade}" fill="${css(c.deep)}"/>${dots}<ellipse cx="20" cy="32" rx="3" ry="6" transform="rotate(25 20 32)" fill="#fff" opacity="0.45"/>${leafs}<path d="${stalk}" fill="${css(c.leaf)}"/></svg>`;
}

/** The picture drawn once on a canvas, its colours from `colour` (a palette name to a colour). */
export function strawberryTexture(crop: Crop, colour: (key: string) => number): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d');
  const c = colours(crop);
  const css = (key: string): string => `#${new THREE.Color(colour(key)).getHexString()}`;
  if (draw) {
    draw.scale(size / 64, size / 64);
    draw.fillStyle = css(c.fruit);
    draw.fill(new Path2D(body));
    draw.fillStyle = css(c.deep);
    draw.fill(new Path2D(shade));
    draw.fillStyle = css(c.speck);
    for (const [x, y] of seeds) {
      draw.beginPath();
      draw.ellipse(x, y, 1.3, 2, 0, 0, Math.PI * 2);
      draw.fill();
    }
    draw.beginPath();
    draw.ellipse(20, 32, 3, 6, (25 * Math.PI) / 180, 0, Math.PI * 2);
    draw.fillStyle = 'rgba(255, 255, 255, 0.45)';
    draw.fill();
    for (const [i, [x, y, rx, ry, turn]] of leaves.entries()) {
      draw.beginPath();
      draw.ellipse(x, y, rx, ry, (turn * Math.PI) / 180, 0, Math.PI * 2);
      draw.fillStyle = css(i % 2 === 0 ? c.leaf : c.light);
      draw.fill();
    }
    draw.fillStyle = css(c.leaf);
    draw.fill(new Path2D(stalk));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
