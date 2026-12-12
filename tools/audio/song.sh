#!/bin/sh
# The title screen's song (queue 30): a small copy of a downloaded track for the game to stream,
# as public/music/<name>.mp3 (the data's title.song.file). Stereo, 44.1 kHz, 96 kbps (about 1.3 MB
# for the stand-in's 1:48), no tags. The source stays outside the repo (../unicorn-ranch-assets/,
# see its MANIFEST.md) and is only ever read by ffmpeg.
#
#   tools/audio/song.sh [source.mp3] [name]
#
# With no arguments: the CC0 stand-in, "Gone Fishin'" by Memoraphile, as public/music/title.mp3.
# Brandon's own song swaps in the same way (then change title.song.file, and retune title.beat).
set -e
cd "$(dirname "$0")/../.."
# Next to the main checkout (a worktree's own folder is deeper).
assets="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/../unicorn-ranch-assets"
source="${1:-$assets/memoraphile-gone-fishin/gone_fishin_by_memoraphile_CC0.mp3}"
name="${2:-title}"
mkdir -p public/music
ffmpeg -hide_banner -loglevel error -y -i "$source" -map 0:a:0 -map_metadata -1 \
  -ac 2 -ar 44100 -codec:a libmp3lame -b:a 96k "public/music/$name.mp3"
ls -l "public/music/$name.mp3"
