import * as THREE from 'three';
import type { GameData } from '../data';
import type { Parts } from './parts';

/**
 * A strawberry jar (queue 35): the tall terracotta pot strawberries grow in, with cupped pockets
 * round its sides, so the bushes read apart from the carrots' wooden bed (Brandon, Dec 12: "some
 * sort of something to differentiate"). Turned on a wheel: a narrow foot, a round belly, drawn in
 * to a neck and out again to a rolled lip; its pockets little cups standing out of its belly, dark
 * inside; its soil `jar.soil` below its lip. Added to `parts` with its foot at `at` (x, z) on the floor.
 */
export function addJar(
  parts: Parts,
  at: readonly [number, number],
  height: number,
  jar: GameData['greenhouse']['jar'],
  soil: string,
  mirrored = false,
): void {
  const { mouth, pocket, soil: soilDown } = jar;
  const outline = jarOutline(height, jar);
  const body = new THREE.LatheGeometry(
    outline.map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  );
  parts.add(body, jar.colour, [at[0], 0, at[1]]);
  parts.add(new THREE.CircleGeometry(mouth * 0.97, 20).rotateX(-Math.PI / 2), soil, [
    at[0],
    height - soilDown,
    at[1],
  ]);
  // Its pockets: a cup standing out of the belly, its open top dark, turned to face out.
  for (const { deg, up } of jar.pockets) {
    const a = ((mirrored ? -deg : deg) * Math.PI) / 180;
    const y = height * up;
    const r = surface(outline, y) + pocket * 0.12;
    const x = at[0] + Math.sin(a) * r;
    const z = at[1] + Math.cos(a) * r;
    // (Its own frame turned so +z points out from the jar.)
    const out = (forward: number, rise: number): [number, number, number] => [
      x + Math.sin(a) * forward,
      y + rise,
      z + Math.cos(a) * forward,
    ];
    // (Each tilted back a little to open upward, then turned to face out: +z out from the jar.)
    const tilt = -(Math.PI / 2 - 0.35);
    parts.add(
      new THREE.SphereGeometry(pocket / 2, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
        .scale(1, 1.1, 0.8)
        .rotateY(a),
      jar.colour,
      out(0, pocket * 0.18),
    );
    parts.add(
      new THREE.TorusGeometry(pocket * 0.42, pocket * 0.09, 6, 14)
        .scale(1, 0.8, 1)
        .rotateX(tilt)
        .rotateY(a),
      jar.colour,
      out(pocket * 0.04, pocket * 0.2),
    );
    parts.add(
      new THREE.CircleGeometry(pocket * 0.38, 14).scale(1, 0.8, 1).rotateX(tilt).rotateY(a),
      jar.deep,
      out(pocket * 0.04, pocket * 0.22),
    );
  }
}

/**
 * Where each of a jar's pockets holds its plant (queue 35; Brandon, Dec 13: a strawberry in each
 * pocket): the middle of its open top, from the jar's foot (x, y, z: y up from the floor, z toward
 * the camera), and `turn`, the way it faces out (radians round from facing the camera); `mirrored`,
 * its pockets on the other sides (see `jar.mirrorRows`).
 */
export function jarPockets(
  height: number,
  jar: GameData['greenhouse']['jar'],
  mirrored = false,
): { at: [number, number, number]; turn: number }[] {
  const outline = jarOutline(height, jar);
  return jar.pockets.map(({ deg, up }) => {
    const turn = ((mirrored ? -deg : deg) * Math.PI) / 180;
    const r = surface(outline, height * up) + jar.pocket * 0.16;
    return {
      at: [Math.sin(turn) * r, height * up + jar.pocket * 0.22, Math.cos(turn) * r],
      turn,
    };
  });
}

/** A jar's outline from its foot up, then over its lip and down inside to its soil (radius, y). */
function jarOutline(height: number, jar: GameData['greenhouse']['jar']): [number, number][] {
  const { radius, foot, mouth, lip, soil } = jar;
  return [
    [0, 0],
    [foot, 0],
    [foot * 1.06, height * 0.06],
    [radius * 0.92, height * 0.28],
    [radius, height * 0.48],
    [radius * 0.94, height * 0.66],
    [mouth * 1.02, height * 0.84],
    [mouth * 0.98, height * 0.9],
    [mouth + lip * 0.7, height * 0.93],
    [mouth + lip, height - lip * 0.5],
    [mouth + lip * 0.6, height],
    [mouth, height - lip * 0.2],
    [mouth * 0.97, height - soil],
  ];
}

/** How far out a turned outline is at height `y` (its radius there). */
function surface(outline: readonly [number, number][], y: number): number {
  for (let i = 1; i < outline.length; i++) {
    const [r0, y0] = outline[i - 1] ?? [0, 0];
    const [r1, y1] = outline[i] ?? [0, 0];
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return outline[outline.length - 1]?.[0] ?? 0;
}
