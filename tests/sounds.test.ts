import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Sounds, fillRate, hoofLevel, nudge } from '../src/audio/sounds';
import { seedPlots } from '../src/core/orchard';
import { newGame, sprayOn, type GameState } from '../src/core/state';
import type { Point } from '../src/core/walk';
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

describe('the hose’s water, by what it lands on', () => {
  // Brandon, Dec 13: "it sounds the same whether it's hitting water or grass or whatever. It should
  // sound like water hitting water when it's filling the trough ... And then when full it sounds
  // different maybe deeper or something".
  const game = newGame(data);
  const trough = data.ranch.spots.trough.at;
  const roots = data.ranch.spots.tree.at;
  const plot = seedPlots(data)[0];
  if (!plot) throw new Error('No seed plot');
  const far: Point = [trough[0] + 3, trough[1] + 3];
  const atTrough = (share: number): GameState => ({ ...game, watering: true, trough: share });
  const atTap: GameState = { ...game, hosing: true };

  it('is the trough’s water while it fills, full once it is, grass beside it', () => {
    expect(sprayOn(atTrough(0.4), trough, data)).toBe('water');
    expect(sprayOn(atTrough(1), trough, data)).toBe('full');
    expect(sprayOn(atTrough(0.4), far, data)).toBe('grass');
    expect(sprayOn(atTrough(0.4), null, data)).toBe('grass');
  });

  it('is soil at the orchard’s tap, on the tree’s roots or a plot, and grass elsewhere', () => {
    expect(sprayOn(atTap, roots, data)).toBe('soil');
    expect(sprayOn(atTap, plot, data)).toBe('soil');
    expect(sprayOn(atTap, far, data)).toBe('grass');
    // The trough's hose waters no tree: the same spot there is the grass.
    expect(sprayOn(atTrough(0.4), roots, data)).toBe('grass');
  });

  it('names a recorded loop for each, every one different', () => {
    const { hose, overflow } = sounds.loops;
    const names = [...Object.values(hose), overflow];
    for (const name of names) expect(sounds.samples[name], name).toBeDefined();
    expect(new Set(names.map((n) => sounds.samples[n]?.files[0])).size).toBe(names.length);
  });

  it('rises in pitch as the trough fills, faster near the top, never past `filling.to`', () => {
    const { filling } = sounds.loops;
    const rates = [0, 0.25, 0.5, 0.75, 1].map((s) => fillRate(s, filling));
    expect(rates[0]).toBe(filling.from);
    expect(rates[4]).toBeCloseTo(filling.to);
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThan(rates[i - 1] ?? 0);
    // The last quarter rises more than the first.
    expect((rates[4] ?? 0) - (rates[3] ?? 0)).toBeGreaterThan((rates[1] ?? 0) - (rates[0] ?? 0));
    expect(fillRate(2, filling)).toBeCloseTo(filling.to);
  });

  it('plays a held loop at its rate, gliding to a new one, and says which are running', async () => {
    const sources: { file: unknown; loop: boolean; rate: { value: number } }[] = [];
    const param = (): { value: number; setTargetAtTime: (v: number) => void } => {
      const p = {
        value: 1,
        setValueAtTime: () => undefined,
        linearRampToValueAtTime: () => undefined,
        cancelScheduledValues: () => undefined,
        setTargetAtTime: (v: number) => {
          p.value = v;
        },
      };
      return p;
    };
    const context = {
      state: 'running',
      currentTime: 0,
      destination: {},
      createGain: () => ({ gain: param(), connect: (n: unknown) => n }),
      createBufferSource: () => {
        const source = {
          buffer: null as unknown,
          loop: false,
          playbackRate: param(),
          connect: (n: unknown) => n,
          start: () =>
            sources.push({ file: source.buffer, loop: source.loop, rate: source.playbackRate }),
          stop: () => undefined,
        };
        return source;
      },
      decodeAudioData: (bytes: ArrayBuffer) => Promise.resolve({ bytes }),
    };
    const player = new Sounds(data, '/', () => Promise.resolve(new ArrayBuffer(8)));
    player.start(context as unknown as AudioContext);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { hose, filling } = sounds.loops;
    player.hold(hose.water, false, fillRate(0.2, filling));
    expect(player.holding(hose.water)).toBe(true);
    expect(player.holding(hose.grass)).toBe(false);
    expect(sources[0]?.loop).toBe(true);
    expect(sources[0]?.rate.value).toBeCloseTo(fillRate(0.2, filling));
    // Held on as it fills: the same loop, gliding up.
    player.hold(hose.water, false, fillRate(0.9, filling));
    expect(sources).toHaveLength(1);
    expect(sources[0]?.rate.value).toBeCloseTo(fillRate(0.9, filling));
  });
});

describe('the water’s data', () => {
  it('fails loudly on a trough that falls in pitch as it fills, or a sound there isn’t', () => {
    const loops = (change: object): unknown => ({
      ...rawGameData,
      sounds: { ...rawGameData.sounds, loops: { ...rawGameData.sounds.loops, ...change } },
    });
    const { filling, hose } = rawGameData.sounds.loops;
    expect(() => parseGameData(loops({ filling: { ...filling, to: filling.from / 2 } }))).toThrow(
      /sounds\.loops\.filling\.to/,
    );
    expect(() => parseGameData(loops({ hose: { ...hose, full: 'gurgle' } }))).toThrow(
      /sounds\.loops\.hose\.full/,
    );
  });
});
