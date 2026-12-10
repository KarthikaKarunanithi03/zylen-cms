import { describe, expect, it } from 'vitest';
import { bearerToken, deriveKey, hashKey } from '@/lib/api-keys';
import { articleUrl, slugify } from '@/lib/slug';
import { mayLogin } from '@/collections/Users';

describe('api keys', () => {
  it('derives a stable key per salt and secret', () => {
    const a = deriveKey('secret', 'salt-1');
    expect(a).toMatch(/^zk_[A-Za-z0-9_-]{40}$/);
    expect(deriveKey('secret', 'salt-1')).toBe(a);
    expect(deriveKey('secret', 'salt-2')).not.toBe(a);
    expect(deriveKey('other', 'salt-1')).not.toBe(a);
    expect(hashKey(a)).toHaveLength(64);
  });

  it('reads only well-formed bearer tokens', () => {
    expect(bearerToken('Bearer zk_abc')).toBe('zk_abc');
    expect(bearerToken('bearer   zk_abc ')).toBe('zk_abc');
    expect(bearerToken('Bearer other')).toBeNull();
    expect(bearerToken('zk_abc')).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });
});

describe('slugs and article links', () => {
  it('slugifies titles', () => {
    expect(slugify('  Caring for Your Heart — 5 Tips! ')).toBe('caring-for-your-heart-5-tips');
    expect(slugify('Café déjà vu')).toBe('cafe-deja-vu');
  });

  it('builds article URLs from the organisation route', () => {
    expect(articleUrl('https://site.com/', '/news/{slug}', 'a-b')).toBe('https://site.com/news/a-b');
    expect(articleUrl('https://site.com', null, 'x')).toBe('https://site.com/blog/x');
    expect(articleUrl(null, '/blog/{slug}', 'x')).toBeNull();
  });
});

describe('who may sign in where', () => {
  const member = { platformRole: 'none', memberships: [{ organisation: 7, role: 'writer' }] };
  it('limits client staff to their own organisation link', () => {
    expect(mayLogin(member, 7)).toBe(true);
    expect(mayLogin(member, 8)).toBe(false);
    expect(mayLogin(member, undefined)).toBe(false); // plain /admin/login
  });
  it('lets Zylen staff sign in anywhere', () => {
    expect(mayLogin({ platformRole: 'platform-admin' }, undefined)).toBe(true);
    expect(mayLogin({ platformRole: 'support' }, 8)).toBe(true);
  });
});
