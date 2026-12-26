import { readEncryptedQueue } from './recorderSecureStorage';

describe('encrypted recorder storage', () => {
  test('fails closed without IndexedDB instead of reading plaintext offline records', async () => {
    const original = window.indexedDB;
    Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
    const key = 'ifm.native-eld.queue:42';
    localStorage.setItem(key, JSON.stringify([{ session_ref: 'abc', event: { sequence: 1 } }]));

    await expect(readEncryptedQueue('42')).rejects.toThrow('Encrypted offline capture storage is unavailable');
    expect(JSON.parse(localStorage.getItem(key))).toHaveLength(1);

    Object.defineProperty(window, 'indexedDB', { configurable: true, value: original });
    localStorage.removeItem(key);
  });
});
