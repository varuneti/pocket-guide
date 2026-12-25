// Works in the browser and in Node. The salt and iteration count are public by design.
export interface Vault { salt: string; iterations: number }
export interface Sealed { v: 1; salt: string; iterations: number; iv: string; data: string }

export const b64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};
export const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Phones like to add a trailing space, so spaces at the ends do not count. */
export async function deriveKey(passphrase: string, v: Vault): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase.trim().normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(v.salt), iterations: v.iterations }, base, 256);
  return b64(new Uint8Array(bits));
}
const aes = (key: string, use: KeyUsage) => crypto.subtle.importKey('raw', unb64(key), 'AES-GCM', false, [use]);

export async function seal(text: string, key: string, v: Vault): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key, 'encrypt'), new TextEncoder().encode(text));
  return { v: 1, salt: v.salt, iterations: v.iterations, iv: b64(iv), data: b64(new Uint8Array(data)) };
}
/** Throws when the key is wrong. */
export async function open(s: Sealed, key: string): Promise<string> {
  const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, await aes(key, 'decrypt'), unb64(s.data));
  return new TextDecoder().decode(out);
}
