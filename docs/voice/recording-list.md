# Recording list

Every voice line in the game, made from `src/data/voice.ts` by `npm run voice:list` (don't edit it by hand). Each recording is a file in `public/voice/`, named as below: an mp3 file, mono. A line with no file is read out by the browser's text-to-speech until it has one, so record them in any order.

Where a line says (name), leave the name out, with a short pause where it goes: Lara's name is its own file in the same voice (Names, at the end), spliced on as it plays. Lines that end in (word) or (sound) work the same way: record the line without it, and each word and letter sound once (Words and Letter sounds, at the end). Notes in brackets are for whoever records the line.

## How to record

1. On the laptop, in the repo: `npm run voice:record`. A page opens in the browser (it works with no internet).
2. Pick who's at the mic. Each person records only their own voice's lines. It starts at the first line with no takes yet.
3. A quiet room: no TV, no fridge or fan humming, windows shut, phones on silent. Soft things round you (a sofa, curtains) stop the echo.
4. Sit a hand's width from the mic, a little off to one side (so "p" and "b" don't pop), and keep that distance for every line.
5. Say the big words as the character, with feeling. A note in brackets says how. "⏸ name" means leave the name out, with a short pause where it goes.
6. Press the big button (or Space), wait a moment, say the line, wait a moment, press it again. Two takes a line, then it moves on. Play a take back, and Redo it if it was off.
7. Watch the meter. "Too loud" in red: move back a little and redo it. "A bit quiet": lean in.
8. Stop whenever you like: next time it picks up at the first line without both takes. Skip and Back move around the list.
9. Afterwards, each voice's Pick takes (or `npm run voice:pick`): play both takes and choose one. It's trimmed, evened out to the same loudness as every other line, and put in the game (a ✓ below).

The raw takes (WAV, with a note of each beside it) are kept beside the repo, in `unicorn-ranch-assets/voice-raw/`, never in the game.

## Dad

