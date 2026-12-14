import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Sounds, hoofLevel, nudge } from '../src/audio/sounds';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

// The sound pass (queue 37): the game's recorded sounds and the ranch's music, all CC0, every
// sound and volume in src/data/sounds.ts.

const data = loadGameData();
const { sounds } = data;
const shipped = new Set(readdirSync(join(import.meta.dirname, '..', 'public', sounds.dir)));

describe('the sounds shipped', () => {
  it('are every file a sound plays, and the music, and nothing else (but their credits)', () => {
    const wanted = new Set([
      ...Object.values(sounds.samples).flatMap((s) => s.files.map((f) => `${f}.${sounds.ext}`)),
      `${sounds.music.file}.${sounds.ext}`,
    ]);
    for (const file of wanted) expect(shipped.has(file), file).toBe(true);
    expect([...shipped].filter((file) => !wanted.has(file))).toEqual(['CREDITS.md']);
  });

  it('are credited, every one', async () => {
    const { readFileSync } = await import('node:fs');
    const credits = readFileSync(
      join(import.meta.dirname, '..', 'public', sounds.dir, 'CREDITS.md'),
      'utf8',
    );
    expect(credits).toContain('CC0');
    for (const file of shipped) {
      if (file === 'CREDITS.md') continue;
      const name = file.replace(/\.mp3$/, '');
      const numbered = name.replace(/-\d$/, '');
      expect(credits.includes(`\`${name}\``) || credits.includes(`\`${numbered}-1\``), name).toBe(
        true,
      );
    }
  });
});

describe('the stand-ins', () => {
  it('each name the recorded sound that replaces it', () => {
    const named: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') {
        for (const [key, inner] of Object.entries(value)) {
          if (key === 'sample' && typeof inner === 'string') named.push(inner);
          else walk(inner);
        }
      }
    };
    walk({ ...data, sounds: null });
    // Doors (four buildings, three sounds each), the foal's squeak, the photo's click, a letter,
    // the gold star, the sticker book's three, the level-up.
    expect(named.length).toBeGreaterThanOrEqual(21);
    for (const name of named) expect(sounds.samples[name], name).toBeDefined();
    expect(data.levels.celebration.chime.sample).toBe('levelUp');
    expect(data.stable.door.sounds.open.sample).toBe('doorOpen');
  });

  it('fail loudly naming a sound there isn’t', () => {
    const foals = { ...rawGameData.foals, squeak: { ...rawGameData.foals.squeak, sample: 'moo' } };
    expect(() => parseGameData({ ...rawGameData, foals })).toThrow(/No sound "moo"/);
    const on = { ...rawGameData.sounds.on, pick: 'crunch' };
    expect(() => parseGameData({ ...rawGameData, sounds: { ...rawGameData.sounds, on } })).toThrow(
      /No sound "crunch"/,
    );
  });
});

describe('playing them', () => {
  it('nudges a sound’s pitch in a fixed pattern, never past its `vary`', () => {
    const turns = Array.from({ length: 20 }, (_, i) => nudge(i));
    for (const n of turns) expect(Math.abs(n)).toBeLessThanOrEqual(1);
    expect(turns.slice(0, 7)).toEqual(turns.slice(7, 14));
    expect(new Set(turns).size).toBeGreaterThan(3);
  });

  it('hears hooves near her, quieter further off, a foal’s lighter, none past `nearM`', () => {
    const { nearM, foal } = sounds.hooves;
    expect(hoofLevel(0, nearM, false, foal)).toBe(1);
    expect(hoofLevel(nearM / 2, nearM, false, foal)).toBeCloseTo(0.5);
    expect(hoofLevel(nearM / 2, nearM, true, foal)).toBeCloseTo(0.5 * foal);
    expect(hoofLevel(nearM + 1, nearM, false, foal)).toBe(0);
  });

  it('plays nothing till the first tap, so a stand-in plays instead', () => {
    const player = new Sounds(data, '/');
    expect(player.ready('doorOpen')).toBe(false);
    expect(player.play('doorOpen')).toBe(false);
    expect(player.music).toBe(false);
  });

  it('keeps the music well under the title song, and ducks it under the voice', () => {
    expect(sounds.music.volume).toBeLessThan(0.5);
    expect(sounds.music.duck).toBeLessThan(1);
  });
});
