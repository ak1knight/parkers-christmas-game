// Fails if src/sealed.ts still opens with the public demo unlock code.
// Run in CI before every deploy. Set ALLOW_DEMO_SEAL=true to deploy a demo build on purpose.
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';

const text = readFileSync(new URL('../src/sealed.ts', import.meta.url), 'utf8');
const field = (name) => text.match(new RegExp(`${name}:\\s*'?([^',\\n]+)'?,`))?.[1];
const iterations = Number(field('iterations'));
const [salt, iv, data] = ['salt', 'iv', 'data'].map((name) => Buffer.from(field(name) ?? '', 'base64'));
if (!iterations || !salt.length || !iv.length || !data.length) {
  console.error('Could not parse src/sealed.ts.');
  process.exit(1);
}

const normalize = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const { subtle } = webcrypto;

async function opens(code) {
  const material = await subtle.importKey('raw', new TextEncoder().encode(normalize(code)), 'PBKDF2', false, ['deriveKey']);
  const key = await subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
  try {
    await subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return true;
  } catch {
    return false;
  }
}

if (await opens('DEMO-DEMO-DEMO')) {
  const allowed = process.env.ALLOW_DEMO_SEAL === 'true';
  const message = 'src/sealed.ts is still the public demo seal: DEMO-DEMO-DEMO unlocks the ending and the reward is a fake code. '
    + 'Run `UNLOCK_CODE=... GIFT_CODE=... node scripts/seal.mjs` and commit src/sealed.ts.';
  if (allowed) {
    console.warn(`::warning::${message} (allowed by ALLOW_DEMO_SEAL)`);
  } else {
    console.error(`::error::${message}`);
    process.exit(1);
  }
} else {
  console.log('Seal check passed: the demo unlock code does not open this seal.');
}

const note = readFileSync(new URL('../src/copy.ts', import.meta.url), 'utf8');
if (note.includes("'WRITE_THIS_YOURSELF'") && process.env.ALLOW_DEMO_SEAL !== 'true') {
  console.error('::error::The sincere note in src/copy.ts is still the placeholder.');
  process.exit(1);
}