| File                         | Who | Words                                                                                | When it plays                                                                                            | Recorded |
| ---------------------------- | --- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | -------- |
| `new-friend.mp3`             | Dad | Midnight is your friend now!                                                         | A wild unicorn hops the fence and joins her (Midnight)                                                   |          |
| `cotton-candy-friend.mp3`    | Dad | Cotton Candy is your friend now!                                                     | A wild unicorn hops the fence and joins her (Cotton Candy)                                               |          |
| `honeydrop-friend.mp3`       | Dad | Honeydrop is your friend now!                                                        | A wild unicorn hops the fence and joins her (Honeydrop)                                                  |          |
| `sunnysnap-friend.mp3`       | Dad | Sunnysnap is your friend now!                                                        | A wild unicorn hops the fence and joins her (Sunnysnap)                                                  |          |
| `berrybelle-friend.mp3`      | Dad | Berrybelle is your friend now!                                                       | A wild unicorn hops the fence and joins her (Berrybelle)                                                 |          |
| `want-sparkles.mp3`          | Dad | Do you want sparkles?                                                                | After a level-up, Dad offers its reward (yes or no)                                                      |          |
| `want-gold-horn.mp3`         | Dad | Do you want to wear the gold horn?                                                   | After a level-up, Dad offers its reward (yes or no)                                                      |          |
| `want-shiny-mane.mp3`        | Dad | Do you want a shiny mane?                                                            | After a level-up, Dad offers its reward (yes or no)                                                      |          |
| `want-rainbow-horn.mp3`      | Dad | Do you want to wear the rainbow horn?                                                | After a level-up, Dad offers its reward (yes or no)                                                      |          |
| `full-of-love.mp3`           | Dad | Your unicorn loves you!                                                              | A unicorn becomes full of love                                                                           |          |
| `name-ask.mp3`               | Dad | What will you call your unicorn?                                                     | The naming card comes up (the first time the game opens)                                                 |          |
| `opening-tap.mp3`            | Dad | Tap your unicorn to say hello!                                                       | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-tap-nudge.mp3`      | Dad | Tap your unicorn!                                                                    | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-pet.mp3`            | Dad | Now give her a pet! Rub her gently.                                                  | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-pet-nudge.mp3`      | Dad | Rub her to give her a pet!                                                           | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-keep.mp3`           | Dad | Keep petting her until she sparkles!                                                 | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-care.mp3`           | Dad | She’s thirsty! Let’s fill up her trough.                                             | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-care-nudge.mp3`     | Dad | Tap the trough, and give her a drink!                                                | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-wheel.mp3`          | Dad | Spin the pink wheel to make the water go faster, or slower!                          | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-fill.mp3`           | Dad | Keep going! Fill it all the way to the top, so she can drink whenever she’s thirsty. | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `opening-praise.mp3`         | Dad | Well done! You’re a wonderful rancher, (name)!                                       | The opening, first game only: each step as it comes, or a nudge if she waits                             |          |
| `guide-hay.mp3`              | Dad | She’s hungry! Let’s give her some hay.                                               | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-nudge.mp3`        | Dad | Tap the manger to get some hay!                                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-scoop.mp3`        | Dad | Scoop up some hay from the pile with your fork!                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-scoop-nudge.mp3`  | Dad | Scoop some hay with the fork!                                                        | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-drop.mp3`         | Dad | Now carry it over the manger, and drop it in!                                        | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-drop-nudge.mp3`   | Dad | Carry the hay to the manger, and drop it in!                                         | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-more.mp3`         | Dad | Yay! Now get her some more!                                                          | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-hay-praise.mp3`       | Dad | Yummy! She loves her hay. Good job, (name)!                                          | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-brush.mp3`            | Dad | Her mane is all tangled! Let’s brush her. Tap your unicorn!                          | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-brush-pick.mp3`       | Dad | Tap the brush to pick it up!                                                         | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-brush-pick-nudge.mp3` | Dad | Tap the brush!                                                                       | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-brush-rub.mp3`        | Dad | Now brush her, back and forth, all over!                                             | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-brush-rub-nudge.mp3`  | Dad | Brush her back and forth!                                                            | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-brush-praise.mp3`     | Dad | So smooth and shiny! Good job, (name)!                                               | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-school.mp3`           | Dad | That’s the school! Tap it, and learn with John Owliver.                              | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-school-nudge.mp3`     | Dad | Tap the school!                                                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-house.mp3`            | Dad | That’s your house! Tap it to go inside.                                              | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-house-nudge.mp3`      | Dad | Tap your house!                                                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-greenhouse.mp3`       | Dad | That’s the greenhouse! Tap it to go inside.                                          | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-greenhouse-nudge.mp3` | Dad | Tap the greenhouse!                                                                  | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-orchard.mp3`          | Dad | Here’s the orchard! Tap the apple tree.                                              | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-orchard-nudge.mp3`    | Dad | Tap the apple tree!                                                                  | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-apples.mp3`           | Dad | Tap an apple to pick it, or give the tree a shake!                                   | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-apples-nudge.mp3`     | Dad | Tap an apple!                                                                        | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-apples-basket.mp3`    | Dad | Into your basket! Unicorns love apples.                                              | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-tree-water.mp3`       | Dad | The tree is thirsty! Tap the tap, and water its roots.                               | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-tree-water-nudge.mp3` | Dad | Tap the tap, by the tree!                                                            | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-tree-hose.mp3`        | Dad | Spin the pink wheel, and point the water at the roots!                               | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-plant.mp3`            | Dad | You’ve got a seed! Tap a dirt patch to plant it.                                     | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-dig.mp3`              | Dad | Tap the shovel, and swipe down to dig a hole!                                        | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-dig-nudge.mp3`        | Dad | Swipe down in the dirt to dig!                                                       | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-seed.mp3`             | Dad | Now drop your seed in the hole!                                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-cover.mp3`            | Dad | Push the dirt back in with your finger!                                              | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-plant-water.mp3`      | Dad | It needs a drink to grow! Water it with the hose.                                    | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-plant-praise.mp3`     | Dad | Well done! Now watch it grow into a tree!                                            | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-seed.mp3`          | Dad | Drag a seed from the basket into the dirt!                                           | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-seed-nudge.mp3`    | Dad | Drag a seed into the dirt!                                                           | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-can.mp3`           | Dad | Now drag the watering can over it, to give it a drink!                               | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-can-nudge.mp3`     | Dad | Drag the watering can over your seed!                                                | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-grow.mp3`          | Dad | Now it will grow! Come back when it’s ready.                                         | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-carrot.mp3`        | Dad | Pull up a carrot by its leaves!                                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-berry.mp3`         | Dad | Tap a strawberry to pick it!                                                         | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-gh-berry-nudge.mp3`   | Dad | Tap a red strawberry on the plant!                                                   | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-mirror.mp3`           | Dad | Tap the mirror to try on new hair and shirts!                                        | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-mirror-nudge.mp3`     | Dad | Tap the mirror!                                                                      | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-wear.mp3`             | Dad | Tap one to try it on!                                                                | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-door.mp3`             | Dad | Tap the door when you want to go back out!                                           | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-book.mp3`             | Dad | Your sticker book! Pick a sticker.                                                   | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-book-nudge.mp3`       | Dad | Tap a sticker!                                                                       | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-sticker.mp3`          | Dad | Now drag it onto the page, anywhere you like!                                        | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-sticker-nudge.mp3`    | Dad | Drag your sticker onto the page!                                                     | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-row.mp3`              | Dad | Fill the row with stickers to win a prize!                                           | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-ribbon.mp3`           | Dad | A present for you! Pull the ribbon to open it!                                       | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `guide-ribbon-nudge.mp3`     | Dad | Pull the ribbon!                                                                     | A first-time guide (hay, brushing, a place’s first time): each step as it comes, or a nudge if she waits |          |
| `prize-green-seed.mp3`       | Dad | A green apple seed! Let’s plant it in the orchard!                                   | A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it                    |          |
| `prize-golden-seed.mp3`      | Dad | A golden apple seed! Let’s plant it in the orchard!                                  | A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it                    |          |
| `prize-carrot-seeds.mp3`     | Dad | Carrot seeds! Let’s plant them in the greenhouse!                                    | A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it                    |          |
| `prize-strawberry-seeds.mp3` | Dad | Strawberry seeds! Let’s plant them in the greenhouse!                                | A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it                    |          |
| `prize-hair.mp3`             | Dad | A new hairstyle! Try it on at your mirror!                                           | A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it                    |          |
| `prize-shirt.mp3`            | Dad | A new shirt! Try it on at your mirror!                                               | A sticker book row’s prize comes out of its box (she pulled the ribbon): Dad names it                    |          |
| `rest-ask.mp3`               | Dad | Which unicorn would like a rest in the barn? Tap one!                                | The "who goes to rest?" card comes up (three would be out on the ranch)                                  |          |
| `wed-ask.mp3`                | Dad | Who would like to get married? Tap two unicorns!                                     | She taps the wedding arch: the picker comes up (who will marry?)                                         |          |
| `grown-up.mp3`               | Dad | All grown up!                                                                        | A foal has grown up: the "All grown up!" card comes up                                                   |          |
| `rainbow.mp3`                | Dad | Look, a rainbow!                                                                     | The rain has cleared and a rainbow comes out behind the barn                                             |          |
| `name-moontwinkle.mp3`       | Dad | Moontwinkle!                                                                         | She taps this name on the naming card                                                                    |          |
| `name-sprinkles.mp3`         | Dad | Sprinkles!                                                                           | She taps this name on the naming card                                                                    |          |
| `name-marshmallow.mp3`       | Dad | Marshmallow!                                                                         | She taps this name on the naming card                                                                    |          |
| `name-sugarplum.mp3`         | Dad | Sugarplum!                                                                           | She taps this name on the naming card                                                                    |          |
| `name-glitterbean.mp3`       | Dad | Glitterbean!                                                                         | She taps this name on the naming card                                                                    |          |
| `name-snowdrop.mp3`          | Dad | Snowdrop!                                                                            | She taps this name on the naming card                                                                    |          |
| `name-buttercup.mp3`         | Dad | Buttercup!                                                                           | She taps this name on the naming card                                                                    |          |
| `name-bubblegum.mp3`         | Dad | Bubblegum!                                                                           | She taps this name on the naming card                                                                    |          |
| `name-snickerdoodle.mp3`     | Dad | Snickerdoodle!                                                                       | She taps this name on the naming card                                                                    |          |
| `name-jellybean.mp3`         | Dad | Jellybean!                                                                           | She taps this name on the naming card                                                                    |          |
| `name-dewdrop.mp3`           | Dad | Dewdrop!                                                                             | She taps this name on the naming card                                                                    |          |
| `name-peppermint.mp3`        | Dad | Peppermint!                                                                          | She taps this name on the naming card                                                                    |          |
| `name-midnight.mp3`          | Dad | Midnight!                                                                            | A family photo opened big says the names under it (unicorns that came named)                             |          |
| `name-cotton-candy.mp3`      | Dad | Cotton Candy!                                                                        | A family photo opened big says the names under it (unicorns that came named)                             |          |
| `name-honeydrop.mp3`         | Dad | Honeydrop!                                                                           | A family photo opened big says the names under it (unicorns that came named)                             |          |
| `name-sunnysnap.mp3`         | Dad | Sunnysnap!                                                                           | A family photo opened big says the names under it (unicorns that came named)                             |          |
| `name-berrybelle.mp3`        | Dad | Berrybelle!                                                                          | A family photo opened big says the names under it (unicorns that came named)                             |          |
| `midnight-arrives.mp3`       | Dad | Look! It’s Midnight!                                                                 | A wild unicorn arrives at the fence (Midnight)                                                           |          |
| `cotton-candy-arrives.mp3`   | Dad | Look! It’s Cotton Candy!                                                             | A wild unicorn arrives at the fence (Cotton Candy)                                                       |          |
| `honeydrop-arrives.mp3`      | Dad | Look! It’s Honeydrop!                                                                | A wild unicorn arrives at the fence (Honeydrop)                                                          |          |
| `sunnysnap-arrives.mp3`      | Dad | Look! It’s Sunnysnap!                                                                | A wild unicorn arrives at the fence (Sunnysnap)                                                          |          |
| `berrybelle-arrives.mp3`     | Dad | Look! It’s Berrybelle!                                                               | A wild unicorn arrives at the fence (Berrybelle)                                                         |          |
| `good-job.mp3`               | Dad | Good job!                                                                            | A job up close is done (the ✓ pulses)                                                                    |          |
| `orchard.mp3`                | Dad | Here’s the orchard!                                                                  | She gets to the orchard                                                                                  |          |
| `carrots-ready.mp3`          | Dad | The carrots are ready!                                                               | Crops in the greenhouse are ready (its bubble pops up over the roof)                                     |          |
| `strawberries-ready.mp3`     | Dad | The strawberries are ready!                                                          | Crops in the greenhouse are ready (its bubble pops up over the roof)                                     |          |

