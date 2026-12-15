#!/bin/sh
# The game's sounds and the ranch's music (queue 37), made from the CC0 packs in
# ../unicorn-ranch-assets/ (see its MANIFEST.md; credits in public/sounds/CREDITS.md): each source
# below becomes public/sounds/<name>.mp3, mono, peaks evened to -1 dB (so src/data/sounds.ts's
# volumes do all the mixing), short sounds at 64 kbps, the music at 56 kbps. The packs are
# downloaded files: this only reads their audio, through ffmpeg.
#
#   sh tools/audio/sounds.sh            (from the repo root; the assets beside the main checkout)
set -e
cd "$(dirname "$0")/../.."
assets="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/../unicorn-ranch-assets"
out=public/sounds
mkdir -p "$out"

rpg="$assets/kenney-rpg-audio/OGG"
ui="$assets/kenney-interface-sounds/Audio"
jingles="$assets/kenney-music-jingles/OGG"
water="$assets/rubberduck-water-sfx"
horses="$assets/craigsmith-horse-whinnies"

# make <name> <source> [kbps] [filter]: through `filter` (ffmpeg's, if any), then peak-normalised
# to -1 dB, mono, 44.1 kHz.
make() {
  filter="${4:-anull}"
  peak=$(ffmpeg -hide_banner -nostats -i "$2" -af "$filter,volumedetect" -f null - 2>&1 |
    sed -n 's/.*max_volume: \(-*[0-9.]*\) dB.*/\1/p')
  gain=$(awk -v p="$peak" 'BEGIN { print -1 - p }')
  ffmpeg -hide_banner -loglevel error -y -i "$2" -af "$filter,volume=${gain}dB" -ac 1 -ar 44100 \
    -codec:a libmp3lame -b:a "${3:-64}k" "$out/$1.mp3"
}

# Doors: a wooden door's creak, its shut and a soft bump; the greenhouse's glass door lighter.
make door-open "$rpg/doorOpen_1.ogg"
make door-shut "$rpg/doorClose_1.ogg"
make door-bump "$rpg/bookPlace2.ogg"
make glass-open "$rpg/creak2.ogg"
make glass-shut "$rpg/doorClose_2.ogg"
make glass-bump "$ui/glass_001.ogg"
# A foal's squeak, the wedding photo's click, a letter tile set down.
make squeak "$water/bubble_02.ogg"
make camera-click "$rpg/metalClick.ogg"
make letter "$ui/drop_002.ogg"
# Jingles that rise (the pack's even-numbered, cheerful ones): a level-up, the gold star, a prize.
make level-up "$jingles/jingles_STEEL/jingles_STEEL10.ogg"
make star "$jingles/jingles_PIZZA/jingles_PIZZA02.ogg"
make prize "$jingles/jingles_PIZZA/jingles_PIZZA16.ogg"
# The sticker book: a sticker peeled, and squished down.
make sticker-peel "$ui/scratch_001.ogg"
make sticker-squish "$water/slime_02.ogg"
# The orchard: an apple picked, the tree's leaves shaken (three, taking turns), the hose's water
# (a loop) and its first splash.
make apple-pick "$ui/pluck_001.ogg"
make leaves-1 "$rpg/cloth1.ogg"
make leaves-2 "$rpg/cloth2.ogg"
make leaves-3 "$rpg/cloth3.ogg"
make hose "$water/loop_water_01.ogg"
make splash "$water/splash_04.ogg"
# The hose's water by what it lands on (Brandon, Dec 13: "It should sound like water hitting water
# when it's filling the trough ... when full it sounds different maybe deeper"): into the trough, a
# low bubbling gurgle; the trough full, the same a fifth lower and duller, a fuller slosh (or, the
# other try, a light trickle over its rim); on soil (the tree's roots, a plot), rain on earth.
make into-water "$water/loop_bubbles_02.ogg"
make full-slosh "$water/loop_bubbles_02.ogg" 64 "asetrate=44100*0.8,aresample=44100,lowpass=f=1400"
make overflow "$water/loop_water_03.ogg" 64 "highpass=f=600,lowpass=f=5000"
make on-soil "$water/loop_rain.ogg" 64 "lowpass=f=1800,lowpass=f=1800"
# The manger: a forkful of hay landing. Brushing: a soft swish.
make hay "$rpg/dropLeather.ogg"
make brush "$rpg/cloth4.ogg"
# Planting: a spade's bite, a seed dropped in, the dirt pushed back. The greenhouse: the can's pour
# (a loop), a carrot popping up.
make dig "$rpg/chop.ogg"
make seed "$ui/drop_001.ogg"
make cover "$rpg/cloth3.ogg"
make pour "$water/loop_water_03.ogg"
make crop-pop "$ui/maximize_002.ogg"
# Hooves on grass: soft wooden knocks, three taking turns.
make hoof-1 "$rpg/bookPlace1.ogg"
make hoof-2 "$rpg/bookPlace3.ogg"
make hoof-3 "$rpg/bookPlace2.ogg"
# A unicorn's whinny (queue 45): one clear whinny out of the recording (10.62 s to 12.45 s), a
# quick fade in and a longer one out as it trails off.
make whinny "$horses/G38-15-perfect-horse-whinny-hq.mp3" 64 \
  "atrim=10.62:12.45,asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=1.45:d=0.38"
# The ranch's music: a gentle nylon-guitar loop.
make ranch-music "$assets/kistol-etirwer/Etirwer (Looped).ogg" 56
ls -l "$out"
