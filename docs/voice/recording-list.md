# Recording list

Every voice line in the game, made from `src/data/voice.ts` by `npm run voice:list` (don't edit it by hand). Each recording is a file in `public/voice/`, named as below: an mp3 file, mono. A line with no file is read out by the browser's text-to-speech until it has one, so record them in any order.

Where a line says (name), leave the name out, with a short pause where it goes: Lara's name is its own file in the same voice (Names, at the end), spliced on as it plays. Notes in brackets are for whoever records the line.

## Dad

| File                    | Who | Words                                 | When it plays                                       | Recorded |
| ----------------------- | --- | ------------------------------------- | --------------------------------------------------- | -------- |
| `want-sparkles.mp3`     | Dad | Do you want sparkles?                 | After a level-up, Dad offers its reward (yes or no) |          |
| `want-gold-horn.mp3`    | Dad | Do you want to wear the gold horn?    | After a level-up, Dad offers its reward (yes or no) |          |
| `want-shiny-mane.mp3`   | Dad | Do you want a shiny mane?             | After a level-up, Dad offers its reward (yes or no) |          |
| `want-rainbow-horn.mp3` | Dad | Do you want to wear the rainbow horn? | After a level-up, Dad offers its reward (yes or no) |          |
| `full-of-love.mp3`      | Dad | Your unicorn loves you!               | A unicorn becomes full of love                      |          |
| `midnight-arrives.mp3`  | Dad | Look! It’s Midnight!                  | A wild unicorn arrives at the fence                 |          |
| `new-friend.mp3`        | Dad | Midnight is your friend now!          | A wild unicorn hops the fence and joins her         |          |
| `good-job.mp3`          | Dad | Good job!                             | A job up close is done (the ✓ pulses)               |          |
| `orchard.mp3`           | Dad | Here’s the orchard!                   | She gets to the orchard                             |          |

## A unicorn

| File                      | Who       | Words                           | When it plays                                                                               | Recorded |
| ------------------------- | --------- | ------------------------------- | ------------------------------------------------------------------------------------------- | -------- |
| `level-up.mp3`            | A unicorn | Neigh-hee-hee! (a happy whinny) | A unicorn goes up a level (with a chime)                                                    | ✓        |
| `treat.mp3`               | A unicorn | Crunch! Yum, an apple!          | She feeds a unicorn an apple from her hand                                                  |          |
| `pet-heart.mp3`           | A unicorn | Hee-hee! (a happy whinny)       | A stroke gives the unicorn a heart                                                          |          |
| `drink.mp3`               | A unicorn | Slurp! Yum, water!              | A unicorn starts drinking at the trough                                                     |          |
| `eat.mp3`                 | A unicorn | Yum, hay!                       | A unicorn starts eating at the manger                                                       |          |
| `thirsty.mp3`             | A unicorn | (name), I’m thirsty!            | A unicorn is thirsty (as it starts, then now and then)                                      |          |
| `thirsty-water.mp3`       | A unicorn | Can I have some water?          | A unicorn is thirsty (as it starts, then now and then)                                      |          |
| `thirsty-drink.mp3`       | A unicorn | I need a drink, (name)!         | A unicorn is thirsty (as it starts, then now and then)                                      |          |
| `hungry.mp3`              | A unicorn | I’m hungry, (name)!             | A unicorn is hungry (as it starts, then now and then)                                       |          |
| `hungry-tummy.mp3`        | A unicorn | My tummy is rumbling!           | A unicorn is hungry (as it starts, then now and then)                                       |          |
| `hungry-hay.mp3`          | A unicorn | Can I have some hay?            | A unicorn is hungry (as it starts, then now and then)                                       |          |
| `lonely.mp3`              | A unicorn | Come pet me!                    | A unicorn wants petting (as it starts, then now and then)                                   |          |
| `lonely-missed.mp3`       | A unicorn | I missed you, (name)!           | A unicorn wants petting (as it starts, then now and then)                                   |          |
| `lonely-cuddle.mp3`       | A unicorn | (name), can I have a cuddle?    | A unicorn wants petting (as it starts, then now and then)                                   |          |
| `messy.mp3`               | A unicorn | Can you brush me, (name)?       | A unicorn wants brushing (as it starts, then now and then)                                  |          |
| `messy-tangled.mp3`       | A unicorn | My mane is all tangled!         | A unicorn wants brushing (as it starts, then now and then)                                  |          |
| `messy-feel.mp3`          | A unicorn | (name), I feel messy!           | A unicorn wants brushing (as it starts, then now and then)                                  |          |
| `wants-red.mp3`           | A unicorn | Do you have a red apple?        | A wild unicorn at the fence asks for its favourite apple (a unicorn whose favourite is red) |          |
| `wants-red-favourite.mp3` | A unicorn | Red apples are my favourite!    | A wild unicorn at the fence asks for its favourite apple (a unicorn whose favourite is red) |          |

## Names

| File                     | Who       | Words | When it plays                                                                                              | Recorded |
| ------------------------ | --------- | ----- | ---------------------------------------------------------------------------------------------------------- | -------- |
| `names/unicorn-lara.mp3` | A unicorn | Lara  | Spliced into `thirsty`, `thirsty-drink`, `hungry`, `lonely-missed`, `lonely-cuddle`, `messy`, `messy-feel` |          |