## John Owliver, the owl

| File                      | Who                   | Words                                                                              | When it plays                                                                       | Recorded |
| ------------------------- | --------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------- |
| `owl-hello.mp3`           | John Owliver, the owl | Hoo-hoo! Welcome to class, (name)!                                                 | In class, she sits down at her desk                                                 |          |
| `owl-hello-again.mp3`     | John Owliver, the owl | (name), how lovely to see you! Shall we count some apples?                         | In class, she sits down at her desk                                                 |          |
| `owl-hello-ready.mp3`     | John Owliver, the owl | Hello, hello! Are you ready to count, (name)?                                      | In class, she sits down at her desk                                                 |          |
| `owl-hello-words.mp3`     | John Owliver, the owl | (name), how lovely to see you! Shall we read some words?                           | In class, she sits down at her desk                                                 |          |
| `owl-hello-read.mp3`      | John Owliver, the owl | Hello, hello! Are you ready to read, (name)?                                       | In class, she sits down at her desk                                                 |          |
| `owl-you-have-1.mp3`      | John Owliver, the owl | You have one apple.                                                                | A story sum starts: her apples pop onto her desk (1)                                |          |
| `owl-you-have-2.mp3`      | John Owliver, the owl | You have 2 apples.                                                                 | A story sum starts: her apples pop onto her desk (2)                                |          |
| `owl-you-have-3.mp3`      | John Owliver, the owl | You have 3 apples.                                                                 | A story sum starts: her apples pop onto her desk (3)                                |          |
| `owl-you-have-4.mp3`      | John Owliver, the owl | You have 4 apples.                                                                 | A story sum starts: her apples pop onto her desk (4)                                |          |
| `owl-you-have-5.mp3`      | John Owliver, the owl | You have 5 apples.                                                                 | A story sum starts: her apples pop onto her desk (5)                                |          |
| `owl-you-have-6.mp3`      | John Owliver, the owl | You have 6 apples.                                                                 | A story sum starts: her apples pop onto her desk (6)                                |          |
| `owl-you-have-7.mp3`      | John Owliver, the owl | You have 7 apples.                                                                 | A story sum starts: her apples pop onto her desk (7)                                |          |
| `owl-you-have-8.mp3`      | John Owliver, the owl | You have 8 apples.                                                                 | A story sum starts: her apples pop onto her desk (8)                                |          |
| `owl-you-have-9.mp3`      | John Owliver, the owl | You have 9 apples.                                                                 | A story sum starts: her apples pop onto her desk (9)                                |          |
| `owl-you-have-10.mp3`     | John Owliver, the owl | You have 10 apples.                                                                | A story sum starts: her apples pop onto her desk (10)                               |          |
| `owl-here-are-1.mp3`      | John Owliver, the owl | Here is one apple.                                                                 | A story sum starts: her apples pop onto her desk (1)                                |          |
| `owl-here-are-2.mp3`      | John Owliver, the owl | Here are 2 apples.                                                                 | A story sum starts: her apples pop onto her desk (2)                                |          |
| `owl-here-are-3.mp3`      | John Owliver, the owl | Here are 3 apples.                                                                 | A story sum starts: her apples pop onto her desk (3)                                |          |
| `owl-here-are-4.mp3`      | John Owliver, the owl | Here are 4 apples.                                                                 | A story sum starts: her apples pop onto her desk (4)                                |          |
| `owl-here-are-5.mp3`      | John Owliver, the owl | Here are 5 apples.                                                                 | A story sum starts: her apples pop onto her desk (5)                                |          |
| `owl-here-are-6.mp3`      | John Owliver, the owl | Here are 6 apples.                                                                 | A story sum starts: her apples pop onto her desk (6)                                |          |
| `owl-here-are-7.mp3`      | John Owliver, the owl | Here are 7 apples.                                                                 | A story sum starts: her apples pop onto her desk (7)                                |          |
| `owl-here-are-8.mp3`      | John Owliver, the owl | Here are 8 apples.                                                                 | A story sum starts: her apples pop onto her desk (8)                                |          |
| `owl-here-are-9.mp3`      | John Owliver, the owl | Here are 9 apples.                                                                 | A story sum starts: her apples pop onto her desk (9)                                |          |
| `owl-here-are-10.mp3`     | John Owliver, the owl | Here are 10 apples.                                                                | A story sum starts: her apples pop onto her desk (10)                               |          |
| `owl-more-1.mp3`          | John Owliver, the owl | And you get one more!                                                              | Adding: more apples pop up beside hers (1)                                          |          |
| `owl-more-2.mp3`          | John Owliver, the owl | And you get 2 more!                                                                | Adding: more apples pop up beside hers (2)                                          |          |
| `owl-more-3.mp3`          | John Owliver, the owl | And you get 3 more!                                                                | Adding: more apples pop up beside hers (3)                                          |          |
| `owl-more-4.mp3`          | John Owliver, the owl | And you get 4 more!                                                                | Adding: more apples pop up beside hers (4)                                          |          |
| `owl-more-5.mp3`          | John Owliver, the owl | And you get 5 more!                                                                | Adding: more apples pop up beside hers (5)                                          |          |
| `owl-more-6.mp3`          | John Owliver, the owl | And you get 6 more!                                                                | Adding: more apples pop up beside hers (6)                                          |          |
| `owl-more-7.mp3`          | John Owliver, the owl | And you get 7 more!                                                                | Adding: more apples pop up beside hers (7)                                          |          |
| `owl-more-8.mp3`          | John Owliver, the owl | And you get 8 more!                                                                | Adding: more apples pop up beside hers (8)                                          |          |
| `owl-more-9.mp3`          | John Owliver, the owl | And you get 9 more!                                                                | Adding: more apples pop up beside hers (9)                                          |          |
| `owl-more-10.mp3`         | John Owliver, the owl | And you get 10 more!                                                               | Adding: more apples pop up beside hers (10)                                         |          |
| `owl-more-come-1.mp3`     | John Owliver, the owl | Look, here comes one more!                                                         | Adding: more apples pop up beside hers (1)                                          |          |
| `owl-more-come-2.mp3`     | John Owliver, the owl | Look, here come 2 more!                                                            | Adding: more apples pop up beside hers (2)                                          |          |
| `owl-more-come-3.mp3`     | John Owliver, the owl | Look, here come 3 more!                                                            | Adding: more apples pop up beside hers (3)                                          |          |
| `owl-more-come-4.mp3`     | John Owliver, the owl | Look, here come 4 more!                                                            | Adding: more apples pop up beside hers (4)                                          |          |
| `owl-more-come-5.mp3`     | John Owliver, the owl | Look, here come 5 more!                                                            | Adding: more apples pop up beside hers (5)                                          |          |
| `owl-more-come-6.mp3`     | John Owliver, the owl | Look, here come 6 more!                                                            | Adding: more apples pop up beside hers (6)                                          |          |
| `owl-more-come-7.mp3`     | John Owliver, the owl | Look, here come 7 more!                                                            | Adding: more apples pop up beside hers (7)                                          |          |
| `owl-more-come-8.mp3`     | John Owliver, the owl | Look, here come 8 more!                                                            | Adding: more apples pop up beside hers (8)                                          |          |
| `owl-more-come-9.mp3`     | John Owliver, the owl | Look, here come 9 more!                                                            | Adding: more apples pop up beside hers (9)                                          |          |
| `owl-more-come-10.mp3`    | John Owliver, the owl | Look, here come 10 more!                                                           | Adding: more apples pop up beside hers (10)                                         |          |
| `owl-hungry-1.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats one.                                           | Taking away: before her unicorn eats some (1)                                       |          |
| `owl-hungry-2.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 2.                                             | Taking away: before her unicorn eats some (2)                                       |          |
| `owl-hungry-3.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 3.                                             | Taking away: before her unicorn eats some (3)                                       |          |
| `owl-hungry-4.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 4.                                             | Taking away: before her unicorn eats some (4)                                       |          |
| `owl-hungry-5.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 5.                                             | Taking away: before her unicorn eats some (5)                                       |          |
| `owl-hungry-6.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 6.                                             | Taking away: before her unicorn eats some (6)                                       |          |
| `owl-hungry-7.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 7.                                             | Taking away: before her unicorn eats some (7)                                       |          |
| `owl-hungry-8.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 8.                                             | Taking away: before her unicorn eats some (8)                                       |          |
| `owl-hungry-9.mp3`        | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 9.                                             | Taking away: before her unicorn eats some (9)                                       |          |
| `owl-hungry-10.mp3`       | John Owliver, the owl | Oh! Your unicorn is hungry. It eats 10.                                            | Taking away: before her unicorn eats some (10)                                      |          |
| `owl-hungry-tummy-1.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats one!                                     | Taking away: before her unicorn eats some (1)                                       |          |
| `owl-hungry-tummy-2.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 2!                                       | Taking away: before her unicorn eats some (2)                                       |          |
| `owl-hungry-tummy-3.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 3!                                       | Taking away: before her unicorn eats some (3)                                       |          |
| `owl-hungry-tummy-4.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 4!                                       | Taking away: before her unicorn eats some (4)                                       |          |
| `owl-hungry-tummy-5.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 5!                                       | Taking away: before her unicorn eats some (5)                                       |          |
| `owl-hungry-tummy-6.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 6!                                       | Taking away: before her unicorn eats some (6)                                       |          |
| `owl-hungry-tummy-7.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 7!                                       | Taking away: before her unicorn eats some (7)                                       |          |
| `owl-hungry-tummy-8.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 8!                                       | Taking away: before her unicorn eats some (8)                                       |          |
| `owl-hungry-tummy-9.mp3`  | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 9!                                       | Taking away: before her unicorn eats some (9)                                       |          |
| `owl-hungry-tummy-10.mp3` | John Owliver, the owl | Your unicorn’s tummy is rumbling. It eats 10!                                      | Taking away: before her unicorn eats some (10)                                      |          |
| `owl-how-many.mp3`        | John Owliver, the owl | How many apples is that altogether?                                                | The owl asks how many (adding)                                                      |          |
| `owl-how-many-now.mp3`    | John Owliver, the owl | Now, how many apples are there?                                                    | The owl asks how many (adding)                                                      |          |
| `owl-how-many-left.mp3`   | John Owliver, the owl | How many apples are left?                                                          | The owl asks how many are left (taking away)                                        |          |
| `owl-left-now.mp3`        | John Owliver, the owl | Let’s count. How many are left now?                                                | The owl asks how many are left (taking away)                                        |          |
| `owl-starts-with.mp3`     | John Owliver, the owl | Which one starts with (sound)?                                                     | First sounds: the owl asks which picture starts with a sound                        |          |
| `owl-find-sound.mp3`      | John Owliver, the owl | Can you find the one that starts with (sound)?                                     | First sounds: the owl asks which picture starts with a sound                        |          |
| `owl-read-word.mp3`       | John Owliver, the owl | Can you read this word? Which picture is it?                                       | Reading: a word shows on her desk, and the owl asks which picture it is             |          |
| `owl-what-says.mp3`       | John Owliver, the owl | What does this word say? Tap its picture.                                          | Reading: a word shows on her desk, and the owl asks which picture it is             |          |
| `owl-spell.mp3`           | John Owliver, the owl | Can you spell (word)?                                                              | Spelling: a picture shows on her desk, and the owl asks her to spell it             |          |
| `owl-spell-letters.mp3`   | John Owliver, the owl | Pop the letters in to spell (word)!                                                | Spelling: a picture shows on her desk, and the owl asks her to spell it             |          |
| `owl-yes-word.mp3`        | John Owliver, the owl | Yes! (word)!                                                                       | She taps the right picture, or spells the word                                      |          |
| `owl-thats-word.mp3`      | John Owliver, the owl | Well done, that’s (word)!                                                          | She taps the right picture, or spells the word                                      |          |
| `owl-brilliant-word.mp3`  | John Owliver, the owl | Brilliant! It’s (word)!                                                            | She taps the right picture, or spells the word                                      |          |
| `owl-well-done.mp3`       | John Owliver, the owl | Well done!                                                                         | She taps the right number                                                           |          |
| `owl-brilliant.mp3`       | John Owliver, the owl | Brilliant counting!                                                                | She taps the right number                                                           |          |
| `owl-thats-it.mp3`        | John Owliver, the owl | Yes, that’s it! Lovely.                                                            | She taps the right number                                                           |          |
| `owl-hooray.mp3`          | John Owliver, the owl | Hoo-ray! Super!                                                                    | She taps the right number                                                           |          |
| `owl-try-again.mp3`       | John Owliver, the owl | Hoo, try again!                                                                    | She taps a wrong number or picture, or drops a wrong letter                         |          |
| `owl-gold-star.mp3`       | John Owliver, the owl | A gold star for you, (name)!                                                       | The gold star at the end of a lesson                                                |          |
| `owl-star-work.mp3`       | John Owliver, the owl | Wonderful work today. Here’s your gold star!                                       | The gold star at the end of a lesson                                                |          |
| `owl-tap-star.mp3`        | John Owliver, the owl | Tap your star, (name)!                                                             | She hasn’t tapped her gold star yet (once, a while after it comes)                  |          |
| `owl-another.mp3`         | John Owliver, the owl | Another lesson?                                                                    | Her sticker book shut after the gold star, the owl asks if she wants another lesson |          |
| `owl-one-more.mp3`        | John Owliver, the owl | Hoo! Shall we do one more?                                                         | Her sticker book shut after the gold star, the owl asks if she wants another lesson |          |
| `owl-goodbye.mp3`         | John Owliver, the owl | Goodbye for now, (name)!                                                           | She taps the door to leave class                                                    |          |
| `owl-cheerio.mp3`         | John Owliver, the owl | Cheerio! See you next time.                                                        | She taps the door to leave class                                                    |          |
| `owl-wed-joke.mp3`        | John Owliver, the owl | Dearly B-students… hoo-hoo-hoo! I mean, dearly beloved…                            | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-dearly.mp3`      | John Owliver, the owl | Dearly beloved… we are gathered here for a very happy day!                         | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-garland.mp3`     | John Owliver, the owl | The flower garland, please, (name)!                                                | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-nuzzle.mp3`      | John Owliver, the owl | You may now… nuzzle!                                                               | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-parent.mp3`      | John Owliver, the owl | Ah! That’s a mummy and her foal. Family can’t marry… but they can be best friends! | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-sibling.mp3`     | John Owliver, the owl | Ah! Those two are sisters. Family can’t marry… but they can be best friends!       | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-few.mp3`         | John Owliver, the owl | A wedding needs two unicorns. Come back when you’ve made a new friend!             | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-snap.mp3`        | John Owliver, the owl | Everyone together for a photo! Big smiles!                                         | The owl through a wedding: each line as its part starts                             |          |
| `owl-wed-married.mp3`     | John Owliver, the owl | Already married!                                                                   | The owl through a wedding: each line as its part starts                             |          |

## Her first unicorn

| File                      | Who               | Words                              | When it plays                                                                | Recorded |
| ------------------------- | ----------------- | ---------------------------------- | ---------------------------------------------------------------------------- | -------- |
| `munch.mp3`               | Her first unicorn | Munch, munch!                      | Her unicorn in class eats the apples                                         |          |
| `level-up.mp3`            | Her first unicorn | Neigh-hee-hee! (a happy whinny)    | A unicorn goes up a level (with a chime)                                     | ✓        |
| `opening-hello.mp3`       | Her first unicorn | Hello there, (name)!               | The opening, first game only: each step as it comes, or a nudge if she waits |          |
| `opening-hello-ranch.mp3` | Her first unicorn | Welcome to your new Unicorn Ranch! | The opening, first game only: each step as it comes, or a nudge if she waits |          |
| `treat-carrot.mp3`        | Her first unicorn | Crunch! Yum, a carrot!             | She feeds a unicorn a treat from her hand (an apple, a carrot)               |          |
| `treat-strawberry.mp3`    | Her first unicorn | Mmm! A juicy strawberry!           | She feeds a unicorn a treat from her hand (an apple, a carrot)               |          |
| `treat.mp3`               | Her first unicorn | Crunch! Yum, an apple!             | She feeds a unicorn a treat from her hand (an apple, a carrot)               |          |
| `pet-heart.mp3`           | Her first unicorn | Hee-hee! (a happy whinny)          | A stroke gives the unicorn a heart                                           |          |
| `drink.mp3`               | Her first unicorn | Slurp! Yum, water!                 | A unicorn starts drinking at the trough                                      |          |
| `eat.mp3`                 | Her first unicorn | Yum, hay!                          | A unicorn starts eating at the manger                                        |          |
| `thirsty.mp3`             | Her first unicorn | (name), I’m thirsty!               | A unicorn is thirsty (as it starts, then now and then)                       |          |
| `thirsty-water.mp3`       | Her first unicorn | Can I have some water?             | A unicorn is thirsty (as it starts, then now and then)                       |          |
| `thirsty-drink.mp3`       | Her first unicorn | I need a drink, (name)!            | A unicorn is thirsty (as it starts, then now and then)                       |          |
| `hungry.mp3`              | Her first unicorn | I’m hungry, (name)!                | A unicorn is hungry (as it starts, then now and then)                        |          |
| `hungry-tummy.mp3`        | Her first unicorn | My tummy is rumbling!              | A unicorn is hungry (as it starts, then now and then)                        |          |
| `hungry-hay.mp3`          | Her first unicorn | Can I have some hay?               | A unicorn is hungry (as it starts, then now and then)                        |          |
| `lonely.mp3`              | Her first unicorn | Come pet me!                       | A unicorn wants petting (as it starts, then now and then)                    |          |
| `lonely-missed.mp3`       | Her first unicorn | I missed you, (name)!              | A unicorn wants petting (as it starts, then now and then)                    |          |
| `lonely-cuddle.mp3`       | Her first unicorn | (name), can I have a cuddle?       | A unicorn wants petting (as it starts, then now and then)                    |          |
| `messy.mp3`               | Her first unicorn | Can you brush me, (name)?          | A unicorn wants brushing (as it starts, then now and then)                   |          |
| `messy-tangled.mp3`       | Her first unicorn | My mane is all tangled!            | A unicorn wants brushing (as it starts, then now and then)                   |          |
| `messy-feel.mp3`          | Her first unicorn | (name), I feel messy!              | A unicorn wants brushing (as it starts, then now and then)                   |          |

## Midnight (her own voice)

| File                               | Who      | Words                              | When it plays                                                                                                    | Recorded |
| ---------------------------------- | -------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| `munch.midnight.mp3`               | Midnight | Munch, munch!                      | Her unicorn in class eats the apples                                                                             |          |
| `level-up.midnight.mp3`            | Midnight | Neigh-hee-hee! (a happy whinny)    | A unicorn goes up a level (with a chime)                                                                         |          |
| `opening-hello.midnight.mp3`       | Midnight | Hello there, (name)!               | The opening, first game only: each step as it comes, or a nudge if she waits                                     |          |
| `opening-hello-ranch.midnight.mp3` | Midnight | Welcome to your new Unicorn Ranch! | The opening, first game only: each step as it comes, or a nudge if she waits                                     |          |
| `treat-carrot.midnight.mp3`        | Midnight | Crunch! Yum, a carrot!             | She feeds a unicorn a treat from her hand (an apple, a carrot)                                                   |          |
| `treat-strawberry.midnight.mp3`    | Midnight | Mmm! A juicy strawberry!           | She feeds a unicorn a treat from her hand (an apple, a carrot)                                                   |          |
| `treat.midnight.mp3`               | Midnight | Crunch! Yum, an apple!             | She feeds a unicorn a treat from her hand (an apple, a carrot)                                                   |          |
| `pet-heart.midnight.mp3`           | Midnight | Hee-hee! (a happy whinny)          | A stroke gives the unicorn a heart                                                                               |          |
| `drink.midnight.mp3`               | Midnight | Slurp! Yum, water!                 | A unicorn starts drinking at the trough                                                                          |          |
| `eat.midnight.mp3`                 | Midnight | Yum, hay!                          | A unicorn starts eating at the manger                                                                            |          |
| `thirsty.midnight.mp3`             | Midnight | (name), I’m thirsty!               | A unicorn is thirsty (as it starts, then now and then)                                                           |          |
| `thirsty-water.midnight.mp3`       | Midnight | Can I have some water?             | A unicorn is thirsty (as it starts, then now and then)                                                           |          |
| `thirsty-drink.midnight.mp3`       | Midnight | I need a drink, (name)!            | A unicorn is thirsty (as it starts, then now and then)                                                           |          |
| `hungry.midnight.mp3`              | Midnight | I’m hungry, (name)!                | A unicorn is hungry (as it starts, then now and then)                                                            |          |
| `hungry-tummy.midnight.mp3`        | Midnight | My tummy is rumbling!              | A unicorn is hungry (as it starts, then now and then)                                                            |          |
| `hungry-hay.midnight.mp3`          | Midnight | Can I have some hay?               | A unicorn is hungry (as it starts, then now and then)                                                            |          |
| `lonely.midnight.mp3`              | Midnight | Come pet me!                       | A unicorn wants petting (as it starts, then now and then)                                                        |          |
| `lonely-missed.midnight.mp3`       | Midnight | I missed you, (name)!              | A unicorn wants petting (as it starts, then now and then)                                                        |          |
| `lonely-cuddle.midnight.mp3`       | Midnight | (name), can I have a cuddle?       | A unicorn wants petting (as it starts, then now and then)                                                        |          |
| `messy.midnight.mp3`               | Midnight | Can you brush me, (name)?          | A unicorn wants brushing (as it starts, then now and then)                                                       |          |
| `messy-tangled.midnight.mp3`       | Midnight | My mane is all tangled!            | A unicorn wants brushing (as it starts, then now and then)                                                       |          |
| `messy-feel.midnight.mp3`          | Midnight | (name), I feel messy!              | A unicorn wants brushing (as it starts, then now and then)                                                       |          |
| `wants-red.mp3`                    | Midnight | Do you have a red apple?           | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is red) |          |
| `wants-red-favourite.mp3`          | Midnight | Red apples are my favourite!       | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is red) |          |

## Cotton Candy

| File                        | Who          | Words                          | When it plays                                                                                                      | Recorded |
| --------------------------- | ------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------ | -------- |
| `wants-green.mp3`           | Cotton Candy | Do you have a green apple?     | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is green) |          |
| `wants-green-favourite.mp3` | Cotton Candy | Green apples are my favourite! | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is green) |          |

## Honeydrop (her own voice)

| File                                | Who       | Words                              | When it plays                                                                                                       | Recorded |
| ----------------------------------- | --------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------- |
| `munch.honeydrop.mp3`               | Honeydrop | Munch, munch!                      | Her unicorn in class eats the apples                                                                                |          |
| `level-up.honeydrop.mp3`            | Honeydrop | Neigh-hee-hee! (a happy whinny)    | A unicorn goes up a level (with a chime)                                                                            |          |
| `opening-hello.honeydrop.mp3`       | Honeydrop | Hello there, (name)!               | The opening, first game only: each step as it comes, or a nudge if she waits                                        |          |
| `opening-hello-ranch.honeydrop.mp3` | Honeydrop | Welcome to your new Unicorn Ranch! | The opening, first game only: each step as it comes, or a nudge if she waits                                        |          |
| `treat-carrot.honeydrop.mp3`        | Honeydrop | Crunch! Yum, a carrot!             | She feeds a unicorn a treat from her hand (an apple, a carrot)                                                      |          |
| `treat-strawberry.honeydrop.mp3`    | Honeydrop | Mmm! A juicy strawberry!           | She feeds a unicorn a treat from her hand (an apple, a carrot)                                                      |          |
| `treat.honeydrop.mp3`               | Honeydrop | Crunch! Yum, an apple!             | She feeds a unicorn a treat from her hand (an apple, a carrot)                                                      |          |
| `pet-heart.honeydrop.mp3`           | Honeydrop | Hee-hee! (a happy whinny)          | A stroke gives the unicorn a heart                                                                                  |          |
| `drink.honeydrop.mp3`               | Honeydrop | Slurp! Yum, water!                 | A unicorn starts drinking at the trough                                                                             |          |
| `eat.honeydrop.mp3`                 | Honeydrop | Yum, hay!                          | A unicorn starts eating at the manger                                                                               |          |
| `thirsty.honeydrop.mp3`             | Honeydrop | (name), I’m thirsty!               | A unicorn is thirsty (as it starts, then now and then)                                                              |          |
| `thirsty-water.honeydrop.mp3`       | Honeydrop | Can I have some water?             | A unicorn is thirsty (as it starts, then now and then)                                                              |          |
| `thirsty-drink.honeydrop.mp3`       | Honeydrop | I need a drink, (name)!            | A unicorn is thirsty (as it starts, then now and then)                                                              |          |
| `hungry.honeydrop.mp3`              | Honeydrop | I’m hungry, (name)!                | A unicorn is hungry (as it starts, then now and then)                                                               |          |
| `hungry-tummy.honeydrop.mp3`        | Honeydrop | My tummy is rumbling!              | A unicorn is hungry (as it starts, then now and then)                                                               |          |
| `hungry-hay.honeydrop.mp3`          | Honeydrop | Can I have some hay?               | A unicorn is hungry (as it starts, then now and then)                                                               |          |
| `lonely.honeydrop.mp3`              | Honeydrop | Come pet me!                       | A unicorn wants petting (as it starts, then now and then)                                                           |          |
| `lonely-missed.honeydrop.mp3`       | Honeydrop | I missed you, (name)!              | A unicorn wants petting (as it starts, then now and then)                                                           |          |
| `lonely-cuddle.honeydrop.mp3`       | Honeydrop | (name), can I have a cuddle?       | A unicorn wants petting (as it starts, then now and then)                                                           |          |
| `messy.honeydrop.mp3`               | Honeydrop | Can you brush me, (name)?          | A unicorn wants brushing (as it starts, then now and then)                                                          |          |
| `messy-tangled.honeydrop.mp3`       | Honeydrop | My mane is all tangled!            | A unicorn wants brushing (as it starts, then now and then)                                                          |          |
| `messy-feel.honeydrop.mp3`          | Honeydrop | (name), I feel messy!              | A unicorn wants brushing (as it starts, then now and then)                                                          |          |
| `wants-golden.mp3`                  | Honeydrop | Do you have a golden apple?        | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is golden) |          |
| `wants-golden-favourite.mp3`        | Honeydrop | Golden apples are my favourite!    | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is golden) |          |

## Sunnysnap

| File                         | Who       | Words                     | When it plays                                                                                                       | Recorded |
| ---------------------------- | --------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------- |
| `wants-carrot.mp3`           | Sunnysnap | Do you have a carrot?     | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is carrot) |          |
| `wants-carrot-favourite.mp3` | Sunnysnap | Carrots are my favourite! | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is carrot) |          |

## Berrybelle

| File                             | Who        | Words                          | When it plays                                                                                                           | Recorded |
| -------------------------------- | ---------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | -------- |
| `wants-strawberry.mp3`           | Berrybelle | Do you have a strawberry?      | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is strawberry) |          |
| `wants-strawberry-favourite.mp3` | Berrybelle | Strawberries are my favourite! | A wild unicorn at the fence asks for its favourite treat (an apple, a carrot) (a unicorn whose favourite is strawberry) |          |

## Names

| File                               | Who                   | Words | When it plays                                                                                                                                                          | Recorded |
| ---------------------------------- | --------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `names/narrator-lara.mp3`          | Dad                   | Lara  | Spliced into `opening-praise`, `guide-hay-praise`, `guide-brush-praise`                                                                                                |          |
| `names/owl-lara.mp3`               | John Owliver, the owl | Lara  | Spliced into `owl-hello`, `owl-hello-again`, `owl-hello-ready`, `owl-hello-words`, `owl-hello-read`, `owl-gold-star`, `owl-tap-star`, `owl-goodbye`, `owl-wed-garland` |          |
| `names/unicorn-lara.mp3`           | Her first unicorn     | Lara  | Spliced into `opening-hello`, `thirsty`, `thirsty-drink`, `hungry`, `lonely-missed`, `lonely-cuddle`, `messy`, `messy-feel`                                            |          |
| `names/unicorn-lara.midnight.mp3`  | Midnight              | Lara  | Spliced into `opening-hello`, `thirsty`, `thirsty-drink`, `hungry`, `lonely-missed`, `lonely-cuddle`, `messy`, `messy-feel`, said by Midnight                          |          |
| `names/unicorn-lara.honeydrop.mp3` | Honeydrop             | Lara  | Spliced into `opening-hello`, `thirsty`, `thirsty-drink`, `hungry`, `lonely-missed`, `lonely-cuddle`, `messy`, `messy-feel`, said by Honeydrop                         |          |

## Words

| File                | Who                   | Words | When it plays                                                                                         | Recorded |
| ------------------- | --------------------- | ----- | ----------------------------------------------------------------------------------------------------- | -------- |
| `words/owl-cat.mp3` | John Owliver, the owl | cat   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-hat.mp3` | John Owliver, the owl | hat   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-bat.mp3` | John Owliver, the owl | bat   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-bug.mp3` | John Owliver, the owl | bug   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-mug.mp3` | John Owliver, the owl | mug   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-rug.mp3` | John Owliver, the owl | rug   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-dog.mp3` | John Owliver, the owl | dog   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-log.mp3` | John Owliver, the owl | log   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-pig.mp3` | John Owliver, the owl | pig   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-wig.mp3` | John Owliver, the owl | wig   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-fox.mp3` | John Owliver, the owl | fox   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-box.mp3` | John Owliver, the owl | box   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-hen.mp3` | John Owliver, the owl | hen   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-pen.mp3` | John Owliver, the owl | pen   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-cup.mp3` | John Owliver, the owl | cup   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-pup.mp3` | John Owliver, the owl | pup   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-sun.mp3` | John Owliver, the owl | sun   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-bun.mp3` | John Owliver, the owl | bun   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-map.mp3` | John Owliver, the owl | map   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |
| `words/owl-cap.mp3` | John Owliver, the owl | cap   | Spliced into `owl-spell`, `owl-spell-letters`, `owl-yes-word`, `owl-thats-word`, `owl-brilliant-word` |          |

## Letter sounds

| File               | Who                   | Words                 | When it plays                                                    | Recorded |
| ------------------ | --------------------- | --------------------- | ---------------------------------------------------------------- | -------- |
| `sounds/owl-a.mp3` | John Owliver, the owl | ah (the sound of a)   | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-b.mp3` | John Owliver, the owl | buh (the sound of b)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-c.mp3` | John Owliver, the owl | cuh (the sound of c)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-d.mp3` | John Owliver, the owl | duh (the sound of d)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-e.mp3` | John Owliver, the owl | eh (the sound of e)   | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-f.mp3` | John Owliver, the owl | fuh (the sound of f)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-g.mp3` | John Owliver, the owl | guh (the sound of g)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-h.mp3` | John Owliver, the owl | huh (the sound of h)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-i.mp3` | John Owliver, the owl | ih (the sound of i)   | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-l.mp3` | John Owliver, the owl | luh (the sound of l)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-m.mp3` | John Owliver, the owl | mmm (the sound of m)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-n.mp3` | John Owliver, the owl | nuh (the sound of n)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-o.mp3` | John Owliver, the owl | aw (the sound of o)   | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-p.mp3` | John Owliver, the owl | puh (the sound of p)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-r.mp3` | John Owliver, the owl | ruh (the sound of r)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-s.mp3` | John Owliver, the owl | suh (the sound of s)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-t.mp3` | John Owliver, the owl | tuh (the sound of t)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-u.mp3` | John Owliver, the owl | uh (the sound of u)   | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-w.mp3` | John Owliver, the owl | wuh (the sound of w)  | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
| `sounds/owl-x.mp3` | John Owliver, the owl | ecks (the sound of x) | Spliced into `owl-starts-with`, `owl-find-sound`, `letter-sound` |          |
