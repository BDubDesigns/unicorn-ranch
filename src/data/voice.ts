import type { GameDataInput } from './schema';

// The voice: every line the game says. The words are placeholders (Brandon writes the real ones),
// and so are the sounds until his recordings land: a line with no recorded file has the browser
// read its words out in its speaker's voice (or, with no text-to-speech on the device, its chime).
export const voice = {
  // The recordings ship inside the game (Brandon, Dec 9: not a bucket): a line's is the file
  // public/voice/<line id>.mp3, there or not (a list made as the game builds says which are, so a
  // missing one is never even asked for). mp3: it plays everywhere, the browsers Playwright tests
  // in too (m4a's AAC doesn't). A line with the hero's name is two files said one after the other:
  // the line without the name, and her name in the speaker's voice, public/voice/names/<speaker>-
  // <name>.mp3, `nameGapS` apart. The files load after the first tap; each is decoded as it's first
  // said, and only the last `keepDecoded` are kept decoded (a budget phone's memory).
  recordings: { dir: 'voice', names: 'names', ext: 'mp3', nameGapS: 0.05, keepDecoded: 6 },
  // Who says each speaker's lines, for the recording list (npm run voice:list).
  cast: { narrator: 'Dad', owl: 'The owl', unicorn: 'A unicorn' },
  // When each moment comes, in a few words, for the recording list.
  moments: {
    levelUp: 'A unicorn goes up a level (with a chime)',
    offer: 'After a level-up, Dad offers its reward (yes or no)',
    petHeart: 'A stroke gives the unicorn a heart',
    treat: 'She feeds a unicorn an apple from her hand',
    fullOfLove: 'A unicorn becomes full of love',
    unicornDrinks: 'A unicorn starts drinking at the trough',
    unicornEats: 'A unicorn starts eating at the manger',
    jobDone: 'A job up close is done (the ✓ pulses)',
    orchard: 'She gets to the orchard',
    joins: 'A wild unicorn hops the fence and joins her',
    wildArrives: 'A wild unicorn arrives at the fence',
    nameAsk: 'The naming card comes up (the first time the game opens)',
    name: 'She taps this name on the naming card',
    thirsty: 'A unicorn is thirsty (as it starts, then now and then)',
    hungry: 'A unicorn is hungry (as it starts, then now and then)',
    lonely: 'A unicorn wants petting (as it starts, then now and then)',
    messy: 'A unicorn wants brushing (as it starts, then now and then)',
    wantsApple: 'A wild unicorn at the fence asks for its favourite apple',
  },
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
    // Each unicorn in the herd in its own voice (the unicorn's above, with these changed), so she
    // can tell who's asking with her eyes shut: her first as the unicorn's, Midnight lower and
    // calmer (Brandon, Dec 8). A guess, to tune by ear; recordings of each come later.
    unicorns: {
      first: {},
      midnight: { pitch: 1.1, rate: 0.95 },
    },
  },
  // A unicorn asks for what it needs as the need starts (its bubble appearing), then again every
  // 40 s while it lasts; after asking, it says nothing more for 10 s (so a unicorn with three needs
  // doesn't reel them off); and only within 4 m of her (a few steps) or on the screen. First
  // guesses, for Brandon's feel test of how chatty it is.
  asking: { againS: 40, quietS: 10, nearM: 4 },
  // In priority order: when two moments come at once (the last heart that fills it with love), the
  // line higher up wins.
  lines: [
    // A unicorn goes up a level: its happy whinny (with a chime: levels.celebration.chime), then,
    // with the reward on it, Dad asks if she wants it, naming it, as a yes or no for ✓ and ✗ (each
    // rung's `ask` in levels.ts; Brandon, Dec 8: "Do you like it?" confused a kid).
    {
      id: 'level-up',
      who: 'unicorn',
      words: 'Neigh-hee-hee! (a happy whinny)',
      on: 'levelUp',
      cooldownS: 0,
    },
    {
      id: 'want-sparkles',
      who: 'narrator',
      words: 'Do you want sparkles?',
      on: 'offer',
      cooldownS: 0,
    },
    {
      id: 'want-gold-horn',
      who: 'narrator',
      words: 'Do you want to wear the gold horn?',
      on: 'offer',
      cooldownS: 0,
    },
    {
      id: 'want-shiny-mane',
      who: 'narrator',
      words: 'Do you want a shiny mane?',
      on: 'offer',
      cooldownS: 0,
    },
    {
      id: 'want-rainbow-horn',
      who: 'narrator',
      words: 'Do you want to wear the rainbow horn?',
      on: 'offer',
      cooldownS: 0,
    },
    {
      id: 'full-of-love',
      who: 'narrator',
      words: 'Your unicorn loves you!',
      on: 'fullOfLove',
      cooldownS: 30,
    },
    // The naming card: Dad asks as it comes up, then says each name she taps (naming.ts; the names
    // a draft for Brandon to swap for the family's list, and record, Dec 13).
    {
      id: 'name-ask',
      who: 'narrator',
      words: 'What will you call your unicorn?',
      on: 'nameAsk',
      cooldownS: 0,
    },
    { id: 'name-twinkle', who: 'narrator', words: 'Twinkle!', on: 'name', cooldownS: 0 },
    { id: 'name-sprinkles', who: 'narrator', words: 'Sprinkles!', on: 'name', cooldownS: 0 },
    { id: 'name-clover', who: 'narrator', words: 'Clover!', on: 'name', cooldownS: 0 },
    { id: 'name-daisy', who: 'narrator', words: 'Daisy!', on: 'name', cooldownS: 0 },
    { id: 'name-honey', who: 'narrator', words: 'Honey!', on: 'name', cooldownS: 0 },
    { id: 'name-marshmallow', who: 'narrator', words: 'Marshmallow!', on: 'name', cooldownS: 0 },
    { id: 'name-biscuit', who: 'narrator', words: 'Biscuit!', on: 'name', cooldownS: 0 },
    { id: 'name-juniper', who: 'narrator', words: 'Juniper!', on: 'name', cooldownS: 0 },
    { id: 'name-maple', who: 'narrator', words: 'Maple!', on: 'name', cooldownS: 0 },
    { id: 'name-pudding', who: 'narrator', words: 'Pudding!', on: 'name', cooldownS: 0 },
    { id: 'name-willow', who: 'narrator', words: 'Willow!', on: 'name', cooldownS: 0 },
    { id: 'name-pebble', who: 'narrator', words: 'Pebble!', on: 'name', cooldownS: 0 },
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
    // A unicorn asking for what it needs, its lines taking turns (Brandon, Dec 8). Below the rest,
    // so a moment that's just happened wins. The timing is `asking`'s (per unicorn and need), so
    // these have no cooldown of their own. {name} is the hero's, always first or last.
    { id: 'thirsty', who: 'unicorn', words: '{name}, I’m thirsty!', on: 'thirsty', cooldownS: 0 },
    {
      id: 'thirsty-water',
      who: 'unicorn',
      words: 'Can I have some water?',
      on: 'thirsty',
      cooldownS: 0,
    },
    {
      id: 'thirsty-drink',
      who: 'unicorn',
      words: 'I need a drink, {name}!',
      on: 'thirsty',
      cooldownS: 0,
    },
    { id: 'hungry', who: 'unicorn', words: 'I’m hungry, {name}!', on: 'hungry', cooldownS: 0 },
    {
      id: 'hungry-tummy',
      who: 'unicorn',
      words: 'My tummy is rumbling!',
      on: 'hungry',
      cooldownS: 0,
    },
    { id: 'hungry-hay', who: 'unicorn', words: 'Can I have some hay?', on: 'hungry', cooldownS: 0 },
    { id: 'lonely', who: 'unicorn', words: 'Come pet me!', on: 'lonely', cooldownS: 0 },
    {
      id: 'lonely-missed',
      who: 'unicorn',
      words: 'I missed you, {name}!',
      on: 'lonely',
      cooldownS: 0,
    },
    {
      id: 'lonely-cuddle',
      who: 'unicorn',
      words: '{name}, can I have a cuddle?',
      on: 'lonely',
      cooldownS: 0,
    },
    // Wanting a brush (Brandon's queue, Dec 8: "Can you brush me, Lara?").
    { id: 'messy', who: 'unicorn', words: 'Can you brush me, {name}?', on: 'messy', cooldownS: 0 },
    {
      id: 'messy-tangled',
      who: 'unicorn',
      words: 'My mane is all tangled!',
      on: 'messy',
      cooldownS: 0,
    },
    {
      id: 'messy-feel',
      who: 'unicorn',
      words: '{name}, I feel messy!',
      on: 'messy',
      cooldownS: 0,
    },
    // A wild one at the fence, asking for the apple it loves best (it doesn't know her name yet).
    {
      id: 'wants-red',
      who: 'unicorn',
      words: 'Do you have a red apple?',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'red',
    },
    {
      id: 'wants-red-favourite',
      who: 'unicorn',
      words: 'Red apples are my favourite!',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'red',
    },
  ],
} satisfies GameDataInput['voice'];
