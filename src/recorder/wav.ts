/**
 * A take as a WAV file (the voice recorder, queue 36): lossless 16-bit PCM, one channel, at the
 * mic's own sample rate. Samples are -1 to 1; anything past that is held at full scale.
 */
export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytes = 44 + samples.length * 2;
  const out = new DataView(new ArrayBuffer(bytes));
  const text = (at: number, value: string): void => {
    for (let i = 0; i < value.length; i++) out.setUint8(at + i, value.charCodeAt(i));
  };
  text(0, 'RIFF');
  out.setUint32(4, bytes - 8, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); // PCM
  out.setUint16(22, 1, true); // one channel
  out.setUint32(24, sampleRate, true);
  out.setUint32(28, sampleRate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  text(36, 'data');
  out.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    out.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return out.buffer;
}

/** The loudest sample (0 to 1 of full scale). */
export function peakOf(samples: Float32Array): number {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  return peak;
}
