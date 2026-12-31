import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

// API и сохранённые платежи используют UTF-8 и hex в нижнем регистре.
export const sha256Hex = (value: string) =>
  bytesToHex(sha256(utf8ToBytes(value)));

export const hmacSha256Hex = (value: string, key: string) =>
  bytesToHex(hmac(sha256, utf8ToBytes(key), utf8ToBytes(value)));
