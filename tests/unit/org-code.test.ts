import { describe, expect, it } from 'vitest';
import { normaliseOrgCode, validateOrgCode } from '@/lib/org-code';

describe('organisation codes', () => {
  it.each(['shree', 'acme-health', 'a1', 'x'.repeat(32)])('accepts %s', (code) => {
    expect(validateOrgCode(code)).toBe(true);
  });

  it.each(['', 'a', 'Shree', '-shree', 'shree-', 'ac--me', 'ac me', 'x'.repeat(33), 'café'])('rejects %j', (code) => {
    expect(validateOrgCode(code)).not.toBe(true);
  });

  it.each(['admin', 'api', 'login', 'invite', 'reset-password'])('rejects %s, which is reserved or a CMS route', (code) => {
    expect(validateOrgCode(code)).toMatch(/reserved/);
  });

  it('normalises a code from a link', () => {
    expect(normaliseOrgCode('  Shree ')).toBe('shree');
  });
});
