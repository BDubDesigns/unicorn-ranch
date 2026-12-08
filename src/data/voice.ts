import type { GameDataInput } from './schema';

// The voice: every line the game says. The words are placeholders (Brandon writes the real ones),
// and so are the sounds until his recordings land: each speaker has its own soft chime till then.
export const voice = {
  // Where the recordings load from: one voice set per copy of the game (an R2 bucket, all rights
  // reserved, decided Dec 7). Empty: no recordings yet, so every line plays its placeholder.
  recordings: { base: '', ext: 'mp3' },
  gapS: 1.5,
  // A first guess at each speaker's chime, distinct enough to tell apart with eyes shut.
  placeholders: {
    // Dad: a soft doorbell "ding-dong" rising, like a music box (G5 to C6).
    narrator: {
      wave: 'sine',
      notes: [784, 1047],
      noteS: 0.22,
      attackS: 0.01,
      ringS: 0.6,
      bend: 1,
      volume: 0.25,
    },
    // The owl: two low, hollow hoots, each sagging a little (G4, E4).
    owl: {
      wave: 'triangle',
      notes: [392, 330],
      noteS: 0.3,
      attackS: 0.04,
      ringS: 0.4,
      bend: 0.92,
      volume: 0.3,
    },
    // A unicorn: a quick sparkly three-note chirp, each note sliding up (a tiny happy whinny).
    unicorn: {
      wave: 'sine',
      notes: [880, 1175, 1568],
      noteS: 0.09,
      attackS: 0.01,
      ringS: 0.25,
      bend: 1.25,
      volume: 0.2,
    },
  },
  // In priority order: when two moments come at once (the last heart that fills it with love), the
  // line higher up wins.
  lines: [
    {
      id: 'full-of-love',
      who: 'narrator',
      words: 'Your unicorn loves you!',
      on: 'fullOfLove',
      cooldownS: 30,
    },
    // A wild unicorn arrives at the fence: its name (a placeholder for Brandon to rewrite and record).
    {
      id: 'midnight-arrives',
      who: 'narrator',
      words: 'Look! It’s Midnight!',
      on: 'wildArrives',
      cooldownS: 0,
    },
    // A wild unicorn she's befriended hops the fence and joins (a placeholder for Brandon to rewrite).
    {
      id: 'new-friend',
      who: 'narrator',
      words: 'Midnight is your friend now!',
      on: 'joins',
      cooldownS: 0,
    },
    // Fed an apple from her hand (a first placeholder line, for Brandon to rewrite).
    { id: 'treat', who: 'unicorn', words: 'Crunch! Yum, an apple!', on: 'treat', cooldownS: 5 },
    {
      id: 'pet-heart',
      who: 'unicorn',
      words: 'Hee-hee! (a happy whinny)',
      on: 'petHeart',
      cooldownS: 10,
    },
    {
      id: 'drink',
      who: 'unicorn',
      words: 'Slurp! Yum, water!',
      on: 'unicornDrinks',
      cooldownS: 20,
    },
    { id: 'eat', who: 'unicorn', words: 'Yum, hay!', on: 'unicornEats', cooldownS: 20 },
    { id: 'good-job', who: 'narrator', words: 'Good job!', on: 'jobDone', cooldownS: 5 },
    { id: 'orchard', who: 'narrator', words: 'Here’s the orchard!', on: 'orchard', cooldownS: 30 },
  ],
} satisfies GameDataInput['voice'];
