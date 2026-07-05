// Fills the App Store version metadata and uploads iPhone 6.5" screenshots
// via the App Store Connect API. Run: node scripts/asc-metadata.mjs
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const ROOT = process.cwd();
const KEY_ID = 'SVTXG8P9K9';
const ISSUER_ID = 'c46619e9-74be-420a-aaeb-746a63af1a11';
const APP_ID = '6787276750';
const API = 'https://api.appstoreconnect.apple.com/v1';

const DESCRIPTION = `A simple, beautiful pomodoro timer that helps you focus. Start a 25-minute focus session, take a short break, repeat. After four sessions, enjoy a longer break.

100% FREE. NO CATCH.
Every feature is included. No subscriptions, no ads, no account, no upsells — forever.

WORKS EVEN WHEN YOUR PHONE IS LOCKED
Lock your phone, switch apps, or let the screen sleep — your timer keeps perfect time, and a gentle chime lets you know when each session ends.

MADE TO STAY OUT OF YOUR WAY
• Everything on one screen — start, pause, skip, reset
• Custom focus and break lengths
• Auto-start breaks and focus sessions (your choice)
• Session dots show your progress toward the long break
• Soft chime and vibration, both optional
• Keep-screen-awake option

TRACK WITHOUT GUILT
• Today's pomodoros and focus minutes
• 7-day chart and daily streak
• Skipping or pausing never punishes you

PRIVATE BY DESIGN
Your data never leaves your phone. No account, no analytics, no tracking. Nothing to sign up for, nothing to cancel.

New to the pomodoro technique? Work in focused 25-minute sessions separated by 5-minute breaks; after four sessions, take a longer break. Simple, proven, effective.`;

const KEYWORDS = 'pomodoro,timer,focus,study,productivity,concentration,adhd,deep work,flow,break,tomato,exam';
const PROMO = 'Free forever. No ads, no account, no subscription. A pomodoro timer that just works — even with your phone locked.';
const SUPPORT_URL = 'https://github.com/keyfive5/Pomodoro-Timer';
const COPYRIGHT = '2026 Muhammad Hasan Zafar';
const SHOTS_DIR = join(ROOT, 'screenshots', '6.5');
const SHOTS = ['01-focus-running.png', '02-break.png', '03-stats.png', '04-settings.png', '05-focus-idle.png'];

const b64url = (buf) => Buffer.from(buf).toString('base64url');
function makeJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  // iat backdated: Apple rejects tokens whose iat is even slightly in the future
  const payload = b64url(JSON.stringify({ iss: ISSUER_ID, iat: now - 30, exp: now + 900, aud: 'appstoreconnect-v1' }));
  const input = `${header}.${payload}`;
  const key = createPrivateKey(readFileSync(join(ROOT, `AuthKey_${KEY_ID}.p8`), 'utf8'));
  return `${input}.${b64url(sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' }))}`;
}
const jwt = makeJwt();

async function asc(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json.errors ?? json).slice(0, 600)}`);
  return json;
}

// 1. Find the editable version + its en-US localization
const versions = (await asc('GET', `/apps/${APP_ID}/appStoreVersions?filter[appStoreState]=PREPARE_FOR_SUBMISSION&limit=5`)).data;
if (versions.length === 0) throw new Error('No editable version found');
const version = versions[0];
console.log(`Version ${version.attributes.versionString} (${version.id})`);

const locs = (await asc('GET', `/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
const loc = locs.find((l) => l.attributes.locale === 'en-US') ?? locs[0];
console.log(`Localization ${loc.attributes.locale} (${loc.id})`);

// 2. Metadata
await asc('PATCH', `/appStoreVersionLocalizations/${loc.id}`, {
  data: {
    type: 'appStoreVersionLocalizations',
    id: loc.id,
    attributes: {
      description: DESCRIPTION,
      keywords: KEYWORDS,
      promotionalText: PROMO,
      supportUrl: SUPPORT_URL,
    },
  },
});
console.log('Set description, keywords, promotional text, support URL');

await asc('PATCH', `/appStoreVersions/${version.id}`, {
  data: { type: 'appStoreVersions', id: version.id, attributes: { copyright: COPYRIGHT } },
});
console.log('Set copyright');

// 3. Screenshot set APP_IPHONE_65
const sets = (await asc('GET', `/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`)).data;
let set = sets.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
if (!set) {
  set = (
    await asc('POST', '/appScreenshotSets', {
      data: {
        type: 'appScreenshotSets',
        attributes: { screenshotDisplayType: 'APP_IPHONE_65' },
        relationships: {
          appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } },
        },
      },
    })
  ).data;
  console.log('Created 6.5" screenshot set');
} else {
  // start clean
  const existing = (await asc('GET', `/appScreenshotSets/${set.id}/appScreenshots`)).data;
  for (const s of existing) await asc('DELETE', `/appScreenshots/${s.id}`);
  if (existing.length) console.log(`Deleted ${existing.length} existing screenshots`);
}

// 4. Upload each screenshot: reserve -> upload parts -> commit
for (const name of SHOTS) {
  const file = readFileSync(join(SHOTS_DIR, name));
  const reserved = (
    await asc('POST', '/appScreenshots', {
      data: {
        type: 'appScreenshots',
        attributes: { fileName: basename(name), fileSize: file.length },
        relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
      },
    })
  ).data;
  for (const op of reserved.attributes.uploadOperations) {
    const headers = Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value]));
    const chunk = file.subarray(op.offset, op.offset + op.length);
    const up = await fetch(op.url, { method: op.method, headers, body: chunk });
    if (!up.ok) throw new Error(`Upload part failed for ${name}: ${up.status}`);
  }
  await asc('PATCH', `/appScreenshots/${reserved.id}`, {
    data: {
      type: 'appScreenshots',
      id: reserved.id,
      attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(file).digest('hex') },
    },
  });
  console.log(`Uploaded ${name} (${file.length} bytes)`);
}

console.log('done');
