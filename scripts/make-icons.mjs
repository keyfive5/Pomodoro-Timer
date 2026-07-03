// Generates assets/icon.png (1024), assets/splash-icon.png (512),
// assets/favicon.png (48) from inline SVG. Run: node scripts/make-icons.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'assets'), { recursive: true });

const defs = `
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="80%">
      <stop offset="0%" stop-color="#26151A"/>
      <stop offset="100%" stop-color="#120B0D"/>
    </radialGradient>
    <linearGradient id="tom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FF7E60"/>
      <stop offset="100%" stop-color="#E83A2A"/>
    </linearGradient>
    <linearGradient id="leaf" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#57D67C"/>
      <stop offset="100%" stop-color="#2E9950"/>
    </linearGradient>
  </defs>`;

// Tomato + leaf, centered on (512, 560) in a 1024 box.
const tomato = `
  <circle cx="512" cy="560" r="235" fill="url(#tom)"/>
  <ellipse cx="430" cy="480" rx="92" ry="60" fill="rgba(255,255,255,0.20)" transform="rotate(-28 430 480)"/>
  <path d="M512 348 L512 262" stroke="url(#leaf)" stroke-width="26" stroke-linecap="round"/>
  <path d="M512 352 C 462 292, 386 278, 338 300 C 388 336, 458 348, 512 352 Z" fill="url(#leaf)"/>
  <path d="M512 352 C 562 292, 638 278, 686 300 C 636 336, 566 348, 512 352 Z" fill="url(#leaf)"/>`;

// 270° timer arc around the tomato (starts at 12 o'clock, sweeps clockwise).
const arc = `
  <circle cx="512" cy="560" r="380" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="30"/>
  <path d="M 512 180 A 380 380 0 1 1 132 560" fill="none" stroke="url(#tom)"
        stroke-width="30" stroke-linecap="round"/>`;

const iconSvg = `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  ${defs}
  <rect width="1024" height="1024" fill="url(#bg)"/>
  ${arc}
  ${tomato}
</svg>`;

// Splash/adaptive icon: transparent background, just the tomato mark.
const splashSvg = `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  ${defs}
  ${tomato.replaceAll('cy="560"', 'cy="580"')}
</svg>`;

await sharp(Buffer.from(iconSvg)).resize(1024, 1024).png().toFile(join(root, 'assets', 'icon.png'));
await sharp(Buffer.from(splashSvg)).resize(512, 512).png().toFile(join(root, 'assets', 'splash-icon.png'));
await sharp(Buffer.from(iconSvg)).resize(48, 48).png().toFile(join(root, 'assets', 'favicon.png'));
console.log('Wrote icon.png, splash-icon.png, favicon.png');
