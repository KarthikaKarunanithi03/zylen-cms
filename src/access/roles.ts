/**
 * Who may do what. Enforced on the server by access control and hooks, not only in the admin UI.
 *
 * Platform level (Zylen):  platform-admin = everything; support = read-only across organisations.
 * Organisation level (per membership):
 *   org-admin = users, roles, website settings, API keys, webhooks
 *   reviewer  = publish, request changes, unpublish, delete, featured picks
 *   writer    = write drafts and submit for review
 */
export const PLATFORM_ROLES = ['none', 'platform-admin', 'support'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const ORG_ROLES = ['org-admin', 'reviewer', 'writer'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const PLATFORM_ROLE_OPTIONS: { label: string; value: PlatformRole }[] = [
  { label: 'None — organisation member only', value: 'none' },
  { label: 'Platform admin (Zylen) — everything', value: 'platform-admin' },
  { label: 'Support (Zylen) — read-only across organisations', value: 'support' },
];

export const ORG_ROLE_OPTIONS: { label: string; value: OrgRole }[] = [
  { label: 'Org admin — users, website settings, API keys', value: 'org-admin' },
  { label: 'Reviewer — approves and publishes articles', value: 'reviewer' },
  { label: 'Writer — writes drafts and submits them for review', value: 'writer' },
];

type Id = string | number;
type MembershipLike = { organisation?: Id | { id: Id } | null; role?: unknown };

/** Payload types req.user loosely, so every reader below is defensive. */
function asRecord(user: unknown): Record<string, unknown> | null {
  return user && typeof user === 'object' ? (user as Record<string, unknown>) : null;
}

export function platformRoleOf(user: unknown): PlatformRole {
  const role = asRecord(user)?.platformRole;
  return (PLATFORM_ROLES as readonly unknown[]).includes(role) ? (role as PlatformRole) : 'none';
}

export const isLoggedIn = (user: unknown): boolean => asRecord(user) !== null;
export const isPlatformAdmin = (user: unknown): boolean => platformRoleOf(user) === 'platform-admin';
/** Platform admins and support staff can see every organisation. */
export const isPlatformStaff = (user: unknown): boolean => platformRoleOf(user) !== 'none';

function idOf(value: MembershipLike['organisation']): string | null {
  if (value == null) return null;
  if (typeof value === 'object') return String(value.id);
  return String(value);
}

/** The user's memberships as plain {organisationId, role} pairs, skipping malformed rows. */
export function membershipsOf(user: unknown): { organisationId: string; role: OrgRole }[] {
  const rows = asRecord(user)?.memberships;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row: MembershipLike) => {
    const organisationId = idOf(row?.organisation);
    const role = row?.role;
    if (!organisationId || !(ORG_ROLES as readonly unknown[]).includes(role)) return [];
    return [{ organisationId, role: role as OrgRole }];
  });
}

/** The user's role in one organisation, or null if they are not a member. */
export function roleIn(user: unknown, organisationId: Id | null | undefined): OrgRole | null {
  if (organisationId == null) return null;
  return membershipsOf(user).find((m) => m.organisationId === String(organisationId))?.role ?? null;
}

export const isMemberOf = (user: unknown, organisationId: Id | null | undefined): boolean =>
  roleIn(user, organisationId) !== null;

/** Org admin of this organisation, or a platform admin (who can act in any organisation). */
export const canAdministerOrg = (user: unknown, organisationId: Id | null | undefined): boolean =>
  isPlatformAdmin(user) || roleIn(user, organisationId) === 'org-admin';
