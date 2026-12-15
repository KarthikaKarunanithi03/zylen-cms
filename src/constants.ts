/** Collection slugs and shared names. No Payload imports, so this is safe to import anywhere. */
export const ORGANISATIONS_SLUG = 'organisations';
export const USERS_SLUG = 'users';
export const ARTICLES_SLUG = 'articles';
export const API_KEYS_SLUG = 'api-keys';
export const MEDIA_SLUG = 'media';

/** Name of the tenant field on tenant-scoped collections, and of the users' membership array. */
export const TENANT_FIELD = 'organisation';
export const MEMBERSHIPS_FIELD = 'memberships';

/** Cookie the multi-tenant plugin reads for the selected organisation. */
export const TENANT_COOKIE = 'payload-tenant';
