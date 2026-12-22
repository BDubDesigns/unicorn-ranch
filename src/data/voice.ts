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
  // The owl's words and letter sounds (reading and spelling) are spliced on the same way, each
  // recorded once: public/voice/words/owl-cat.mp3, public/voice/sounds/owl-c.mp3.
  recordings: {
    dir: 'voice',
    names: 'names',
    words: 'words',
    sounds: 'sounds',
    ext: 'mp3',
    nameGapS: 0.05,
    keepDecoded: 6,
    // Loaded this many at a time after the first tap, in the background (a line said before its
    // file's in jumps the queue). All ~400 at once (the Kokoro voices, Dec 22) flooded the page as
    // she petted her unicorn: the care tests took 27 s on CI, not 18.
    loadAtOnce: 4,
    // Each unicorn in its own voice (queue 39; Brandon, Dec 13, "Yeah go for it"): a unicorn's
    // everyday lines (any unicorn's: "I'm thirsty!") are her first unicorn's recordings, and each
    // unicorn in `cast` records its own takes of them too (`thirsty.midnight.mp3`, its name clip
    // `names/unicorn-lara.midnight.mp3`), played when it says them. One with no takes of its own
    // (not cast, or not recorded yet) plays her first's, pitched to it (`pitched`: a foal at
    // `foal`; any other `share` of the way from her first's text-to-speech pitch to its own, within
    // `min` and `max`; speed and pitch move together), so every unicorn still sounds like itself.
    // Every wild unicorn has its own voice (Brandon, Dec 15: "they will all need to record their own
    // full lines for each unicorn so that all the lines sound the same including their wild unicorn
    // lines"). Who voices which is in Notion (Voice & Sound), never here.
    cast: ['midnight', 'cottonCandy', 'honeydrop', 'sunnysnap', 'berrybelle'],
    pitched: { share: 0.6, min: 0.8, max: 1.3, foal: 1.2 },
  },
  // Who says each speaker's lines, for the recording list (npm run voice:list).
  cast: { narrator: 'Dad', owl: 'John Owliver, the owl', unicorn: 'A unicorn' },
  // When each moment comes, in a few words, for the recording list.
  moments: {
    levelUp: 'A unicorn goes up a level (with a chime)',
    offer: 'After a level-up, Dad offers its reward (yes or no)',
    petHeart: 'A stroke gives the unicorn a heart',
    treat: 'She feeds a unicorn a treat from her hand (an apple, a carrot)',
    fullOfLove: 'A unicorn becomes full of love',
    unicornDrinks: 'A unicorn starts drinking at the trough',
    unicornEats: 'A unicorn starts eating at the manger',
    jobDone: 'A job up close is done (the ✓ pulses)',
    orchard: 'She gets to the orchard',
    joins: 'A wild unicorn hops the fence and joins her',
    wildArrives: 'A wild unicorn arrives at the fence',
    cropReady: 'Crops in the greenhouse are ready (its bubble pops up over the roof)',
    prize: 'A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it',
    nameAsk: 'The naming card comes up (the first time the game opens)',
    opening: 'The opening, first game only: each step as it comes, or a nudge if she waits',
    guide:
      'A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits',
    name: 'She taps this name on the naming card',
    restAsk: 'The "who goes to rest?" card comes up (three would be out on the ranch)',
    weddingAsk: 'She taps the wedding arch: the picker comes up (who will marry?)',
    wedding: 'The owl through a wedding: each line as its part starts',
    grownUp: 'A foal has grown up: the "All grown up!" card comes up',
    rainbow: 'The rain has cleared and a rainbow comes out behind the barn',
    photoName: 'A family photo opened big says the names under it (unicorns that came named)',
    thirsty: 'A unicorn is thirsty (as it starts, then now and then)',
    hungry: 'A unicorn is hungry (as it starts, then now and then)',
    lonely: 'A unicorn wants petting (as it starts, then now and then)',
    messy: 'A unicorn wants brushing (as it starts, then now and then)',
    wantsApple: 'A wild unicorn at the fence asks for its favourite treat (an apple, a carrot)',
    lessonHello: 'In class, she sits down at her desk',
    sumHave: 'A story sum starts: her apples pop onto her desk',
    sumMore: 'Adding: more apples pop up beside hers',
    sumHungry: 'Taking away: before her unicorn eats some',
    sumMunch: 'Her unicorn in class eats the apples',
    askAdd: 'The owl asks how many (adding)',
    askTake: 'The owl asks how many are left (taking away)',
    askSound: 'First sounds: the owl asks which picture starts with a sound',
    askRead: 'Reading: a word shows on her desk, and the owl asks which picture it is',
    askSpell: 'Spelling: a picture shows on her desk, and the owl asks her to spell it',
    sumRight: 'She taps the right number',
    wordRight: 'She taps the right picture, or spells the word',
    tryAgain: 'She taps a wrong number or picture, or drops a wrong letter',
    goldStar: 'The gold star at the end of a lesson',
    tapStar: 'She hasn’t tapped her gold star yet (once, a while after it comes)',
    anotherAsk:
      'Her sticker book shut after the gold star, the owl asks if she wants another lesson',
    lessonBye: 'She taps the door to leave class',
    letterSound: 'She touches a letter tile in spelling: its sound',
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
    // No line is this long: a browser that loses one mid-line never says it's over, and the owl's
    // beak would go on for ever.
    longestS: 8,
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
    // calmer (Brandon, Dec 8), Cotton Candy higher and quicker, the sweetest (Claude's pick: the
    // Christmas lists don't say), Honeydrop between them. Guesses, to tune by ear; recordings of each come later.
    unicorns: {
      first: {},
      midnight: { pitch: 1.1, rate: 0.95 },
      cottonCandy: { pitch: 1.8, rate: 1.2 },
      // Honeydrop sweet and a little slower, as honey pours (Claude's pick, a guess to tune by ear).
      honeydrop: { pitch: 1.65, rate: 1.0 },
      // Sunnysnap (queue 34): bright and bouncy, between the two (Claude's guess, to tune by ear).
      sunnysnap: { pitch: 1.5, rate: 1.12 },
      // Berrybelle (queue 35): sweet and bright, a little higher than Sunnysnap (Claude's guess, to
      // tune by ear).
      berrybelle: { pitch: 1.7, rate: 1.08 },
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
    // The owl's lessons (queue item 18): John Owliver, a warm British owl teacher with no sarcasm
    // and no backhanded praise (Brandon, Dec 9). Written plain, for Brandon to read in a British
    // accent; text-to-speech stand-ins till then. Said in the lesson's order (src/core/lesson.ts),
    // never held back by `gapS`; where a moment has several, they take turns. {n} is the number of
    // apples a line's about, and `one` its words for a single apple.
    {
      id: 'owl-hello',
      who: 'owl',
      words: 'Hoo-hoo! Welcome to class, {name}!',
      on: 'lessonHello',
      cooldownS: 0,
    },
    {
      id: 'owl-hello-again',
      who: 'owl',
      words: '{name}, how lovely to see you! Shall we count some apples?',
      on: 'lessonHello',
      cooldownS: 0,
      subject: 'maths',
    },
    {
      id: 'owl-hello-ready',
      who: 'owl',
      words: 'Hello, hello! Are you ready to count, {name}?',
      on: 'lessonHello',
      cooldownS: 0,
      subject: 'maths',
    },
    {
      id: 'owl-hello-words',
      who: 'owl',
      words: '{name}, how lovely to see you! Shall we read some words?',
      on: 'lessonHello',
      cooldownS: 0,
      subject: 'words',
    },
    {
      id: 'owl-hello-read',
      who: 'owl',
      words: 'Hello, hello! Are you ready to read, {name}?',
      on: 'lessonHello',
      cooldownS: 0,
      subject: 'words',
    },
    {
      id: 'owl-you-have',
      who: 'owl',
      words: 'You have {n} apples.',
      one: 'You have one apple.',
      on: 'sumHave',
      cooldownS: 0,
    },
    {
      id: 'owl-here-are',
      who: 'owl',
      words: 'Here are {n} apples.',
      one: 'Here is one apple.',
      on: 'sumHave',
      cooldownS: 0,
    },
    {
      id: 'owl-more',
      who: 'owl',
      words: 'And you get {n} more!',
      one: 'And you get one more!',
      on: 'sumMore',
      cooldownS: 0,
    },
    {
      id: 'owl-more-come',
      who: 'owl',
      words: 'Look, here come {n} more!',
      one: 'Look, here comes one more!',
      on: 'sumMore',
      cooldownS: 0,
    },
    {
      id: 'owl-hungry',
      who: 'owl',
      words: 'Oh! Your unicorn is hungry. It eats {n}.',
      one: 'Oh! Your unicorn is hungry. It eats one.',
      on: 'sumHungry',
      cooldownS: 0,
    },
    {
      id: 'owl-hungry-tummy',
      who: 'owl',
      words: 'Your unicorn’s tummy is rumbling. It eats {n}!',
      one: 'Your unicorn’s tummy is rumbling. It eats one!',
      on: 'sumHungry',
      cooldownS: 0,
    },
    // Her unicorn in class, eating the apples one at a time.
    { id: 'munch', who: 'unicorn', words: 'Munch, munch!', on: 'sumMunch', cooldownS: 0 },
    {
      id: 'owl-how-many',
      who: 'owl',
      words: 'How many apples is that altogether?',
      on: 'askAdd',
      cooldownS: 0,
    },
    {
      id: 'owl-how-many-now',
      who: 'owl',
      words: 'Now, how many apples are there?',
      on: 'askAdd',
      cooldownS: 0,
    },
    {
      id: 'owl-how-many-left',
      who: 'owl',
      words: 'How many apples are left?',
      on: 'askTake',
      cooldownS: 0,
    },
    {
      id: 'owl-left-now',
      who: 'owl',
      words: 'Let’s count. How many are left now?',
      on: 'askTake',
      cooldownS: 0,
    },
    // Words (queue item 19): he asks which picture starts with a sound ({sound}: the letter's
    // sound, school.words.sounds), which picture a word is (never saying it: she reads it), and
    // to spell a word ({word}); then names the word as she gets it. The word or sound always ends
    // the line: each is recorded once and spliced on, as her name is.
    {
      id: 'owl-starts-with',
      who: 'owl',
      words: 'Which one starts with {sound}?',
      on: 'askSound',
      cooldownS: 0,
    },
    {
      id: 'owl-find-sound',
      who: 'owl',
      words: 'Can you find the one that starts with {sound}?',
      on: 'askSound',
      cooldownS: 0,
    },
    {
      id: 'owl-read-word',
      who: 'owl',
      words: 'Can you read this word? Which picture is it?',
      on: 'askRead',
      cooldownS: 0,
    },
    {
      id: 'owl-what-says',
      who: 'owl',
      words: 'What does this word say? Tap its picture.',
      on: 'askRead',
      cooldownS: 0,
    },
    {
      id: 'owl-spell',
      who: 'owl',
      words: 'Can you spell {word}?',
      on: 'askSpell',
      cooldownS: 0,
    },
    {
      id: 'owl-spell-letters',
      who: 'owl',
      words: 'Pop the letters in to spell {word}!',
      on: 'askSpell',
      cooldownS: 0,
    },
    { id: 'owl-yes-word', who: 'owl', words: 'Yes! {word}!', on: 'wordRight', cooldownS: 0 },
    {
      id: 'owl-thats-word',
      who: 'owl',
      words: 'Well done, that’s {word}!',
      on: 'wordRight',
      cooldownS: 0,
    },
    {
      id: 'owl-brilliant-word',
      who: 'owl',
      words: 'Brilliant! It’s {word}!',
      on: 'wordRight',
      cooldownS: 0,
    },
    // A spelling tile she touches says its letter's sound, straight away (Claude's addition, in
    // the plan Brandon OK'd, Dec 10): in the owl's voice, the same recording as first sounds'.
    { id: 'letter-sound', who: 'owl', words: '{sound}', on: 'letterSound', cooldownS: 0 },
    { id: 'owl-well-done', who: 'owl', words: 'Well done!', on: 'sumRight', cooldownS: 0 },
    {
      id: 'owl-brilliant',
      who: 'owl',
      words: 'Brilliant counting!',
      on: 'sumRight',
      cooldownS: 0,
    },
    {
      id: 'owl-thats-it',
      who: 'owl',
      words: 'Yes, that’s it! Lovely.',
      on: 'sumRight',
      cooldownS: 0,
    },
    { id: 'owl-hooray', who: 'owl', words: 'Hoo-ray! Super!', on: 'sumRight', cooldownS: 0 },
    // A wrong tap: gentle, never a fail (Brandon's words, Dec 6).
    { id: 'owl-try-again', who: 'owl', words: 'Hoo, try again!', on: 'tryAgain', cooldownS: 0 },
    {
      id: 'owl-gold-star',
      who: 'owl',
      words: 'A gold star for you, {name}!',
      on: 'goldStar',
      cooldownS: 0,
    },
    {
      id: 'owl-star-work',
      who: 'owl',
      words: 'Wonderful work today. Here’s your gold star!',
      on: 'goldStar',
      cooldownS: 0,
    },
    // The gold star waits for her tap (it swoops into her sticker book): a nudge, once, if she hasn't.
    {
      id: 'owl-tap-star',
      who: 'owl',
      words: 'Tap your star, {name}!',
      on: 'tapStar',
      cooldownS: 0,
    },
    // After the gold star: another lesson (🔁) or out of the door (🚪)? She can't read yet, so
    // the owl asks out loud (Brandon, Dec 9).
    {
      id: 'owl-another',
      who: 'owl',
      words: 'Another lesson?',
      on: 'anotherAsk',
      cooldownS: 0,
    },
    {
      id: 'owl-one-more',
      who: 'owl',
      words: 'Hoo! Shall we do one more?',
      on: 'anotherAsk',
      cooldownS: 0,
    },
    {
      id: 'owl-goodbye',
      who: 'owl',
      words: 'Goodbye for now, {name}!',
      on: 'lessonBye',
      cooldownS: 0,
    },
    {
      id: 'owl-cheerio',
      who: 'owl',
      words: 'Cheerio! See you next time.',
      on: 'lessonBye',
      cooldownS: 0,
    },
    // A wild unicorn she's befriended hops the fence and joins (placeholders for Brandon to rewrite).
    // Above the level-up's whinny: her apples' hearts take a new friend up a level as she lands, and
    // Dad saying she's a friend now matters more than the whinny.
    {
      id: 'new-friend',
      who: 'narrator',
      words: 'Midnight is your friend now!',
      on: 'joins',
      cooldownS: 0,
      about: 'midnight',
    },
    {
      id: 'cotton-candy-friend',
      who: 'narrator',
      words: 'Cotton Candy is your friend now!',
      on: 'joins',
      cooldownS: 0,
      about: 'cottonCandy',
    },
    {
      id: 'honeydrop-friend',
      who: 'narrator',
      words: 'Honeydrop is your friend now!',
      on: 'joins',
      cooldownS: 0,
      about: 'honeydrop',
    },
    {
      id: 'sunnysnap-friend',
      who: 'narrator',
      words: 'Sunnysnap is your friend now!',
      on: 'joins',
      cooldownS: 0,
      about: 'sunnysnap',
    },
    {
      id: 'berrybelle-friend',
      who: 'narrator',
      words: 'Berrybelle is your friend now!',
      on: 'joins',
      cooldownS: 0,
      about: 'berrybelle',
    },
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
    // The opening, first game only (queue 31, opening.ts): her first unicorn says hello as she comes
    // in (Brandon, Dec 13: "Hello there Lara! Welcome to your new Unicorn Ranch!", in its voice,
    // Cassie's: two lines, as a name is spliced on only first or last; it took the place of Dad's
    // welcome, "Welcome to your ranch, {name}!", Dec 12). Then Dad walks her through her first pet
    // and her first care job, one step at a time, nudging if she waits (Claude's placeholder words,
    // for Brandon to rewrite and record; the pet's and the water's are his, Dec 13; the wheel is
    // pink, so his "red wheel" waits on his call). Her pet's praise is full-of-love's line, as any
    // time.
    {
      id: 'opening-hello',
      who: 'unicorn',
      words: 'Hello there, {name}!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-hello-ranch',
      who: 'unicorn',
      words: 'Welcome to your new Unicorn Ranch!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-tap',
      who: 'narrator',
      words: 'Tap your unicorn to say hello!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-tap-nudge',
      who: 'narrator',
      words: 'Tap your unicorn!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-pet',
      who: 'narrator',
      words: 'Now give her a pet! Rub her gently.',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-pet-nudge',
      who: 'narrator',
      words: 'Rub her to give her a pet!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-keep',
      who: 'narrator',
      words: 'Keep petting her until she sparkles!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-care',
      who: 'narrator',
      words: 'She’s thirsty! Let’s fill up her trough.',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-care-nudge',
      who: 'narrator',
      words: 'Tap the trough, and give her a drink!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-wheel',
      who: 'narrator',
      words: 'Spin the pink wheel to make the water go faster, or slower!',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-fill',
      who: 'narrator',
      words: 'Keep going! Fill it all the way to the top, so she can drink whenever she’s thirsty.',
      on: 'opening',
      cooldownS: 0,
    },
    {
      id: 'opening-praise',
      who: 'narrator',
      words: 'Well done! You’re a wonderful rancher, {name}!',
      on: 'opening',
      cooldownS: 0,
    },
    // First-time guides (queue 39, guides.ts): Dad names what to tap or do at each step of the
    // first hay and brushing (Claude's drafts, Dec 13, on the recording script for Brandon to
    // rewrite). Brushing's first nudge is the opening's "Tap your unicorn!". Each names the tool
    // and where it goes, never her finger (Brandon, Dec 13: "it says put your finger on the hay but
    // it's really way below the hay"): the fork is aimed above her finger, and a setting for that
    // is coming.
    {
      id: 'guide-hay',
      who: 'narrator',
      words: 'She’s hungry! Let’s give her some hay.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-nudge',
      who: 'narrator',
      words: 'Tap the manger to get some hay!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-scoop',
      who: 'narrator',
      words: 'Scoop up some hay from the pile with your fork!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-scoop-nudge',
      who: 'narrator',
      words: 'Scoop some hay with the fork!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-drop',
      who: 'narrator',
      words: 'Now carry it over the manger, and drop it in!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-drop-nudge',
      who: 'narrator',
      words: 'Carry the hay to the manger, and drop it in!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-more',
      who: 'narrator',
      words: 'Yay! Now get her some more!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-hay-praise',
      who: 'narrator',
      words: 'Yummy! She loves her hay. Good job, {name}!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-brush',
      who: 'narrator',
      words: 'Her mane is all tangled! Let’s brush her. Tap your unicorn!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-brush-pick',
      who: 'narrator',
      words: 'Tap the brush to pick it up!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-brush-pick-nudge',
      who: 'narrator',
      words: 'Tap the brush!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-brush-rub',
      who: 'narrator',
      words: 'Now brush her, back and forth, all over!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-brush-rub-nudge',
      who: 'narrator',
      words: 'Brush her back and forth!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-brush-praise',
      who: 'narrator',
      words: 'So smooth and shiny! Good job, {name}!',
      on: 'guide',
      cooldownS: 0,
    },
    // The buildings' invites (queue 40, `guides.invites`): Claude's drafts, Dec 13.
    {
      id: 'guide-school',
      who: 'narrator',
      words: 'That’s the school! Tap it, and learn with John Owliver.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-school-nudge',
      who: 'narrator',
      words: 'Tap the school!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-house',
      who: 'narrator',
      words: 'That’s your house! Tap it to go inside.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-house-nudge',
      who: 'narrator',
      words: 'Tap your house!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-greenhouse',
      who: 'narrator',
      words: 'That’s the greenhouse! Tap it to go inside.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-greenhouse-nudge',
      who: 'narrator',
      words: 'Tap the greenhouse!',
      on: 'guide',
      cooldownS: 0,
    },
    // First-time guides for the places (queue 40, src/data/guides.ts `places`): Claude's drafts,
    // Dec 13, on the recording script for Brandon to rewrite. (The strawberry's waits for the
    // strawberries, queue 35.)
    {
      id: 'guide-orchard',
      who: 'narrator',
      words: 'Here’s the orchard! Tap the apple tree.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-orchard-nudge',
      who: 'narrator',
      words: 'Tap the apple tree!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-apples',
      who: 'narrator',
      words: 'Tap an apple to pick it, or give the tree a shake!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-apples-nudge',
      who: 'narrator',
      words: 'Tap an apple!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-apples-basket',
      who: 'narrator',
      words: 'Into your basket! Unicorns love apples.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-tree-water',
      who: 'narrator',
      words: 'The tree is thirsty! Tap the tap, and water its roots.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-tree-water-nudge',
      who: 'narrator',
      words: 'Tap the tap, by the tree!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-tree-hose',
      who: 'narrator',
      words: 'Spin the pink wheel, and point the water at the roots!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-plant',
      who: 'narrator',
      words: 'You’ve got a seed! Tap a dirt patch to plant it.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-dig',
      who: 'narrator',
      words: 'Tap the shovel, and swipe down to dig a hole!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-dig-nudge',
      who: 'narrator',
      words: 'Swipe down in the dirt to dig!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-seed',
      who: 'narrator',
      words: 'Now drop your seed in the hole!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-cover',
      who: 'narrator',
      words: 'Push the dirt back in with your finger!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-plant-water',
      who: 'narrator',
      words: 'It needs a drink to grow! Water it with the hose.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-plant-praise',
      who: 'narrator',
      words: 'Well done! Now watch it grow into a tree!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-seed',
      who: 'narrator',
      words: 'Drag a seed from the basket into the dirt!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-seed-nudge',
      who: 'narrator',
      words: 'Drag a seed into the dirt!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-can',
      who: 'narrator',
      words: 'Now drag the watering can over it, to give it a drink!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-can-nudge',
      who: 'narrator',
      words: 'Drag the watering can over your seed!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-grow',
      who: 'narrator',
      words: 'Now it will grow! Come back when it’s ready.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-carrot',
      who: 'narrator',
      words: 'Pull up a carrot by its leaves!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-berry',
      who: 'narrator',
      words: 'Tap a strawberry to pick it!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-gh-berry-nudge',
      who: 'narrator',
      words: 'Tap a red strawberry on the plant!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-mirror',
      who: 'narrator',
      words: 'Tap the mirror to try on new hair and shirts!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-mirror-nudge',
      who: 'narrator',
      words: 'Tap the mirror!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-wear',
      who: 'narrator',
      words: 'Tap one to try it on!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-door',
      who: 'narrator',
      words: 'Tap the door when you want to go back out!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-book',
      who: 'narrator',
      words: 'Your sticker book! Pick a sticker.',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-book-nudge',
      who: 'narrator',
      words: 'Tap a sticker!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-sticker',
      who: 'narrator',
      words: 'Now drag it onto the page, anywhere you like!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-sticker-nudge',
      who: 'narrator',
      words: 'Drag your sticker onto the page!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-row',
      who: 'narrator',
      words: 'Fill the row with stickers to win a prize!',
      on: 'guide',
      cooldownS: 0,
    },
    // Her first prize box (queue 42): pull its ribbon (the ✓'s line, "A prize for you! Tap the tick
    // to keep it!", went: Dad names the prize instead, and the ✓ glows).
    {
      id: 'guide-ribbon',
      who: 'narrator',
      words: 'A present for you! Pull the ribbon to open it!',
      on: 'guide',
      cooldownS: 0,
    },
    {
      id: 'guide-ribbon-nudge',
      who: 'narrator',
      words: 'Pull the ribbon!',
      on: 'guide',
      cooldownS: 0,
    },
    // Dad names every prize as it comes out of its box (queue 42; Brandon, Dec 14: "it seems like
    // she didn't earn anything"): one prize's line (`prize: 'seed:green'`) above its kind's
    // (`prize: 'hair'`). A crop's seeds since queue 41. Text-to-speech till Brandon records them.
    {
      id: 'prize-green-seed',
      who: 'narrator',
      words: 'A green apple seed! Let’s plant it in the orchard!',
      on: 'prize',
      prize: 'seed:green',
      cooldownS: 0,
    },
    {
      id: 'prize-golden-seed',
      who: 'narrator',
      words: 'A golden apple seed! Let’s plant it in the orchard!',
      on: 'prize',
      prize: 'seed:golden',
      cooldownS: 0,
    },
    {
      id: 'prize-carrot-seeds',
      who: 'narrator',
      words: 'Carrot seeds! Let’s plant them in the greenhouse!',
      on: 'prize',
      prize: 'crop:carrot',
      cooldownS: 0,
    },
    {
      id: 'prize-strawberry-seeds',
      who: 'narrator',
      words: 'Strawberry seeds! Let’s plant them in the greenhouse!',
      on: 'prize',
      prize: 'crop:strawberry',
      cooldownS: 0,
    },
    {
      id: 'prize-hair',
      who: 'narrator',
      words: 'A new hairstyle! Try it on at your mirror!',
      on: 'prize',
      prize: 'hair',
      cooldownS: 0,
    },
    {
      id: 'prize-shirt',
      who: 'narrator',
      words: 'A new shirt! Try it on at your mirror!',
      on: 'prize',
      prize: 'shirt',
      cooldownS: 0,
    },
    // (A sticker book row after the list: a random everyday one, `stickers.prizesAfter`.)
    {
      id: 'prize-umbrella',
      who: 'narrator',
      words: 'A new umbrella! Try it at your mirror!',
      on: 'prize',
      prize: 'umbrella',
      cooldownS: 0,
    },
    // The "who goes to rest?" card (queue 10): Dad asks which goes in, and what to do (she can't
    // read the card). A stand-in for Brandon to rewrite and record.
    {
      id: 'rest-ask',
      who: 'narrator',
      words: 'Which unicorn would like a rest in the barn? Tap one!',
      on: 'restAsk',
      cooldownS: 0,
    },
    // The wedding (queue 24): Dad asks who's getting married as the arch's picker comes up; the
    // owl marries them. Stand-ins for the recordings, the owl's warm and plain (and British).
    {
      id: 'wed-ask',
      who: 'narrator',
      words: 'Who would like to get married? Tap two unicorns!',
      on: 'weddingAsk',
      cooldownS: 0,
    },
    // The opening (Brandon's idea, wording approved Dec 10): her teacher slipping into habit, and
    // laughing at his own joke. `wedding.joke` says whether every wedding gets it or her first.
    {
      id: 'owl-wed-joke',
      who: 'owl',
      words: 'Dearly B-students… hoo-hoo-hoo! I mean, dearly beloved…',
      on: 'wedding',
      cooldownS: 0,
    },
    {
      id: 'owl-wed-dearly',
      who: 'owl',
      words: 'Dearly beloved… we are gathered here for a very happy day!',
      on: 'wedding',
      cooldownS: 0,
    },
    {
      id: 'owl-wed-garland',
      who: 'owl',
      words: 'The flower garland, please, {name}!',
      on: 'wedding',
      cooldownS: 0,
    },
    {
      id: 'owl-wed-nuzzle',
      who: 'owl',
      words: 'You may now… nuzzle!',
      on: 'wedding',
      cooldownS: 0,
    },
    // Family can't marry (Brandon's words, Dec 9). The names aren't in the line: a recorded line
    // can only have a name spliced on at its start or end; the portraits show who.
    {
      id: 'owl-wed-parent',
      who: 'owl',
      words: 'Ah! That’s a mummy and her foal. Family can’t marry… but they can be best friends!',
      on: 'wedding',
      cooldownS: 0,
    },
    {
      id: 'owl-wed-sibling',
      who: 'owl',
      words: 'Ah! Those two are sisters. Family can’t marry… but they can be best friends!',
      on: 'wedding',
      cooldownS: 0,
    },
    {
      id: 'owl-wed-few',
      who: 'owl',
      words: 'A wedding needs two unicorns. Come back when you’ve made a new friend!',
      on: 'wedding',
      cooldownS: 0,
    },
    // The family photo (Brandon, Dec 11): the owl calls the new family together for it, after the
    // foal's named; and in the picker, a tap on one who's married already (no names: the partner's
    // picture shows who).
    {
      id: 'owl-wed-snap',
      who: 'owl',
      words: 'Everyone together for a photo! Big smiles!',
      on: 'wedding',
      cooldownS: 0,
    },
    {
      id: 'owl-wed-married',
      who: 'owl',
      words: 'Already married!',
      on: 'wedding',
      cooldownS: 0,
    },
    // Growing up (queue 26): a stand-in for Dad's recording.
    { id: 'grown-up', who: 'narrator', words: 'All grown up!', on: 'grownUp', cooldownS: 0 },
    // Dad, as the rainbow comes out after a shower (weather.ts).
    { id: 'rainbow', who: 'narrator', words: 'Look, a rainbow!', on: 'rainbow', cooldownS: 0 },
    { id: 'name-moontwinkle', who: 'narrator', words: 'Moontwinkle!', on: 'name', cooldownS: 0 },
    { id: 'name-sprinkles', who: 'narrator', words: 'Sprinkles!', on: 'name', cooldownS: 0 },
    { id: 'name-marshmallow', who: 'narrator', words: 'Marshmallow!', on: 'name', cooldownS: 0 },
    { id: 'name-sugarplum', who: 'narrator', words: 'Sugarplum!', on: 'name', cooldownS: 0 },
    { id: 'name-glitterbean', who: 'narrator', words: 'Glitterbean!', on: 'name', cooldownS: 0 },
    { id: 'name-snowdrop', who: 'narrator', words: 'Snowdrop!', on: 'name', cooldownS: 0 },
    { id: 'name-buttercup', who: 'narrator', words: 'Buttercup!', on: 'name', cooldownS: 0 },
    { id: 'name-bubblegum', who: 'narrator', words: 'Bubblegum!', on: 'name', cooldownS: 0 },
    {
      id: 'name-snickerdoodle',
      who: 'narrator',
      words: 'Snickerdoodle!',
      on: 'name',
      cooldownS: 0,
    },
    { id: 'name-jellybean', who: 'narrator', words: 'Jellybean!', on: 'name', cooldownS: 0 },
    { id: 'name-dewdrop', who: 'narrator', words: 'Dewdrop!', on: 'name', cooldownS: 0 },
    { id: 'name-peppermint', who: 'narrator', words: 'Peppermint!', on: 'name', cooldownS: 0 },
    // The names of unicorns that came with their own (photos.names), said under a family photo.
    { id: 'name-midnight', who: 'narrator', words: 'Midnight!', on: 'photoName', cooldownS: 0 },
    {
      id: 'name-cotton-candy',
      who: 'narrator',
      words: 'Cotton Candy!',
      on: 'photoName',
      cooldownS: 0,
    },
    { id: 'name-honeydrop', who: 'narrator', words: 'Honeydrop!', on: 'photoName', cooldownS: 0 },
    { id: 'name-sunnysnap', who: 'narrator', words: 'Sunnysnap!', on: 'photoName', cooldownS: 0 },
    { id: 'name-berrybelle', who: 'narrator', words: 'Berrybelle!', on: 'photoName', cooldownS: 0 },
    // A wild unicorn arrives at the fence: its name (placeholders for Brandon to rewrite and record).
    {
      id: 'midnight-arrives',
      who: 'narrator',
      words: 'Look! It’s Midnight!',
      on: 'wildArrives',
      cooldownS: 0,
      about: 'midnight',
    },
    {
      id: 'cotton-candy-arrives',
      who: 'narrator',
      words: 'Look! It’s Cotton Candy!',
      on: 'wildArrives',
      cooldownS: 0,
      about: 'cottonCandy',
    },
    {
      id: 'honeydrop-arrives',
      who: 'narrator',
      words: 'Look! It’s Honeydrop!',
      on: 'wildArrives',
      cooldownS: 0,
      about: 'honeydrop',
    },
    {
      id: 'sunnysnap-arrives',
      who: 'narrator',
      words: 'Look! It’s Sunnysnap!',
      on: 'wildArrives',
      cooldownS: 0,
      about: 'sunnysnap',
    },
    {
      id: 'berrybelle-arrives',
      who: 'narrator',
      words: 'Look! It’s Berrybelle!',
      on: 'wildArrives',
      cooldownS: 0,
      about: 'berrybelle',
    },
    // Fed a carrot (queue 34): before the apple's line, which says any other treat (`fed`: only
    // when what she fed was this).
    {
      id: 'treat-carrot',
      who: 'unicorn',
      words: 'Crunch! Yum, a carrot!',
      on: 'treat',
      cooldownS: 5,
      fed: 'carrot',
    },
    // Fed a strawberry (queue 35).
    {
      id: 'treat-strawberry',
      who: 'unicorn',
      words: 'Mmm! A juicy strawberry!',
      on: 'treat',
      cooldownS: 5,
      fed: 'strawberry',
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
    {
      id: 'wants-green',
      who: 'unicorn',
      words: 'Do you have a green apple?',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'green',
    },
    {
      id: 'wants-green-favourite',
      who: 'unicorn',
      words: 'Green apples are my favourite!',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'green',
    },
    {
      id: 'wants-golden',
      who: 'unicorn',
      words: 'Do you have a golden apple?',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'golden',
    },
    {
      id: 'wants-golden-favourite',
      who: 'unicorn',
      words: 'Golden apples are my favourite!',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'golden',
    },
    // Sunnysnap at the fence, asking for a carrot (queue 34).
    {
      id: 'wants-carrot',
      who: 'unicorn',
      words: 'Do you have a carrot?',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'carrot',
    },
    {
      id: 'wants-carrot-favourite',
      who: 'unicorn',
      words: 'Carrots are my favourite!',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'carrot',
    },
    // Berrybelle at the fence, asking for a strawberry (queue 35).
    {
      id: 'wants-strawberry',
      who: 'unicorn',
      words: 'Do you have a strawberry?',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'strawberry',
    },
    {
      id: 'wants-strawberry-favourite',
      who: 'unicorn',
      words: 'Strawberries are my favourite!',
      on: 'wantsApple',
      cooldownS: 0,
      likes: 'strawberry',
    },
    // Dad, when a crop's first are ready in the greenhouse (its bubble pops up over the roof): the
    // carrots (queue 34), the strawberries (queue 35; `crop`: only when it's that crop that's ready).
    {
      id: 'carrots-ready',
      who: 'narrator',
      words: 'The carrots are ready!',
      on: 'cropReady',
      cooldownS: 30,
      crop: 'carrot',
    },
    {
      id: 'strawberries-ready',
      who: 'narrator',
      words: 'The strawberries are ready!',
      on: 'cropReady',
      cooldownS: 30,
      crop: 'strawberry',
    },
  ],
} satisfies GameDataInput['voice'];
