import { describe, expect, it } from 'vitest';
import { channels, Mixer, routes, type Bus, type MixContext } from '../src/audio/mixer';

/** A stand-in audio context: its gains, and what each connects to. */
function fakeContext(): MixContext & { made: Bus[] } {
  const made: Bus[] = [];
  const destination = { name: 'speakers' };
  return {
    destination,
    made,
    createGain: () => {
      const bus = {
        gain: { value: 1 },
        to: null as unknown,
        connect(d: never) {
          bus.to = d;
          return d;
        },
      };
      made.push(bus);
      return bus;
    },
  };
}

describe('the mixer (queue 44)', () => {
  it('puts every kind of sound on its own slider', () => {
    expect(routes.titleSong).toBe('music');
    expect(routes.ranchMusic).toBe('music');
    for (const kind of ['sample', 'chime', 'rustle', 'creak'] as const) {
      expect(routes[kind]).toBe('sounds');
    }
    // Text-to-speech is a voice too.
    for (const kind of ['recording', 'lineChime', 'speech'] as const) {
      expect(routes[kind]).toBe('voices');
    }
  });

  it('makes one bus a channel for each audio context, straight to its speakers', () => {
    const mixer = new Mixer(1);
    const context = fakeContext();
    const music = mixer.bus(context, 'ranchMusic');
    expect(mixer.bus(context, 'titleSong')).toBe(music);
    expect(mixer.bus(context, 'sample')).not.toBe(music);
    expect(context.made).toHaveLength(channels.length);
    for (const bus of context.made) {
      expect((bus as unknown as { to: unknown }).to).toBe(context.destination);
    }
    // The title's song has its own context: its own buses, at the same levels.
    const song = fakeContext();
    mixer.bus(song, 'titleSong');
    expect(song.made).toHaveLength(channels.length);
  });

  // Each slider changes only its own sounds.
  for (const channel of channels) {
    it(`${channel}: its slider changes its own sounds and nothing else`, () => {
      const mixer = new Mixer(1);
      const contexts = [fakeContext(), fakeContext()];
      const kinds = Object.keys(routes) as (keyof typeof routes)[];
      const before = contexts.flatMap((c) => kinds.map((k) => mixer.bus(c, k).gain.value));
      mixer.set({ music: 1, sounds: 1, voices: 1, [channel]: 0.25 });
      contexts.forEach((context, c) => {
        kinds.forEach((kind, k) => {
          const now = mixer.bus(context, kind).gain.value;
          const was = before[c * kinds.length + k];
          if (routes[kind] === channel) expect(now).toBeCloseTo(0.25);
          else expect(now).toBe(was);
        });
      });
      expect(mixer.level(channel)).toBe(0.25);
    });
  }

  it('hears a level along its curve, off at 0 and full at 1', () => {
    const mixer = new Mixer(2);
    mixer.set({ music: 0.5, sounds: 0, voices: 1 });
    expect(mixer.gain('music')).toBeCloseTo(0.25);
    expect(mixer.gain('sounds')).toBe(0);
    expect(mixer.gain('voices')).toBe(1);
    // A bus made after the levels were set starts at them.
    const context = fakeContext();
    expect(mixer.bus(context, 'ranchMusic').gain.value).toBeCloseTo(0.25);
  });
});
