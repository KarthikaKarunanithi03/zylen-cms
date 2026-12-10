import { describe, expect, it } from 'vitest';
import { canAdministerOrg, isPlatformAdmin, isPlatformStaff, membershipsOf, roleIn } from '@/access/roles';
import { mayCreateUser, CLI_CREATE_CONTEXT } from '@/collections/Users';

const writer = { id: 1, platformRole: 'none', memberships: [{ organisation: 10, role: 'writer' }] };
const multi = {
  id: 2,
  platformRole: 'none',
  memberships: [
    { organisation: { id: 10 }, role: 'org-admin' },
    { organisation: 20, role: 'reviewer' },
    { organisation: 30, role: 'not-a-role' },
    { organisation: null, role: 'writer' },
  ],
};
const platformAdmin = { id: 3, platformRole: 'platform-admin', memberships: [] };
const support = { id: 4, platformRole: 'support' };

describe('roles', () => {
  it('reads a role per organisation, populated or not', () => {
    expect(roleIn(multi, 10)).toBe('org-admin');
    expect(roleIn(multi, '20')).toBe('reviewer');
    expect(roleIn(multi, 99)).toBeNull();
    expect(roleIn(writer, null)).toBeNull();
  });

  it('skips malformed memberships', () => {
    expect(membershipsOf(multi)).toEqual([
      { organisationId: '10', role: 'org-admin' },
      { organisationId: '20', role: 'reviewer' },
    ]);
    expect(membershipsOf(null)).toEqual([]);
  });

  it('separates platform staff from org members', () => {
    expect(isPlatformAdmin(platformAdmin)).toBe(true);
    expect(isPlatformStaff(support)).toBe(true);
    expect(isPlatformAdmin(support)).toBe(false);
    expect(isPlatformStaff(writer)).toBe(false);
    expect(isPlatformStaff({ platformRole: 'made-up' })).toBe(false);
  });

  it('lets only org admins of that org, or platform admins, administer it', () => {
    expect(canAdministerOrg(multi, 10)).toBe(true);
    expect(canAdministerOrg(multi, 20)).toBe(false);
    expect(canAdministerOrg(writer, 10)).toBe(false);
    expect(canAdministerOrg(platformAdmin, 999)).toBe(true);
  });
});

describe('closed sign-up', () => {
  it('allows only platform admins and the CLI to create accounts', () => {
    expect(mayCreateUser(null, {})).toBe(false);
    expect(mayCreateUser(null, undefined)).toBe(false);
    expect(mayCreateUser(writer, {})).toBe(false);
    expect(mayCreateUser(support, {})).toBe(false);
    expect(mayCreateUser(platformAdmin, {})).toBe(true);
    expect(mayCreateUser(null, { [CLI_CREATE_CONTEXT]: true })).toBe(true);
    expect(mayCreateUser(null, { [CLI_CREATE_CONTEXT]: 'true' })).toBe(false);
  });
});
