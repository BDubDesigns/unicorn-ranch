# Says every line with Kokoro (npm run voice:ai runs it; see tools/voice/ai.mjs): reads a job
# file (JSON: the model's files, the raw folder, and each line's file, words, Kokoro voice, speed
# and pitch) and writes each line as a take, a 16-bit WAV with a JSON sidecar, as the recorder's
# page saves one: <raw>/<file without .mp3>.take1.wav and .take1.json. A take already there is
# kept (delete it to say it again). Offline once the model's files are downloaded.
#
# Run with Python's -I (isolated: nothing loads from this folder or the current one), from the
# Kokoro folder's own virtualenv: the model's files are downloads, treated as data.
import json
import math
import os
import subprocess
import sys
import time

import soundfile
from kokoro_onnx import Kokoro


def take_path(raw, file, ext):
    stem = file[: -len('.mp3')] if file.endswith('.mp3') else file
    return os.path.join(raw, f'{stem}.take1.{ext}')


def main():
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    kokoro = Kokoro(job['model'], job['voices'])
    raw = job['raw']
    made = 0
    said_s = 0.0
    started = time.time()
    for n, line in enumerate(job['lines'], start=1):
        wav = take_path(raw, line['file'], 'wav')
        sidecar = take_path(raw, line['file'], 'json')
        if os.path.exists(wav) and os.path.exists(sidecar):
            continue
        os.makedirs(os.path.dirname(wav), exist_ok=True)
        pitch = line['pitch']
        # Kokoro says it at speed / pitch; raising the pitch (as a tape would) then brings it back
        # up to `speed`.
        lang = 'en-gb' if line['voice'].startswith('b') else 'en-us'
        if line.get('phonemes'):
            samples, rate = kokoro.create(
                line['phonemes'], voice=line['voice'], speed=line['speed'] / pitch, is_phonemes=True
            )
        else:
            samples, rate = kokoro.create(
                line['say'], voice=line['voice'], speed=line['speed'] / pitch, lang=lang
            )
        plain = wav + '.plain.wav'
        soundfile.write(plain, samples, rate, subtype='PCM_16')
        subprocess.run(
            [
                'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', plain,
                '-af', f'asetrate={rate * pitch:.0f},aresample=48000',
                '-ac', '1', '-c:a', 'pcm_s16le', wav,
            ],
            check=True,
        )
        os.remove(plain)
        length = len(samples) / rate / pitch
        peak = float(abs(samples).max()) if len(samples) else 0.0
        meta = {
            'file': line['file'],
            'voice': line['recorderVoice'],
            'speaker': line['speaker'],
            'say': line['say'],
            'note': line.get('note'),
            'take': 1,
            'recordedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
            'sampleRate': 48000,
            'lengthS': length,
            'peakDb': 20 * math.log10(max(peak, 1e-3)),
            'clipped': False,
            'mic': f"Kokoro {line['voice']} (speed {line['speed']}, pitch {pitch})",
        }
        with open(sidecar, 'w', encoding='utf-8') as out:
            json.dump(meta, out, indent=2)
            out.write('\n')
        made += 1
        said_s += length
        print(f"[{n}/{len(job['lines'])}] {line['file']} ({length:.1f} s)", flush=True)
    print(f'Said {made} lines, {said_s:.0f} s of speech, in {time.time() - started:.0f} s')


if __name__ == '__main__':
    main()
