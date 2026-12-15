import type { GameData } from '../data';

/**
 * Her settings (the ⚙️ card, queues 43 and 44), kept on this device apart from the save: starting
 * over, restoring a backup or a save version bump never touches them.
 *
 * `aim`: how far above her finger every tool lands, as a multiple of the shared distance
 * (`settings.aim.share` of the screen's height): 0 is off (direct tap: things land right under her
 * finger), 1 the default, up to `settings.aim.most`.
 *
 * `music`, `sounds`, `voices`: her three volume sliders (0 silent to 1 full, the default), each for
 * its own sounds (audio/mixer.ts).
 */
export interface Settings {
  aim: number;
  music: number;
  sounds: number;
  voices: number;
}

/** Her three volume sliders. */
export const volumes = ['music', 'sounds', 'voices'] as const;
export type Volume = (typeof volumes)[number];

/** Every tool that lands above her finger: each reads the one shared distance (queue 43). */
export const aimTools = [
  'apple',
  'treeSeed',
  'shovel',
  'fork',
  'hose',
  'brush',
  'seed',
  'can',
] as const;
export type AimTool = (typeof aimTools)[number];

/** A fresh device's settings: the defaults. */
export function defaultSettings(): Settings {
  return { aim: 1, music: 1, sounds: 1, voices: 1 };
}

/** A volume snapped to its slider's steps and kept within 0 to 1. */
export function stepVolume(value: number, data: GameData): number {
  const { step } = data.settings.volume;
  if (!Number.isFinite(value)) return 1;
  const steps = Math.round(Math.min(1, Math.max(0, value)) / step);
  return Math.min(1, Math.round(steps * step * 1e6) / 1e6);
}

/** Her three volumes (0 to 1 each), for the mixer. */
export function volumeLevels(settings: Settings): Record<Volume, number> {
  return { music: settings.music, sounds: settings.sounds, voices: settings.voices };
}

/** The aim snapped to the slider's steps and kept within it (0 to `most`). */
export function stepAim(value: number, data: GameData): number {
  const { most, step } = data.settings.aim;
  if (!Number.isFinite(value)) return 1;
  const steps = Math.round(Math.min(most, Math.max(0, value)) / step);
  // (Rounded off, so 3 steps of 0.1 reads 0.3, not 0.30000000000000004.)
  return Math.round(steps * step * 1e6) / 1e6;
}

/** Whether the aim is off: things land right under her finger (a ring shows where). */
export function aimOff(settings: Settings): boolean {
  return settings.aim === 0;
}

/** The share of the screen's height above her finger where things land now. */
export function aimShare(settings: Settings, data: GameData): number {
  return data.settings.aim.share * settings.aim;
}

/**
 * How far above her finger (CSS px) a tool lands on a screen `heightPx` tall. Every tool asks this
 * (the `tool` is only for the reader and the tests: none has a distance of its own any more).
 */
export function landingPx(
  _tool: AimTool,
  heightPx: number,
  settings: Settings,
  data: GameData,
): number {
  return aimShare(settings, data) * heightPx;
}

/**
 * The kept settings read back: each one that's missing or doesn't fit (not a number, out of
 * range) falls back to its default on its own, and is named in `problems` to be logged. A setting
 * is never worth throwing the others away for, and an older device's settings carry on as new ones
 * are added (queue 44's volumes).
 */
export function fromSettings(
  text: string | null,
  data: GameData,
): { settings: Settings; problems: string[] } {
  const settings = defaultSettings();
  const problems: string[] = [];
  if (text === null) return { settings, problems };
  let kept: unknown;
  try {
    kept = JSON.parse(text);
  } catch {
    return { settings, problems: ['not JSON'] };
  }
  if (typeof kept !== 'object' || kept === null || Array.isArray(kept)) {
    return { settings, problems: ['not an object'] };
  }
  const record = kept as Record<string, unknown>;
  const aim = record['aim'];
  if (aim !== undefined) {
    if (typeof aim === 'number' && aim >= 0 && aim <= data.settings.aim.most) {
      settings.aim = stepAim(aim, data);
    } else problems.push('aim');
  }
  for (const volume of volumes) {
    const level = record[volume];
    if (level === undefined) continue;
    if (typeof level === 'number' && level >= 0 && level <= 1) {
      settings[volume] = stepVolume(level, data);
    } else problems.push(volume);
  }
  return { settings, problems };
}

/** The settings as kept in the browser's storage. */
export function toSettings(settings: Settings): string {
  return JSON.stringify(settings);
}
