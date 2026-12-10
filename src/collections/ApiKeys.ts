import type { CollectionConfig } from 'payload';
import { canAdministerOrg, isLoggedIn } from '../access/roles';
import { API_KEYS_SLUG } from '../constants';
import { deriveKey, displayPrefix, hashKey, newSalt } from '../lib/api-keys';

/**
 * Keys a client website uses to read its organisation's published content from /api/v1.
 * The key decides the organisation; requests never name one. Org admins can reveal the key
 * (it is derived from the server secret, not stored); revoke a key by setting "Revoked".
 */
export const ApiKeys: CollectionConfig = {
  slug: API_KEYS_SLUG,
  labels: { singular: 'API key', plural: 'API keys' },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'prefix', 'revoked', 'lastUsedAt'],
    group: 'Settings',
    description: 'Give a key to the developer of your website. Keep it secret: it goes in the server settings, not in browser code.',
  },
  access: {
    read: ({ req }) => isLoggedIn(req.user),
    create: ({ req }) => isLoggedIn(req.user),
    update: ({ req }) => isLoggedIn(req.user),
    delete: ({ req }) => isLoggedIn(req.user),
  },
  fields: [
    { name: 'label', type: 'text', required: true, admin: { description: 'e.g. "Main website".' } },
    {
      name: 'key',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, description: 'Shown to organisation admins only.' },
      hooks: {
        afterRead: [
          ({ siblingData, req }) => {
            const salt = siblingData?.salt as string | undefined;
            if (!salt || !canAdministerOrg(req.user, idOf(siblingData?.organisation))) return undefined;
            return deriveKey(req.payload.secret, salt);
          },
        ],
      },
    },
    { name: 'prefix', type: 'text', admin: { readOnly: true } },
    { name: 'salt', type: 'text', hidden: true },
    { name: 'keyHash', type: 'text', index: true, hidden: true },
    { name: 'revoked', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    { name: 'lastUsedAt', type: 'date', admin: { position: 'sidebar', readOnly: true } },
  ],
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => {
        if (operation === 'create') {
          const salt = newSalt();
          const key = deriveKey(req.payload.secret, salt);
          data.salt = salt;
          data.keyHash = hashKey(key);
          data.prefix = displayPrefix(key);
        }
        return data;
      },
    ],
  },
};

function idOf(value: unknown): string | number | null {
  if (value && typeof value === 'object' && 'id' in value) return (value as { id: string | number }).id;
  return typeof value === 'string' || typeof value === 'number' ? value : null;
}
