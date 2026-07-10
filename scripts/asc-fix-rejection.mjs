// Fixes the 2.3.7 metadata rejection: removes price references from the
// subtitle and promotional text. (Price mentions stay in the description,
// which Apple explicitly allows.) Run: node scripts/asc-fix-rejection.mjs
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const KEY_ID = 'SVTXG8P9K9';
const ISSUER_ID = 'c46619e9-74be-420a-aaeb-746a63af1a11';
const APP_ID = '6787276750';
const API = 'https://api.appstoreconnect.apple.com/v1';

const NEW_SUBTITLE = 'Simple focus & break timer';
const NEW_PROMO =
  'A simple pomodoro timer that just works — even with your phone locked. No account, and your data never leaves your phone.';

const b64url = (buf) => Buffer.from(buf).toString('base64url');
function makeJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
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

// Subtitle lives on the appInfo localization
const infos = (await asc('GET', `/apps/${APP_ID}/appInfos`)).data;
for (const info of infos) {
  const state = info.attributes.appStoreState ?? info.attributes.state;
  if (state === 'READY_FOR_DISTRIBUTION') continue; // don't touch a live one
  const locs = (await asc('GET', `/appInfos/${info.id}/appInfoLocalizations`)).data;
  const loc = locs.find((l) => l.attributes.locale === 'en-US');
  if (!loc) continue;
  console.log(`appInfo ${info.id} (${state}): subtitle was "${loc.attributes.subtitle}"`);
  await asc('PATCH', `/appInfoLocalizations/${loc.id}`, {
    data: { type: 'appInfoLocalizations', id: loc.id, attributes: { subtitle: NEW_SUBTITLE } },
  });
  console.log(`  -> subtitle set to "${NEW_SUBTITLE}"`);
}

// Promotional text lives on the version localization
const versions = (await asc('GET', `/apps/${APP_ID}/appStoreVersions?limit=3`)).data;
const version = versions.find((v) =>
  ['PREPARE_FOR_SUBMISSION', 'REJECTED', 'DEVELOPER_REJECTED', 'METADATA_REJECTED'].includes(
    v.attributes.appStoreState
  )
);
if (!version) throw new Error(`No editable version; states: ${versions.map((v) => v.attributes.appStoreState)}`);
const vlocs = (await asc('GET', `/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
const vloc = vlocs.find((l) => l.attributes.locale === 'en-US');
await asc('PATCH', `/appStoreVersionLocalizations/${vloc.id}`, {
  data: { type: 'appStoreVersionLocalizations', id: vloc.id, attributes: { promotionalText: NEW_PROMO } },
});
console.log('Promotional text updated (no price references)');
console.log('done');
