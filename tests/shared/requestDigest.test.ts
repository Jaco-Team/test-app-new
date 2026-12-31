import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hmacSha256Hex, sha256Hex } from '../../site/shared/lib/requestDigest';

describe('Совместимость форматов запросов и сохранённых платежей', () => {
  it.each([
    '',
    'order-123',
    'Самара — Тольятти',
    JSON.stringify([{ name: 'Ролл 🍣', count: 2 }]),
  ])('использует те же байты UTF-8 и hex, что и Node.js для %j', (value) => {
    expect(sha256Hex(value)).toBe(
      createHash('sha256').update(value).digest('hex')
    );
    const key = 'тестовый—ключ';
    expect(hmacSha256Hex(value, key)).toBe(
      createHmac('sha256', key).update(value).digest('hex')
    );
  });
});
