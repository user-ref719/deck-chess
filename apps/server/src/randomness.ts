import type { Color } from 'rules';

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

/** Each character carries 5 random bits from a source that cannot be predicted. */
export const randomText = (length: number): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), byte => ALPHABET[byte % ALPHABET.length]).join('');

export const randomColor = (): Color =>
  crypto.getRandomValues(new Uint8Array(1)).every(byte => byte % 2 === 0) ? 'white' : 'black';
