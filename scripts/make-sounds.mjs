// Synthesizes assets/sounds/chime.wav — a soft two-note completion chime.
// Pure Node, no dependencies. Run: node scripts/make-sounds.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SR = 44100;

function synthNote(freq, startSec, durSec, gain, out) {
  const start = Math.floor(startSec * SR);
  const n = Math.floor(durSec * SR);
  for (let i = 0; i < n && start + i < out.length; i++) {
    const t = i / SR;
    const env = Math.exp(-t / 0.32) * Math.min(1, t / 0.005);
    const s =
      Math.sin(2 * Math.PI * freq * t) * 1.0 +
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.22 * Math.exp(-t / 0.12) +
      Math.sin(2 * Math.PI * freq * 3 * t) * 0.08 * Math.exp(-t / 0.07);
    out[start + i] += s * env * gain;
  }
}

const totalSec = 1.5;
const buf = new Float64Array(Math.floor(totalSec * SR));

// Gentle "ding … dong": A5 then C#6 (major third up) — bright but calm.
synthNote(880.0, 0.0, 1.2, 0.55, buf);
synthNote(1108.73, 0.22, 1.28, 0.5, buf);

// Normalize to -2 dBFS and fade the tail.
let peak = 0;
for (const v of buf) peak = Math.max(peak, Math.abs(v));
const norm = 0.79 / (peak || 1);
const fadeStart = Math.floor((totalSec - 0.08) * SR);
for (let i = 0; i < buf.length; i++) {
  let v = buf[i] * norm;
  if (i > fadeStart) v *= (buf.length - i) / (buf.length - fadeStart);
  buf[i] = v;
}

// 16-bit PCM mono WAV
const dataLen = buf.length * 2;
const wav = Buffer.alloc(44 + dataLen);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + dataLen, 4);
wav.write('WAVE', 8);
wav.write('fmt ', 12);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); // PCM
wav.writeUInt16LE(1, 22); // mono
wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(dataLen, 40);
for (let i = 0; i < buf.length; i++) {
  wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), 44 + i * 2);
}

mkdirSync(join(root, 'assets', 'sounds'), { recursive: true });
writeFileSync(join(root, 'assets', 'sounds', 'chime.wav'), wav);
console.log('Wrote assets/sounds/chime.wav', wav.length, 'bytes');
