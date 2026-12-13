/**
 * Passcode encryption for everything Tally stores.
 * A 256-bit AES-GCM key is derived from the passcode with PBKDF2-SHA256 and a random salt.
 * Each save uses a fresh random IV. The key is non-extractable and only lives in memory.
 */

export const DEFAULT_ITERATIONS = 600_000; // OWASP 2023 guidance for PBKDF2-HMAC-SHA256
export const MIN_PASSCODE = 6;

export interface Sealed {
  /** Format version. */
  v: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ct: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function random(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n));
}

export async function deriveKey(passcode: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passcode.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** A key plus the salt and iteration count it came from, needed to seal data others can reopen. */
export interface VaultKey {
  key: CryptoKey;
  salt: string;
  iterations: number;
}

export async function newVaultKey(passcode: string, iterations = DEFAULT_ITERATIONS): Promise<VaultKey> {
  const salt = random(16);
  return { key: await deriveKey(passcode, salt, iterations), salt: toB64(salt), iterations };
}

export async function seal(vk: VaultKey, data: unknown): Promise<Sealed> {
  const iv = random(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vk.key, enc.encode(JSON.stringify(data))));
  return { v: 1, kdf: 'PBKDF2-SHA256', iterations: vk.iterations, salt: vk.salt, iv: toB64(iv), ct: toB64(ct) };
}

export class WrongPasscodeError extends Error {
  constructor() {
    super('Wrong passcode');
    this.name = 'WrongPasscodeError';
  }
}

export function isSealed(x: unknown): x is Sealed {
  const s = x as Sealed;
  return (
    typeof s === 'object' && s !== null && s.v === 1 && s.kdf === 'PBKDF2-SHA256' &&
    typeof s.iterations === 'number' && s.iterations >= 1000 &&
    typeof s.salt === 'string' && typeof s.iv === 'string' && typeof s.ct === 'string'
  );
}

/** Decrypt with a passcode. Throws WrongPasscodeError if the passcode is wrong or the data was tampered with. */
export async function open(passcode: string, sealed: Sealed): Promise<{ data: unknown; vk: VaultKey }> {
  const key = await deriveKey(passcode, fromB64(sealed.salt), sealed.iterations);
  const vk = { key, salt: sealed.salt, iterations: sealed.iterations };
  return { data: await openWithKey(vk, sealed), vk };
}

export async function openWithKey(vk: VaultKey, sealed: Sealed): Promise<unknown> {
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(sealed.iv) }, vk.key, fromB64(sealed.ct));
    return JSON.parse(dec.decode(pt));
  } catch {
    throw new WrongPasscodeError();
  }
}
