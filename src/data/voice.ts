import type { GameDataInput } from './schema';

// The voice: every line the game says. The words are placeholders (Brandon writes the real ones),
// and so are the sounds until his recordings land: till then the browser reads each line's words
// out in its speaker's voice (or, with no text-to-speech on the device, plays its soft chime).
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
  // Text-to-speech, the stand-in that says the words. Turn it off (back to the chimes) here.
  speech: {
    enabled: true,
    lang: 'en',
    // Voices differ by device: the names are the nicest of each kind on Apple (Aaron, Daniel,
    // Samantha), Windows and Edge (Microsoft ... Online), and Chrome (Google ...). Android names its
    // voices by language only, so there it's the phone's default voice, told apart by pitch and
    // rate. A first guess, to tune by ear.
    speakers: {
      // Dad: warm and natural, a touch slower than normal.
      narrator: {
        pitch: 1,
        rate: 0.95,
        volume: 1,
        voices: [
          'Aaron',
          'Microsoft Andrew Online',
          'Microsoft Guy Online',
          'Google UK English Male',
        ],
      },
      // The owl: lower and slower, a wise old teacher.
      owl: {
        pitch: 0.7,
        rate: 0.8,
        volume: 1,
        voices: ['Daniel', 'Microsoft Ryan Online', 'Google UK English Male'],
      },
      // A unicorn: higher and quicker, bubbly.
      unicorn: {
        pitch: 1.5,
        rate: 1.15,
        volume: 0.9,
        voices: ['Samantha', 'Microsoft Ana Online', 'Microsoft Aria Online', 'Google US English'],
      },
    },
  },
  // In priority order: when two moments come at once (the last heart that fills it with love), the
  // line higher up wins.
  lines: [
    // A unicorn goes up a level: its happy whinny (with a chime: levels.celebration.chime), then,
    // with the reward on it, Dad asks if she likes it (placeholders for Brandon to rewrite).
    {
      id: 'level-up',
      who: 'unicorn',
      words: 'Neigh-hee-hee! (a happy whinny)',
      on: 'levelUp',
      cooldownS: 0,
    },
    { id: 'keep-it', who: 'narrator', words: 'Do you like it?', on: 'offer', cooldownS: 0 },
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
