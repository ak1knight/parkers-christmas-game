import { sealed } from './sealed';

export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function bytes(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}

export interface Gift { gift: string; note: string[] }

/** Returns the gift card code and the note when the unlock code is right, otherwise null. */
export async function unseal(code: string): Promise<Gift | null> {
  const normalized = normalizeCode(code);
  if (!normalized || !globalThis.crypto?.subtle) return null;
  try {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalized), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: bytes(sealed.salt), iterations: sealed.iterations, hash: 'SHA-256' },
      material, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
    );
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(sealed.iv) }, key, bytes(sealed.data));
    return JSON.parse(new TextDecoder().decode(plain)) as Gift;
  } catch {
    return null;
  }
}

export const canUnseal = Boolean(globalThis.crypto?.subtle);
