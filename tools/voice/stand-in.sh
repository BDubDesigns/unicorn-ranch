#!/bin/sh
# The stand-in recording that proves the path for recorded lines (until Brandon's land): a short
# rising chirp for the level-up whinny, made from nothing (no download), as
# public/voice/level-up.mp3. Mono, 64 kbps. Delete that file when the real one lands.
set -e
cd "$(dirname "$0")/../.."
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i "aevalsrc='0.4*sin(2*PI*(700+500*t+40*sin(2*PI*9*t))*t)*min(1,t/0.02)*exp(-3*t)*(1-gte(t,0.7))':s=44100:d=0.7" \
  -ac 1 -codec:a libmp3lame -b:a 64k public/voice/level-up.mp3
