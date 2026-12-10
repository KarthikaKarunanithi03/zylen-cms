import { APIError, AuthenticationError, type CollectionConfig } from 'payload';
import { PLATFORM_ROLE_OPTIONS, isLoggedIn, isMemberOf, isPlatformAdmin, isPlatformStaff } from '../access/roles';
import { USERS_SLUG } from '../constants';

/** Set in `req.context` by the organisation sign-in link, holding that organisation's id. */
export const ORG_LOGIN_CONTEXT = 'zylenOrgLogin';

/**
 * Zylen staff may sign in anywhere. Everyone else only through an organisation link, and only
 * if they are a member of that organisation.
 */
export function mayLogin(user: unknown, organisationId: string | number | null | undefined): boolean {
  if (isPlatformStaff(user)) return true;
  return organisationId != null && isMemberOf(user, organisationId);
}

/** Set in `req.context` by `npm run cms:create-platform-admin`, the only way to make an account without signing in. */
export const CLI_CREATE_CONTEXT = 'zylenCreatePlatformAdminCli';

export const MSG_NO_SIGNUP =
  'There is no public sign-up. Organisation admins invite people; the first platform admin is created on the server with "npm run cms:create-platform-admin".';

/**
 * Who may create an account: a signed-in platform admin, or the server-side CLI.
 * This also closes Payload's public "create first user" form and its
 * /api/users/first-register endpoint, which skip access control (overrideAccess: true).
 * Invitation acceptance adds its own context flag when that flow is built.
 */
export function mayCreateUser(user: unknown, context: Record<string, unknown> | undefined): boolean {
  return isPlatformAdmin(user) || context?.[CLI_CREATE_CONTEXT] === true;
}

/**
 * Everyone who signs in: Zylen staff (platformRole) and client staff (memberships, added by
 * the multi-tenant plugin as `memberships[] = { organisation, role }`).
 */
export const Users: CollectionConfig = {
  slug: USERS_SLUG,
  labels: { singular: 'User', plural: 'Users' },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 8 * 60 * 60,
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'platformRole'],
    group: 'Settings',
  },
  access: {
    admin: ({ req }) => isLoggedIn(req.user),
    read: ({ req }) => isLoggedIn(req.user),
    create: ({ req }) => isPlatformAdmin(req.user),
    update: ({ req, id }) =>
      isPlatformAdmin(req.user) || (req.user != null && String(req.user.id) === String(id)),
    delete: ({ req }) => isPlatformAdmin(req.user),
  },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Full name' },
    {
      name: 'platformRole',
      type: 'select',
      required: true,
      defaultValue: 'none',
      options: PLATFORM_ROLE_OPTIONS,
      admin: { position: 'sidebar', description: 'Zylen staff only. Only platform admins can change this.' },
      access: {
        create: ({ req }) => isPlatformAdmin(req.user),
        update: ({ req }) => isPlatformAdmin(req.user),
      },
    },
  ],
  hooks: {
    beforeLogin: [
      ({ req, user }) => {
        // Runs after the password is checked. Client staff sign in only through their
        // organisation's link (/{code}/login), which sets ORG_LOGIN_CONTEXT; the plain
        // /admin/login is for Zylen staff. Every refusal looks like a wrong password.
        const organisationId = req.context?.[ORG_LOGIN_CONTEXT] as string | number | undefined;
        if (!mayLogin(user, organisationId)) throw new AuthenticationError(req.t);
        return user;
      },
    ],
    beforeOperation: [
      ({ args, operation, req }) => {
        // Runs even when access checks are skipped (Payload's first-user sign-up skips them).
        if (operation === 'create' && !mayCreateUser(req.user, req.context)) {
          throw new APIError(MSG_NO_SIGNUP, 403, undefined, true);
        }
        return args;
      },
    ],
  },
};
