// Waits until a build newer than the given number is VALID in App Store
// Connect. Usage: node scripts/asc-wait-build.mjs <minBuildNumberExclusive>
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const KEY_ID = 'SVTXG8P9K9';
const ISSUER_ID = 'c46619e9-74be-420a-aaeb-746a63af1a11';
const APP_ID = '6787276750';
const API = 'https://api.appstoreconnect.apple.com/v1';
const minExclusive = Number(process.argv[2] ?? 0);

const b64url = (buf) => Buffer.from(buf).toString('base64url');
function makeJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iss: ISSUER_ID, iat: now - 30, exp: now + 900, aud: 'appstoreconnect-v1' }));
  const input = `${header}.${payload}`;
  const key = createPrivateKey(readFileSync(join(ROOT, `AuthKey_${KEY_ID}.p8`), 'utf8'));
  return `${input}.${b64url(sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' }))}`;
}

const deadline = Date.now() + 40 * 60_000;
while (Date.now() < deadline) {
  try {
    const res = await fetch(`${API}/builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=3`, {
      headers: { Authorization: `Bearer ${makeJwt()}` },
    });
    const json = await res.json();
    const hit = (json.data ?? []).find(
      (b) => Number(b.attributes.version) > minExclusive && b.attributes.processingState === 'VALID'
    );
    if (hit) {
      console.log(`BUILD ${hit.attributes.version} VALID`);
      process.exit(0);
    }
    const seen = (json.data ?? []).map((b) => `${b.attributes.version}:${b.attributes.processingState}`).join(' ');
    console.error(`waiting... [${seen}]`);
  } catch (e) {
    console.error(`poll error: ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 60_000));
}
console.log('TIMEOUT waiting for processed build');
process.exit(1);
