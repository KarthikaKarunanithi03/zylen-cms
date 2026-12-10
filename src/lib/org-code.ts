/**
 * An organisation's code is the slug in its sign-in link (e.g. /shree/login), so it is short,
 * lowercase and URL-safe: letters, digits and single hyphens inside, 2–32 characters,
 * e.g. "shree" or "acme-health".
 */
export const ORG_CODE_PATTERN = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){1,31}$/;

/**
 * Codes that would read as part of the platform, or collide with the CMS's own top-level
 * routes (the code is the first path segment of the sign-in link).
 */
const RESERVED = new Set([
  'admin', 'api', 'zylen', 'platform', 'support', 'system', 'root', 'www',
  'login', 'logout', 'invite', 'invitations', 'reset-password', 'forgot-password', 'account',
  'static', 'assets', 'media', 'public', 'health', 'status',
]);

/** Applied to a code taken from a URL or form before it is looked up. */
export function normaliseOrgCode(input: string): string {
  return input.trim().toLowerCase();
}

/** Returns an error message, or true when the code is acceptable for a new organisation. */
export function validateOrgCode(value: unknown): true | string {
  if (typeof value !== 'string' || value.length === 0) return 'Enter a code.';
  if (!ORG_CODE_PATTERN.test(value)) {
    return 'Use 2–32 lowercase letters, digits or single hyphens, starting and ending with a letter or digit.';
  }
  if (RESERVED.has(value)) return 'That code is reserved. Choose another.';
  return true;
}
