import type { CollectionConfig } from 'payload';
import { isLoggedIn } from '../access/roles';
import { ARTICLES_SLUG, MEDIA_SLUG } from '../constants';
import { slugify } from '../lib/slug';

/**
 * Articles, one set per organisation (the multi-tenant plugin adds the `organisation` field and
 * limits every read and write to the user's organisations). Publishing is direct for now;
 * the review workflow (writer → reviewer) is Phase 2.
 */
export const Articles: CollectionConfig = {
  slug: ARTICLES_SLUG,
  labels: { singular: 'Article', plural: 'Articles' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'publishedAt'],
    group: 'Content',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  // A slug is unique within an organisation; two organisations may use the same slug.
  indexes: [{ fields: ['organisation', 'slug'], unique: true }],
  access: {
    read: ({ req }) => isLoggedIn(req.user),
    create: ({ req }) => isLoggedIn(req.user),
    update: ({ req }) => isLoggedIn(req.user),
    delete: ({ req }) => isLoggedIn(req.user),
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      index: true,
      admin: { position: 'sidebar', description: 'Part of the article\'s web address. Left empty, it is made from the title.' },
      hooks: {
        beforeValidate: [
          ({ value, data }) => {
            const source = typeof value === 'string' && value.trim() ? value : (data?.title as string | undefined) ?? '';
            return slugify(source) || undefined;
          },
        ],
      },
    },
    { name: 'summary', type: 'textarea', admin: { description: 'One or two sentences for article lists.' } },
    {
      name: 'coverImage',
      type: 'upload',
      relationTo: MEDIA_SLUG,
      label: 'Cover image',
      admin: { description: 'Shown in article lists and at the top of the article. Wide images (16:9) work best.' },
      // Only images from the article's own organisation.
      filterOptions: ({ data }) => {
        const org = (data as { organisation?: unknown } | undefined)?.organisation;
        const id = org && typeof org === 'object' && 'id' in org ? (org as { id: unknown }).id : org;
        return id == null ? true : { organisation: { equals: id } };
      },
    },
    { name: 'body', type: 'richText', required: true },
    {
      name: 'publishedAt',
      type: 'date',
      admin: { position: 'sidebar', description: 'Set automatically on first publish.' },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data._status === 'published' && !data.publishedAt) data.publishedAt = new Date().toISOString();
        return data;
      },
    ],
  },
};
