import { createHash, createHmac, randomBytes } from 'node:crypto';

/**
 * API keys. Each key row stores a random salt and the SHA-256 hash of the key; the key itself
 * is derived from the server secret and the salt, so org admins can reveal it again without the
 * database holding it. Requests are matched by hash.
 */
export const KEY_PREFIX = 'zk_';

export const newSalt = (): string => randomBytes(32).toString('hex');

export function deriveKey(serverSecret: string, salt: string): string {
  return KEY_PREFIX + createHmac('sha256', serverSecret).update(`api-key:${salt}`).digest('base64url').slice(0, 40);
}

export const hashKey = (key: string): string => createHash('sha256').update(key).digest('hex');

/** What the admin list shows instead of the key. */
export const displayPrefix = (key: string): string => `${key.slice(0, 10)}…`;

/** The bearer token from an Authorization header, or null. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? '');
  const token = match?.[1];
  return token && token.startsWith(KEY_PREFIX) ? token : null;
}
